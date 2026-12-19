using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ScrumLife.Api.Common;
using ScrumLife.Api.Data;

namespace ScrumLife.Api.Stats;

[Route("api/stat-categories")]
[Produces("application/json")]
[ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
public class StatCategoriesController : ApiControllerBase
{
    private readonly AppDbContext _db;
    private readonly ICurrentUser _currentUser;

    public StatCategoriesController(AppDbContext db, ICurrentUser currentUser)
    {
        _db = db;
        _currentUser = currentUser;
    }

    /// <summary>Returns a page of the current user's stat categories using cursor pagination.</summary>
    [HttpGet]
    [ProducesResponseType<CursorPage<StatCategoryDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> List([FromQuery] ListStatCategoriesQuery query, CancellationToken cancellationToken)
    {
        var userId = _currentUser.UserId!.Value;
        var descending = query.Sort == "-name";
        var categories = _db.StatCategories.AsNoTracking().Where(c => c.UserId == userId);

        var cursor = CursorCodec.Decode(query.Cursor);
        if (cursor is not null)
        {
            var name = cursor.SortValue;
            categories = descending
                ? categories.Where(c => string.Compare(c.Name, name) < 0)
                : categories.Where(c => string.Compare(c.Name, name) > 0);
        }

        categories = descending ? categories.OrderByDescending(c => c.Name) : categories.OrderBy(c => c.Name);

        var rows = await categories.Take(query.Limit + 1).ToListAsync(cancellationToken);
        var hasMore = rows.Count > query.Limit;
        var page = rows.Take(query.Limit).ToList();

        var nextCursor = hasMore
            ? CursorCodec.Encode(new CursorValue(page[^1].Name, page[^1].Id.ToString()))
            : null;
        var ids = page.Select(c => c.Id).ToList();
        var usage = await _db.Stats.AsNoTracking()
            .Where(s => s.CategoryId != null && ids.Contains(s.CategoryId!.Value))
            .GroupBy(s => s.CategoryId!.Value)
            .Select(g => new { CategoryId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(row => row.CategoryId, row => row.Count, cancellationToken);
        var items = page.Select(c => ToDto(c, usage.GetValueOrDefault(c.Id))).ToList();
        return Ok(new CursorPage<StatCategoryDto>(items, nextCursor, hasMore));
    }

    /// <summary>Returns a stat category by id.</summary>
    [HttpGet("{id:guid}")]
    [ProducesResponseType<StatCategoryDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Get(Guid id, CancellationToken cancellationToken)
    {
        var category = await _db.StatCategories.AsNoTracking().FirstOrDefaultAsync(c => c.Id == id, cancellationToken);
        if (category is null)
        {
            return CategoryNotFound();
        }

        return Ok(ToDto(category, await CountUsageAsync(id, cancellationToken)));
    }

    /// <summary>Creates a stat category. Names are unique per user, ignoring case.</summary>
    [HttpPost]
    [ProducesResponseType<StatCategoryDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Create(StatCategoryRequest request, CancellationToken cancellationToken)
    {
        var category = new StatCategory
        {
            UserId = _currentUser.UserId!.Value,
            Name = request.Name.Trim(),
            Color = request.Color,
            Multiplier = request.Multiplier,
        };
        _db.StatCategories.Add(category);

        try
        {
            await _db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException exception) when (DbErrors.IsUniqueViolation(exception))
        {
            return NameTaken();
        }

        return CreatedAtAction(nameof(Get), new { id = category.Id }, ToDto(category, 0));
    }

    /// <summary>Updates a stat category. Changing the multiplier changes the points of its existing stats.</summary>
    [HttpPut("{id:guid}")]
    [ProducesResponseType<StatCategoryDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Update(Guid id, StatCategoryRequest request, CancellationToken cancellationToken)
    {
        var category = await _db.StatCategories.FirstOrDefaultAsync(c => c.Id == id, cancellationToken);
        if (category is null)
        {
            return CategoryNotFound();
        }

        category.Name = request.Name.Trim();
        category.Color = request.Color;
        category.Multiplier = request.Multiplier;

        try
        {
            await _db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException exception) when (DbErrors.IsUniqueViolation(exception))
        {
            return NameTaken();
        }

        return Ok(ToDto(category, await CountUsageAsync(id, cancellationToken)));
    }

    /// <summary>Deletes a stat category that has no stats.</summary>
    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        var category = await _db.StatCategories.FirstOrDefaultAsync(c => c.Id == id, cancellationToken);
        if (category is null)
        {
            return CategoryNotFound();
        }

        _db.StatCategories.Remove(category);

        try
        {
            await _db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException exception) when (DbErrors.IsForeignKeyViolation(exception))
        {
            return ProblemResult(StatusCodes.Status409Conflict, "The category has stats and cannot be deleted.");
        }

        return NoContent();
    }

    private ObjectResult CategoryNotFound()
    {
        return ProblemResult(StatusCodes.Status404NotFound, "The stat category was not found.");
    }

    private ObjectResult NameTaken()
    {
        return ProblemResult(StatusCodes.Status409Conflict, "A category with this name already exists.");
    }

    private Task<int> CountUsageAsync(Guid categoryId, CancellationToken cancellationToken)
    {
        return _db.Stats.CountAsync(s => s.CategoryId == categoryId, cancellationToken);
    }

    private static StatCategoryDto ToDto(StatCategory category, int usageCount)
    {
        return new StatCategoryDto(category.Id, category.Name, category.Color, category.Multiplier, usageCount);
    }
}
