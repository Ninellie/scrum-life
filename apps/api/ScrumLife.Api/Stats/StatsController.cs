using System.Text;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ScrumLife.Api.Common;
using ScrumLife.Api.Data;

namespace ScrumLife.Api.Stats;

[Route("api/stats")]
[Produces("application/json")]
[ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
public class StatsController : ApiControllerBase
{
    private const long MaxImportBytes = 5 * 1024 * 1024;

    private readonly AppDbContext _db;
    private readonly ICurrentUser _currentUser;
    private readonly StatImporter _importer;

    public StatsController(AppDbContext db, ICurrentUser currentUser, StatImporter importer)
    {
        _db = db;
        _currentUser = currentUser;
        _importer = importer;
    }

    /// <summary>Returns a page of the current user's stats (events) using cursor pagination.</summary>
    [HttpGet]
    [ProducesResponseType<CursorPage<StatDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> List([FromQuery] ListStatsQuery query, CancellationToken cancellationToken)
    {
        var userId = _currentUser.UserId!.Value;
        var descending = query.Sort == "-startAt";
        var stats = _db.Stats.AsNoTracking()
            .Where(s => s.UserId == userId)
            .ApplyPeriod(query.From, query.To)
            .ApplyCategoryFilter(query.CategoryIds, query.Uncategorized);

        var cursor = CursorCodec.Decode(query.Cursor);
        if (cursor is not null)
        {
            ListStatsQuery.TryParseCursorValue(cursor.SortValue, out var cursorStart);
            var cursorId = Guid.Parse(cursor.Key);
            stats = descending
                ? stats.Where(s => s.StartAt < cursorStart || (s.StartAt == cursorStart && s.Id.CompareTo(cursorId) < 0))
                : stats.Where(s => s.StartAt > cursorStart || (s.StartAt == cursorStart && s.Id.CompareTo(cursorId) > 0));
        }

        var ordered = descending
            ? stats.OrderByDescending(s => s.StartAt).ThenByDescending(s => s.Id)
            : stats.OrderBy(s => s.StartAt).ThenBy(s => s.Id);

        var rows = await ordered
            .Take(query.Limit + 1)
            .Select(s => new { Stat = s, Multiplier = s.Category != null ? s.Category.Multiplier : 0m })
            .ToListAsync(cancellationToken);
        var hasMore = rows.Count > query.Limit;
        var page = rows.Take(query.Limit).Select(row => ToDto(row.Stat, row.Multiplier)).ToList();

        var nextCursor = hasMore
            ? CursorCodec.Encode(new CursorValue(ListStatsQuery.FormatCursorValue(page[^1].StartAt), page[^1].Id.ToString()))
            : null;
        return Ok(new CursorPage<StatDto>(page, nextCursor, hasMore));
    }

    /// <summary>Returns a stat by id.</summary>
    [HttpGet("{id:guid}")]
    [ProducesResponseType<StatDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Get(Guid id, CancellationToken cancellationToken)
    {
        var stat = await _db.Stats.AsNoTracking()
            .Include(s => s.Category)
            .FirstOrDefaultAsync(s => s.Id == id, cancellationToken);
        return stat is null ? StatNotFound() : Ok(ToDto(stat, stat.Category?.Multiplier ?? 0m));
    }

    /// <summary>Creates a stat (event). The category and the task are optional.</summary>
    [HttpPost]
    [ProducesResponseType<StatDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Create(StatRequest request, CancellationToken cancellationToken)
    {
        var userId = _currentUser.UserId!.Value;
        var (category, failure) = await ResolveCategoryAsync(userId, request.CategoryId, cancellationToken);
        failure ??= await ResolveTaskAsync(userId, request.TaskId, cancellationToken);
        if (failure is not null)
        {
            return failure;
        }

        var stat = new Stat
        {
            UserId = userId,
            Name = StatRules.NormalizeText(request.Name),
            Description = StatRules.NormalizeText(request.Description),
            CategoryId = request.CategoryId,
            TaskId = request.TaskId,
            StartAt = request.StartAt,
            DurationMinutes = request.DurationMinutes,
        };
        _db.Stats.Add(stat);
        await _db.SaveChangesAsync(cancellationToken);

        return CreatedAtAction(nameof(Get), new { id = stat.Id }, ToDto(stat, category?.Multiplier ?? 0m));
    }

    /// <summary>Updates a stat (event).</summary>
    [HttpPut("{id:guid}")]
    [ProducesResponseType<StatDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Update(Guid id, StatRequest request, CancellationToken cancellationToken)
    {
        var stat = await _db.Stats.FirstOrDefaultAsync(s => s.Id == id, cancellationToken);
        if (stat is null)
        {
            return StatNotFound();
        }

        var (category, failure) = await ResolveCategoryAsync(stat.UserId, request.CategoryId, cancellationToken);
        failure ??= await ResolveTaskAsync(stat.UserId, request.TaskId, cancellationToken);
        if (failure is not null)
        {
            return failure;
        }

        stat.Name = StatRules.NormalizeText(request.Name);
        stat.Description = StatRules.NormalizeText(request.Description);
        stat.CategoryId = request.CategoryId;
        stat.TaskId = request.TaskId;
        stat.StartAt = request.StartAt;
        stat.DurationMinutes = request.DurationMinutes;
        await _db.SaveChangesAsync(cancellationToken);

        return Ok(ToDto(stat, category?.Multiplier ?? 0m));
    }

    /// <summary>Deletes a stat (event).</summary>
    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        var stat = await _db.Stats.FirstOrDefaultAsync(s => s.Id == id, cancellationToken);
        if (stat is null)
        {
            return StatNotFound();
        }

        _db.Stats.Remove(stat);
        await _db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    /// <summary>Returns the total number of the current user's stats, regardless of filters.</summary>
    [HttpGet("count")]
    [ProducesResponseType<StatsCountDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Count(CancellationToken cancellationToken)
    {
        var userId = _currentUser.UserId!.Value;
        var count = await _db.Stats.AsNoTracking().CountAsync(s => s.UserId == userId, cancellationToken);
        return Ok(new StatsCountDto(count));
    }

    /// <summary>
    /// Imports stats from a CSV file (UTF-8, comma-separated, header row required).
    /// Columns: startAt (yyyy-MM-ddTHH:mm, required), durationMinutes (15-1440, step 15, required),
    /// name, description, category, color (#rrggbb, used only for a new category), multiplier (used only
    /// for a new category). An empty category means the event has no category.
    /// With dryRun=true nothing is saved and the report shows what would happen.
    /// Nothing is saved if the report contains errors.
    /// </summary>
    [HttpPost("import")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(MaxImportBytes)]
    [ProducesResponseType<StatImportReportDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Import(IFormFile? file, [FromQuery] bool dryRun, CancellationToken cancellationToken)
    {
        if (file is null || file.Length == 0)
        {
            return FieldProblem("file", "A non-empty CSV file is required.");
        }

        if (file.Length > MaxImportBytes)
        {
            return FieldProblem("file", "The file must not exceed 5 MB.");
        }

        try
        {
            await using var stream = file.OpenReadStream();
            var report = await _importer.ImportAsync(stream, _currentUser.UserId!.Value, dryRun, cancellationToken);
            return Ok(report);
        }
        catch (DbUpdateException exception) when (DbErrors.IsUniqueViolation(exception))
        {
            return ProblemResult(
                StatusCodes.Status409Conflict,
                "A category with the same name was created concurrently. Try again.");
        }
    }

    /// <summary>Exports stats as CSV, either filtered or all of the user's stats.</summary>
    [HttpGet("export")]
    [Produces("text/csv")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Export([FromQuery] StatsExportQuery query, CancellationToken cancellationToken)
    {
        var userId = _currentUser.UserId!.Value;
        var stats = _db.Stats.AsNoTracking().Include(s => s.Category).Where(s => s.UserId == userId);

        if (query.Scope == "filtered")
        {
            stats = stats
                .ApplyPeriod(query.From, query.To)
                .ApplyCategoryFilter(query.CategoryIds, query.Uncategorized);
        }

        var rows = await stats.OrderBy(s => s.StartAt).ThenBy(s => s.Id).ToListAsync(cancellationToken);

        var csv = new StringBuilder();
        csv.AppendLine("startAt,durationMinutes,name,description,category,color,multiplier");
        foreach (var stat in rows)
        {
            var startAt = stat.StartAt.ToString("yyyy-MM-ddTHH:mm");
            var category = stat.Category;
            csv.AppendLine(string.Join(
                ",",
                CsvWriter.Field(startAt),
                CsvWriter.Field(stat.DurationMinutes.ToString()),
                CsvWriter.Field(stat.Name ?? string.Empty),
                CsvWriter.Field(stat.Description ?? string.Empty),
                CsvWriter.Field(category?.Name ?? string.Empty),
                CsvWriter.Field(category?.Color ?? string.Empty),
                CsvWriter.Field(category is null ? string.Empty : category.Multiplier.ToString(System.Globalization.CultureInfo.InvariantCulture))));
        }

        var bytes = Encoding.UTF8.GetBytes(csv.ToString());
        return File(bytes, "text/csv", "stats.csv");
    }

    /// <summary>
    /// Deletes all of the current user's stats together with their stat categories.
    /// Projects and tasks stay, but lose their category. Requires an exact confirmation phrase.
    /// </summary>
    [HttpPost("delete-all")]
    [ProducesResponseType<DeleteAllStatsResultDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> DeleteAll(DeleteAllStatsRequest request, CancellationToken cancellationToken)
    {
        var userId = _currentUser.UserId!.Value;
        await using var transaction = await _db.Database.BeginTransactionAsync(cancellationToken);
        var deleted = await _db.Stats.IgnoreQueryFilters()
            .Where(s => s.UserId == userId)
            .ExecuteDeleteAsync(cancellationToken);
        await _db.Tasks.IgnoreQueryFilters()
            .Where(t => t.UserId == userId && t.CategoryId != null)
            .ExecuteUpdateAsync(update => update.SetProperty(t => t.CategoryId, (Guid?)null), cancellationToken);
        await _db.Projects.IgnoreQueryFilters()
            .Where(p => p.UserId == userId && p.CategoryId != null)
            .ExecuteUpdateAsync(update => update.SetProperty(p => p.CategoryId, (Guid?)null), cancellationToken);
        await _db.StatCategories.IgnoreQueryFilters()
            .Where(c => c.UserId == userId)
            .ExecuteDeleteAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        return Ok(new DeleteAllStatsResultDto(deleted));
    }

    private async Task<(StatCategory? Category, ObjectResult? Failure)> ResolveCategoryAsync(
        Guid userId,
        Guid? categoryId,
        CancellationToken cancellationToken)
    {
        if (categoryId is null)
        {
            return (null, null);
        }

        var category = await _db.StatCategories.AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == categoryId && c.UserId == userId, cancellationToken);
        return category is null
            ? (null, FieldProblem("categoryId", "The category was not found."))
            : (category, null);
    }

    private async Task<ObjectResult?> ResolveTaskAsync(
        Guid userId,
        Guid? taskId,
        CancellationToken cancellationToken)
    {
        if (taskId is null)
        {
            return null;
        }

        var exists = await _db.Tasks.AsNoTracking()
            .AnyAsync(t => t.Id == taskId && t.UserId == userId, cancellationToken);
        return exists ? null : FieldProblem("taskId", "The task was not found.");
    }

    private ObjectResult StatNotFound()
    {
        return ProblemResult(StatusCodes.Status404NotFound, "The stat was not found.");
    }

    private static StatDto ToDto(Stat stat, decimal multiplier)
    {
        var endAt = stat.StartAt.AddMinutes(stat.DurationMinutes);
        var points = decimal.Round(stat.DurationMinutes / 60m * multiplier, 2);
        return new StatDto(
            stat.Id,
            stat.Name,
            stat.Description,
            stat.CategoryId,
            stat.StartAt,
            endAt,
            stat.DurationMinutes,
            points,
            stat.TaskId);
    }
}
