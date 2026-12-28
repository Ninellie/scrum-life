using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ScrumLife.Api.Common;
using ScrumLife.Api.Data;

namespace ScrumLife.Api.Tasks;

[Route("api/tasks")]
[Produces("application/json")]
[ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
public class TasksController : ApiControllerBase
{
    private readonly AppDbContext _db;
    private readonly ICurrentUser _currentUser;

    public TasksController(AppDbContext db, ICurrentUser currentUser)
    {
        _db = db;
        _currentUser = currentUser;
    }

    /// <summary>Returns a page of the current user's tasks using cursor pagination.</summary>
    [HttpGet]
    [ProducesResponseType<CursorPage<TaskDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> List([FromQuery] ListTasksQuery query, CancellationToken cancellationToken)
    {
        var userId = _currentUser.UserId!.Value;
        var descending = query.Sort == "-deadlineDate";
        var tasks = _db.Tasks.AsNoTracking()
            .Where(t => t.UserId == userId)
            .ApplyFilters(
                query.ProjectId,
                query.MilestoneId,
                query.CategoryIds,
                query.Uncategorized,
                query.From,
                query.To,
                query.Backlog,
                query.Completed);

        var cursor = CursorCodec.Decode(query.Cursor);
        if (cursor is not null)
        {
            ListTasksQuery.TryParseCursorValue(cursor.SortValue, out var cursorDeadline);
            var cursorId = Guid.Parse(cursor.Key);
            tasks = ApplyDeadlineCursor(tasks, descending, cursorDeadline, cursorId);
        }

        var ordered = descending
            ? tasks.OrderBy(t => t.DeadlineDate == null).ThenByDescending(t => t.DeadlineDate).ThenByDescending(t => t.Id)
            : tasks.OrderBy(t => t.DeadlineDate == null).ThenBy(t => t.DeadlineDate).ThenBy(t => t.Id);

        var rows = await ordered.Take(query.Limit + 1).ToListAsync(cancellationToken);
        var hasMore = rows.Count > query.Limit;
        var page = rows.Take(query.Limit).Select(ToDto).ToList();

        var nextCursor = hasMore
            ? CursorCodec.Encode(new CursorValue(ListTasksQuery.FormatCursorValue(page[^1].DeadlineDate), page[^1].Id.ToString()))
            : null;
        return Ok(new CursorPage<TaskDto>(page, nextCursor, hasMore));
    }

    /// <summary>Returns a task by id.</summary>
    [HttpGet("{id:guid}")]
    [ProducesResponseType<TaskDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Get(Guid id, CancellationToken cancellationToken)
    {
        var task = await _db.Tasks.AsNoTracking().FirstOrDefaultAsync(t => t.Id == id, cancellationToken);
        return task is null ? TaskNotFound() : Ok(ToDto(task));
    }

    /// <summary>Creates a task. The milestone, category, story minutes, deadline and completion time are optional.</summary>
    [HttpPost]
    [ProducesResponseType<TaskDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Create(TaskRequest request, CancellationToken cancellationToken)
    {
        var userId = _currentUser.UserId!.Value;
        var failure = await ResolveRelationsAsync(
            userId,
            request.ProjectId,
            request.MilestoneId,
            request.CategoryId,
            cancellationToken);
        if (failure is not null)
        {
            return failure;
        }

        var task = new ProjectTask
        {
            UserId = userId,
            ProjectId = request.ProjectId,
            MilestoneId = request.MilestoneId,
            Name = TaskRules.NormalizeText(request.Name),
            Description = TaskRules.NormalizeText(request.Description),
            CategoryId = request.CategoryId,
            StoryMinutes = request.StoryMinutes,
            DeadlineDate = request.DeadlineDate,
            CompletedAt = request.CompletedAt?.ToUniversalTime(),
        };
        _db.Tasks.Add(task);
        await _db.SaveChangesAsync(cancellationToken);

        return CreatedAtAction(nameof(Get), new { id = task.Id }, ToDto(task));
    }

    /// <summary>Updates a task. An empty deadline puts the task in the backlog. An empty completedAt reopens it.</summary>
    [HttpPut("{id:guid}")]
    [ProducesResponseType<TaskDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Update(Guid id, TaskRequest request, CancellationToken cancellationToken)
    {
        var task = await _db.Tasks.FirstOrDefaultAsync(t => t.Id == id, cancellationToken);
        if (task is null)
        {
            return TaskNotFound();
        }

        var failure = await ResolveRelationsAsync(
            task.UserId,
            request.ProjectId,
            request.MilestoneId,
            request.CategoryId,
            cancellationToken);
        if (failure is not null)
        {
            return failure;
        }

        task.ProjectId = request.ProjectId;
        task.MilestoneId = request.MilestoneId;
        task.Name = TaskRules.NormalizeText(request.Name);
        task.Description = TaskRules.NormalizeText(request.Description);
        task.CategoryId = request.CategoryId;
        task.StoryMinutes = request.StoryMinutes;
        task.DeadlineDate = request.DeadlineDate;
        task.CompletedAt = request.CompletedAt?.ToUniversalTime();
        await _db.SaveChangesAsync(cancellationToken);

        return Ok(ToDto(task));
    }

    /// <summary>Deletes a task.</summary>
    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        var task = await _db.Tasks.FirstOrDefaultAsync(t => t.Id == id, cancellationToken);
        if (task is null)
        {
            return TaskNotFound();
        }

        _db.Tasks.Remove(task);
        await _db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    private static IQueryable<ProjectTask> ApplyDeadlineCursor(
        IQueryable<ProjectTask> tasks,
        bool descending,
        DateOnly? cursorDeadline,
        Guid cursorId)
    {
        if (cursorDeadline is null)
        {
            return descending
                ? tasks.Where(t => t.DeadlineDate == null && t.Id.CompareTo(cursorId) < 0)
                : tasks.Where(t => t.DeadlineDate == null && t.Id.CompareTo(cursorId) > 0);
        }

        return descending
            ? tasks.Where(t =>
                t.DeadlineDate == null
                || t.DeadlineDate < cursorDeadline
                || (t.DeadlineDate == cursorDeadline && t.Id.CompareTo(cursorId) < 0))
            : tasks.Where(t =>
                t.DeadlineDate == null
                || t.DeadlineDate > cursorDeadline
                || (t.DeadlineDate == cursorDeadline && t.Id.CompareTo(cursorId) > 0));
    }

    private async Task<ObjectResult?> ResolveRelationsAsync(
        Guid userId,
        Guid projectId,
        Guid? milestoneId,
        Guid? categoryId,
        CancellationToken cancellationToken)
    {
        var projectExists = await _db.Projects.AsNoTracking()
            .AnyAsync(p => p.Id == projectId && p.UserId == userId, cancellationToken);
        if (!projectExists)
        {
            return FieldProblem("projectId", "The project was not found.");
        }

        if (milestoneId is { } milestone)
        {
            var milestoneProjectId = await _db.Milestones.AsNoTracking()
                .Where(m => m.Id == milestone && m.UserId == userId)
                .Select(m => (Guid?)m.ProjectId)
                .FirstOrDefaultAsync(cancellationToken);
            if (milestoneProjectId is null)
            {
                return FieldProblem("milestoneId", "The milestone was not found.");
            }

            if (milestoneProjectId != projectId)
            {
                return FieldProblem("milestoneId", "The milestone does not belong to the project.");
            }
        }

        if (categoryId is { } category)
        {
            var categoryExists = await _db.StatCategories.AsNoTracking()
                .AnyAsync(c => c.Id == category && c.UserId == userId, cancellationToken);
            if (!categoryExists)
            {
                return FieldProblem("categoryId", "The category was not found.");
            }
        }

        return null;
    }

    private ObjectResult TaskNotFound()
    {
        return ProblemResult(StatusCodes.Status404NotFound, "The task was not found.");
    }

    private static TaskDto ToDto(ProjectTask task)
    {
        return new TaskDto(
            task.Id,
            task.ProjectId,
            task.MilestoneId,
            task.Name,
            task.Description,
            task.CategoryId,
            task.StoryMinutes,
            task.DeadlineDate,
            task.CompletedAt);
    }
}
