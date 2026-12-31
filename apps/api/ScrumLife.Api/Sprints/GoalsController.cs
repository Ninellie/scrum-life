using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ScrumLife.Api.Common;
using ScrumLife.Api.Data;

namespace ScrumLife.Api.Sprints;

[Route("api/goals")]
[Produces("application/json")]
[ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
public class GoalsController : ApiControllerBase
{
    private readonly AppDbContext _db;
    private readonly ICurrentUser _currentUser;

    public GoalsController(AppDbContext db, ICurrentUser currentUser)
    {
        _db = db;
        _currentUser = currentUser;
    }

    /// <summary>Returns a page of the current user's goals using cursor pagination.</summary>
    [HttpGet]
    [ProducesResponseType<CursorPage<GoalDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> List([FromQuery] ListGoalsQuery query, CancellationToken cancellationToken)
    {
        var userId = _currentUser.UserId!.Value;
        var descending = query.Sort == "-name";
        var goals = _db.Goals.AsNoTracking().Where(g => g.UserId == userId);

        if (query.SprintId is { } sprintId)
        {
            goals = goals.Where(g => g.SprintId == sprintId);
        }

        var cursor = CursorCodec.Decode(query.Cursor);
        if (cursor is not null)
        {
            var name = cursor.SortValue;
            var cursorId = Guid.Parse(cursor.Key);
            goals = ApplyNameCursor(goals, descending, name, cursorId);
        }

        goals = descending
            ? goals.OrderByDescending(g => g.Name).ThenByDescending(g => g.Id)
            : goals.OrderBy(g => g.Name).ThenBy(g => g.Id);

        var rows = await goals.Take(query.Limit + 1).ToListAsync(cancellationToken);
        var hasMore = rows.Count > query.Limit;
        var page = rows.Take(query.Limit).ToList();

        var nextCursor = hasMore
            ? CursorCodec.Encode(new CursorValue(page[^1].Name, page[^1].Id.ToString()))
            : null;
        var items = page.Select(ToDto).ToList();
        return Ok(new CursorPage<GoalDto>(items, nextCursor, hasMore));
    }

    /// <summary>Returns a goal by id.</summary>
    [HttpGet("{id:guid}")]
    [ProducesResponseType<GoalDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Get(Guid id, CancellationToken cancellationToken)
    {
        var goal = await _db.Goals.AsNoTracking().FirstOrDefaultAsync(g => g.Id == id, cancellationToken);
        return goal is null ? GoalNotFound() : Ok(ToDto(goal));
    }

    /// <summary>Creates a goal in a sprint. Names are not unique.</summary>
    [HttpPost]
    [ProducesResponseType<GoalDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Create(CreateGoalRequest request, CancellationToken cancellationToken)
    {
        var sprint = await _db.Sprints.AsNoTracking()
            .FirstOrDefaultAsync(s => s.Id == request.SprintId, cancellationToken);
        if (sprint is null)
        {
            return FieldProblem("sprintId", "The sprint was not found.");
        }

        var goal = new Goal
        {
            UserId = sprint.UserId,
            SprintId = sprint.Id,
            Name = request.Name.Trim(),
            Points = request.Points,
        };
        _db.Goals.Add(goal);
        await _db.SaveChangesAsync(cancellationToken);

        return CreatedAtAction(nameof(Get), new { id = goal.Id }, ToDto(goal));
    }

    /// <summary>Updates a goal. The sprint cannot be changed.</summary>
    [HttpPut("{id:guid}")]
    [ProducesResponseType<GoalDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Update(Guid id, UpdateGoalRequest request, CancellationToken cancellationToken)
    {
        var goal = await _db.Goals.FirstOrDefaultAsync(g => g.Id == id, cancellationToken);
        if (goal is null)
        {
            return GoalNotFound();
        }

        goal.Name = request.Name.Trim();
        goal.Points = request.Points;
        await _db.SaveChangesAsync(cancellationToken);

        return Ok(ToDto(goal));
    }

    /// <summary>Deletes a goal.</summary>
    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        var goal = await _db.Goals.FirstOrDefaultAsync(g => g.Id == id, cancellationToken);
        if (goal is null)
        {
            return GoalNotFound();
        }

        _db.Goals.Remove(goal);
        await _db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    private static IQueryable<Goal> ApplyNameCursor(
        IQueryable<Goal> goals,
        bool descending,
        string name,
        Guid cursorId)
    {
        return descending
            ? goals.Where(g =>
                string.Compare(g.Name, name) < 0
                || (g.Name == name && g.Id.CompareTo(cursorId) < 0))
            : goals.Where(g =>
                string.Compare(g.Name, name) > 0
                || (g.Name == name && g.Id.CompareTo(cursorId) > 0));
    }

    private ObjectResult GoalNotFound()
    {
        return ProblemResult(StatusCodes.Status404NotFound, "The goal was not found.");
    }

    private static GoalDto ToDto(Goal goal)
    {
        return new GoalDto(goal.Id, goal.SprintId, goal.Name, goal.Points, goal.CreatedAt);
    }
}
