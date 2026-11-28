using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ScrumLife.Api.Common;
using ScrumLife.Api.Data;

namespace ScrumLife.Api.Budget;

[Route("api/places")]
[Produces("application/json")]
[ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
public class PlacesController : ApiControllerBase
{
    private readonly AppDbContext _db;
    private readonly ICurrentUser _currentUser;

    public PlacesController(AppDbContext db, ICurrentUser currentUser)
    {
        _db = db;
        _currentUser = currentUser;
    }

    /// <summary>Returns a page of the current user's places using cursor pagination.</summary>
    [HttpGet]
    [ProducesResponseType<CursorPage<PlaceDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> List([FromQuery] ListPlacesQuery query, CancellationToken cancellationToken)
    {
        var userId = _currentUser.UserId!.Value;
        var descending = query.Sort == "-name";
        var places = _db.Places.AsNoTracking().Where(p => p.UserId == userId);

        var cursor = CursorCodec.Decode(query.Cursor);
        if (cursor is not null)
        {
            var name = cursor.SortValue;
            places = descending
                ? places.Where(p => string.Compare(p.Name, name) < 0)
                : places.Where(p => string.Compare(p.Name, name) > 0);
        }

        places = descending ? places.OrderByDescending(p => p.Name) : places.OrderBy(p => p.Name);

        var rows = await places.Take(query.Limit + 1).ToListAsync(cancellationToken);
        var hasMore = rows.Count > query.Limit;
        var page = rows.Take(query.Limit).ToList();

        var nextCursor = hasMore
            ? CursorCodec.Encode(new CursorValue(page[^1].Name, page[^1].Id.ToString()))
            : null;
        var ids = page.Select(p => p.Id).ToList();
        var usage = await _db.Transactions.AsNoTracking()
            .Where(t => t.PlaceId != null && ids.Contains(t.PlaceId.Value))
            .GroupBy(t => t.PlaceId!.Value)
            .Select(g => new { PlaceId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(row => row.PlaceId, row => row.Count, cancellationToken);
        var items = page.Select(p => ToDto(p, usage.GetValueOrDefault(p.Id))).ToList();
        return Ok(new CursorPage<PlaceDto>(items, nextCursor, hasMore));
    }

    /// <summary>Returns a place by id.</summary>
    [HttpGet("{id:guid}")]
    [ProducesResponseType<PlaceDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Get(Guid id, CancellationToken cancellationToken)
    {
        var place = await _db.Places.AsNoTracking().FirstOrDefaultAsync(p => p.Id == id, cancellationToken);
        if (place is null)
        {
            return PlaceNotFound();
        }

        return Ok(ToDto(place, await CountUsageAsync(id, cancellationToken)));
    }

    /// <summary>Creates a place. Names are unique per user, ignoring case.</summary>
    [HttpPost]
    [ProducesResponseType<PlaceDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Create(PlaceRequest request, CancellationToken cancellationToken)
    {
        var place = new Place
        {
            UserId = _currentUser.UserId!.Value,
            Name = request.Name.Trim(),
            Description = BudgetRules.NormalizeText(request.Description),
        };
        _db.Places.Add(place);

        try
        {
            await _db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException exception) when (DbErrors.IsUniqueViolation(exception))
        {
            return NameTaken();
        }

        return CreatedAtAction(nameof(Get), new { id = place.Id }, ToDto(place, 0));
    }

    /// <summary>Updates a place.</summary>
    [HttpPut("{id:guid}")]
    [ProducesResponseType<PlaceDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Update(Guid id, PlaceRequest request, CancellationToken cancellationToken)
    {
        var place = await _db.Places.FirstOrDefaultAsync(p => p.Id == id, cancellationToken);
        if (place is null)
        {
            return PlaceNotFound();
        }

        place.Name = request.Name.Trim();
        place.Description = BudgetRules.NormalizeText(request.Description);

        try
        {
            await _db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException exception) when (DbErrors.IsUniqueViolation(exception))
        {
            return NameTaken();
        }

        return Ok(ToDto(place, await CountUsageAsync(id, cancellationToken)));
    }

    /// <summary>Deletes a place. Transactions that used it stay without a place.</summary>
    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        var place = await _db.Places.FirstOrDefaultAsync(p => p.Id == id, cancellationToken);
        if (place is null)
        {
            return PlaceNotFound();
        }

        _db.Places.Remove(place);
        await _db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    private ObjectResult PlaceNotFound()
    {
        return ProblemResult(StatusCodes.Status404NotFound, "The place was not found.");
    }

    private ObjectResult NameTaken()
    {
        return ProblemResult(StatusCodes.Status409Conflict, "A place with this name already exists.");
    }

    private Task<int> CountUsageAsync(Guid placeId, CancellationToken cancellationToken)
    {
        return _db.Transactions.CountAsync(t => t.PlaceId == placeId, cancellationToken);
    }

    private static PlaceDto ToDto(Place place, int usageCount)
    {
        return new PlaceDto(place.Id, place.Name, place.Description, usageCount);
    }
}
