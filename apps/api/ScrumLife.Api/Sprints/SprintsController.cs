using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using ScrumLife.Api.Common;
using ScrumLife.Api.Data;
using ScrumLife.Api.Settings;

namespace ScrumLife.Api.Sprints;

[Route("api/sprints")]
[Produces("application/json")]
[ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
public class SprintsController : ApiControllerBase
{
    private const string DateFormat = "yyyy-MM-dd";
    private const string OverlapSqlState = "23P01";

    private readonly AppDbContext _db;
    private readonly ICurrentUser _currentUser;
    private readonly TimeProvider _timeProvider;
    private readonly SprintMetricsCalculator _metrics;

    public SprintsController(
        AppDbContext db,
        ICurrentUser currentUser,
        TimeProvider timeProvider,
        SprintMetricsCalculator metrics)
    {
        _db = db;
        _currentUser = currentUser;
        _timeProvider = timeProvider;
        _metrics = metrics;
    }

    /// <summary>Returns a page of the current user's sprints using cursor pagination.</summary>
    [HttpGet]
    [ProducesResponseType<CursorPage<SprintDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> List([FromQuery] ListSprintsQuery query, CancellationToken cancellationToken)
    {
        var userId = _currentUser.UserId!.Value;
        var descending = query.Sort == "-startDate";
        var sprints = _db.Sprints.AsNoTracking().Where(s => s.UserId == userId);

        var cursor = CursorCodec.Decode(query.Cursor);
        if (cursor is not null)
        {
            var cursorDate = DateOnly.ParseExact(cursor.Key, DateFormat);
            sprints = descending
                ? sprints.Where(s => s.StartDate < cursorDate)
                : sprints.Where(s => s.StartDate > cursorDate);
        }

        sprints = descending
            ? sprints.OrderByDescending(s => s.StartDate)
            : sprints.OrderBy(s => s.StartDate);

        var rows = await sprints.Take(query.Limit + 1).ToListAsync(cancellationToken);
        var hasMore = rows.Count > query.Limit;
        var page = rows.Take(query.Limit).ToList();

        var items = page.Select(ToDto).ToList();
        var nextCursor = hasMore ? EncodeCursor(page[^1]) : null;
        return Ok(new CursorPage<SprintDto>(items, nextCursor, hasMore));
    }

    /// <summary>Returns the sprint that covers the given date, or today (UTC) if 'date' is omitted.</summary>
    [HttpGet("current")]
    [ProducesResponseType<SprintDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Current([FromQuery] DateOnly? date, CancellationToken cancellationToken)
    {
        var userId = _currentUser.UserId!.Value;
        var today = date ?? Today();

        var sprint = await _db.Sprints.AsNoTracking()
            .FirstOrDefaultAsync(
                s => s.UserId == userId && s.StartDate <= today && today <= s.EndDate,
                cancellationToken);

        return sprint is null
            ? ProblemResult(StatusCodes.Status404NotFound, "There is no active sprint.")
            : Ok(ToDto(sprint));
    }

    /// <summary>
    /// Returns the current, previous or next sprint relative to the given date.
    /// offset=0: the sprint that covers the date. offset=-1: the latest sprint that ended before the date.
    /// offset=1: the earliest sprint that starts after the date.
    /// </summary>
    [HttpGet("relative")]
    [ProducesResponseType<SprintDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Relative([FromQuery] RelativeSprintQuery query, CancellationToken cancellationToken)
    {
        var userId = _currentUser.UserId!.Value;
        var date = query.Date;
        var sprints = _db.Sprints.AsNoTracking().Where(s => s.UserId == userId);

        Sprint? sprint = query.Offset switch
        {
            0 => await sprints.FirstOrDefaultAsync(
                s => s.StartDate <= date && date <= s.EndDate,
                cancellationToken),
            -1 => await sprints
                .Where(s => s.EndDate < date)
                .OrderByDescending(s => s.EndDate)
                .FirstOrDefaultAsync(cancellationToken),
            _ => await sprints
                .Where(s => s.StartDate > date)
                .OrderBy(s => s.StartDate)
                .FirstOrDefaultAsync(cancellationToken),
        };

        return sprint is null
            ? ProblemResult(StatusCodes.Status404NotFound, "There is no matching sprint.")
            : Ok(ToDto(sprint));
    }

    /// <summary>Returns a sprint by id.</summary>
    [HttpGet("{id:guid}")]
    [ProducesResponseType<SprintDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Get(Guid id, CancellationToken cancellationToken)
    {
        var sprint = await _db.Sprints.AsNoTracking().FirstOrDefaultAsync(s => s.Id == id, cancellationToken);
        return sprint is null ? SprintNotFound() : Ok(ToDto(sprint));
    }

    /// <summary>
    /// Returns per-day tasks burndown, expenses, remaining budget and real points of a sprint together with the
    /// same values of the previous sprint and of the average of all earlier sprints.
    /// </summary>
    [HttpGet("{id:guid}/metrics")]
    [ProducesResponseType<SprintComparisonDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Metrics(
        Guid id,
        [FromQuery] SprintMetricsQuery query,
        CancellationToken cancellationToken)
    {
        var sprint = await _db.Sprints.AsNoTracking().FirstOrDefaultAsync(s => s.Id == id, cancellationToken);
        if (sprint is null)
        {
            return SprintNotFound();
        }

        var timeZone = TimeZoneInfo.FindSystemTimeZoneById(query.TimeZone);
        return Ok(await _metrics.CompareAsync(sprint, timeZone, cancellationToken));
    }
    /// <summary>
    /// Creates the next sprint. It starts on the Monday after the user's last sprint (or on the Monday of the
    /// current week if there are none) and lasts as many weeks as set in the user settings.
    /// </summary>
    [HttpPost]
    [ProducesResponseType<SprintDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Create(CancellationToken cancellationToken)
    {
        var userId = _currentUser.UserId!.Value;

        var lengthWeeks = await _db.Settings
            .Where(s => s.UserId == userId)
            .Select(s => (int?)s.SprintLengthWeeks)
            .FirstOrDefaultAsync(cancellationToken) ?? UserSettings.DefaultSprintLengthWeeks;

        var lastEndDate = await _db.Sprints
            .Where(s => s.UserId == userId)
            .OrderByDescending(s => s.EndDate)
            .Select(s => (DateOnly?)s.EndDate)
            .FirstOrDefaultAsync(cancellationToken);

        var startDate = SprintCalendar.NextStart(lastEndDate, Today());
        var sprint = new Sprint
        {
            UserId = userId,
            StartDate = startDate,
            EndDate = SprintCalendar.EndFor(startDate, lengthWeeks),
        };
        _db.Sprints.Add(sprint);

        try
        {
            await _db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException exception) when (IsOverlap(exception))
        {
            return ProblemResult(StatusCodes.Status409Conflict, "The sprint overlaps an existing sprint.");
        }

        return CreatedAtAction(nameof(Get), new { id = sprint.Id }, ToDto(sprint));
    }

    /// <summary>Changes the interval of a sprint. It must start on a Monday and end on a Sunday.</summary>
    [HttpPut("{id:guid}")]
    [ProducesResponseType<SprintDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Update(Guid id, UpdateSprintRequest request, CancellationToken cancellationToken)
    {
        var sprint = await _db.Sprints.FirstOrDefaultAsync(s => s.Id == id, cancellationToken);
        if (sprint is null)
        {
            return SprintNotFound();
        }

        sprint.StartDate = request.StartDate;
        sprint.EndDate = request.EndDate;
        if (request.PlannedBudget is { } plannedBudget)
        {
            sprint.PlannedBudget = plannedBudget;
        }

        try
        {
            await _db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException exception) when (IsOverlap(exception))
        {
            return ProblemResult(StatusCodes.Status409Conflict, "The sprint overlaps an existing sprint.");
        }

        return Ok(ToDto(sprint));
    }

    /// <summary>Deletes a sprint.</summary>
    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        var sprint = await _db.Sprints.FirstOrDefaultAsync(s => s.Id == id, cancellationToken);
        if (sprint is null)
        {
            return SprintNotFound();
        }

        _db.Sprints.Remove(sprint);
        await _db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    private DateOnly Today()
    {
        return DateOnly.FromDateTime(_timeProvider.GetUtcNow().UtcDateTime);
    }

    private ObjectResult SprintNotFound()
    {
        return ProblemResult(StatusCodes.Status404NotFound, "The sprint was not found.");
    }

    private static bool IsOverlap(DbUpdateException exception)
    {
        return exception.InnerException is PostgresException { SqlState: OverlapSqlState };
    }

    private static string EncodeCursor(Sprint sprint)
    {
        var date = sprint.StartDate.ToString(DateFormat);
        return CursorCodec.Encode(new CursorValue(date, date));
    }

    private static SprintDto ToDto(Sprint sprint)
    {
        return new SprintDto(sprint.Id, sprint.UserId, sprint.StartDate, sprint.EndDate, sprint.PlannedBudget);
    }
}
