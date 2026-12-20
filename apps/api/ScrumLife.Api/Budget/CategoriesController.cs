using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ScrumLife.Api.Common;
using ScrumLife.Api.Data;

namespace ScrumLife.Api.Budget;

[Route("api/categories")]
[Produces("application/json")]
[ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
public class CategoriesController : ApiControllerBase
{
    private readonly AppDbContext _db;
    private readonly ICurrentUser _currentUser;

    public CategoriesController(AppDbContext db, ICurrentUser currentUser)
    {
        _db = db;
        _currentUser = currentUser;
    }

    /// <summary>Returns a page of the current user's categories using cursor pagination.</summary>
    [HttpGet]
    [ProducesResponseType<CursorPage<CategoryDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> List([FromQuery] ListCategoriesQuery query, CancellationToken cancellationToken)
    {
        var userId = _currentUser.UserId!.Value;
        var descending = query.Sort == "-name";
        var categories = _db.Categories.AsNoTracking().Where(c => c.UserId == userId);

        if (query.Type is not null)
        {
            var type = query.Type == "income" ? CategoryType.Income : CategoryType.Expense;
            categories = categories.Where(c => c.Type == type);
        }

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
        var usage = await _db.Transactions.AsNoTracking()
            .Where(t => ids.Contains(t.CategoryId))
            .GroupBy(t => t.CategoryId)
            .Select(g => new { CategoryId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(row => row.CategoryId, row => row.Count, cancellationToken);
        var items = page.Select(c => ToDto(c, usage.GetValueOrDefault(c.Id))).ToList();
        return Ok(new CursorPage<CategoryDto>(items, nextCursor, hasMore));
    }

    /// <summary>Returns a category by id.</summary>
    [HttpGet("{id:guid}")]
    [ProducesResponseType<CategoryDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Get(Guid id, CancellationToken cancellationToken)
    {
        var category = await _db.Categories.AsNoTracking().FirstOrDefaultAsync(c => c.Id == id, cancellationToken);
        if (category is null)
        {
            return CategoryNotFound();
        }

        return Ok(ToDto(category, await CountUsageAsync(id, cancellationToken)));
    }

    /// <summary>Creates a category. Names are unique per user, ignoring case.</summary>
    [HttpPost]
    [ProducesResponseType<CategoryDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Create(CategoryRequest request, CancellationToken cancellationToken)
    {
        var category = new Category
        {
            UserId = _currentUser.UserId!.Value,
            Name = request.Name.Trim(),
            Type = request.Type,
            Description = BudgetRules.NormalizeText(request.Description),
            Color = request.Color,
        };
        _db.Categories.Add(category);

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

    /// <summary>Updates a category. The type cannot be changed while the category has transactions.</summary>
    [HttpPut("{id:guid}")]
    [ProducesResponseType<CategoryDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Update(Guid id, CategoryRequest request, CancellationToken cancellationToken)
    {
        var category = await _db.Categories.FirstOrDefaultAsync(c => c.Id == id, cancellationToken);
        if (category is null)
        {
            return CategoryNotFound();
        }

        if (category.Type != request.Type
            && await _db.Transactions.AnyAsync(t => t.CategoryId == id, cancellationToken))
        {
            return ProblemResult(
                StatusCodes.Status409Conflict,
                "The type of a category that has transactions cannot be changed.");
        }

        category.Name = request.Name.Trim();
        category.Type = request.Type;
        category.Description = BudgetRules.NormalizeText(request.Description);
        category.Color = request.Color;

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

    /// <summary>Deletes a category that has no transactions.</summary>
    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        var category = await _db.Categories.FirstOrDefaultAsync(c => c.Id == id, cancellationToken);
        if (category is null)
        {
            return CategoryNotFound();
        }

        _db.Categories.Remove(category);

        try
        {
            await _db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException exception) when (DbErrors.IsForeignKeyViolation(exception))
        {
            return ProblemResult(StatusCodes.Status409Conflict, "The category has transactions and cannot be deleted.");
        }

        return NoContent();
    }

    private ObjectResult CategoryNotFound()
    {
        return ProblemResult(StatusCodes.Status404NotFound, "The category was not found.");
    }

    private ObjectResult NameTaken()
    {
        return ProblemResult(StatusCodes.Status409Conflict, "A category with this name already exists.");
    }

    private Task<int> CountUsageAsync(Guid categoryId, CancellationToken cancellationToken)
    {
        return _db.Transactions.CountAsync(t => t.CategoryId == categoryId, cancellationToken);
    }

    private static CategoryDto ToDto(Category category, int usageCount)
    {
        return new CategoryDto(category.Id, category.Name, category.Type, category.Description, category.Color, usageCount);
    }
}
