using System.Globalization;
using System.Text;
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
    private const long MaxImportBytes = 5 * 1024 * 1024;

    private readonly AppDbContext _db;
    private readonly ICurrentUser _currentUser;
    private readonly TaskImporter _importer;

    public TasksController(AppDbContext db, ICurrentUser currentUser, TaskImporter importer)
    {
        _db = db;
        _currentUser = currentUser;
        _importer = importer;
    }

    /// <summary>Returns a page of the current user's tasks using cursor pagination.</summary>
    [HttpGet]
    [ProducesResponseType<CursorPage<TaskDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> List([FromQuery] ListTasksQuery query, CancellationToken cancellationToken)
    {
        var userId = _currentUser.UserId!.Value;
        var tasks = _db.Tasks.AsNoTracking()
            .Where(t => t.UserId == userId)
            .ApplyFilters(query);

        var cursor = CursorCodec.Decode(query.Cursor);
        var ordered = query.SortsByCreation
            ? OrderByCreation(tasks, query.Sort == "-createdAt", cursor)
            : OrderByDeadline(tasks, query.Sort == "-deadlineDate", cursor);

        var rows = await ordered.Take(query.Limit + 1).ToListAsync(cancellationToken);
        var hasMore = rows.Count > query.Limit;
        var page = rows.Take(query.Limit).ToList();
        var ids = page.Select(t => t.Id).ToList();
        var usage = await _db.Stats.AsNoTracking()
            .Where(s => s.TaskId != null && ids.Contains(s.TaskId!.Value))
            .GroupBy(s => s.TaskId!.Value)
            .Select(g => new { TaskId = g.Key, Count = g.Count(), Minutes = g.Sum(s => s.DurationMinutes) })
            .ToDictionaryAsync(row => row.TaskId, row => (row.Count, row.Minutes), cancellationToken);
        var items = page.Select(t => ToDto(t, usage.GetValueOrDefault(t.Id))).ToList();

        var nextCursor = hasMore
            ? CursorCodec.Encode(new CursorValue(
                query.SortsByCreation
                    ? ListTasksQuery.FormatCreatedAt(page[^1].CreatedAt)
                    : ListTasksQuery.FormatCursorValue(page[^1].DeadlineDate),
                page[^1].Id.ToString()))
            : null;
        return Ok(new CursorPage<TaskDto>(items, nextCursor, hasMore));
    }
    /// <summary>Returns a task by id.</summary>
    [HttpGet("{id:guid}")]
    [ProducesResponseType<TaskDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Get(Guid id, CancellationToken cancellationToken)
    {
        var task = await _db.Tasks.AsNoTracking().FirstOrDefaultAsync(t => t.Id == id, cancellationToken);
        return task is null ? TaskNotFound() : Ok(ToDto(task, await GetUsageAsync(id, cancellationToken)));
    }

    /// <summary>
    /// Creates a task. The milestone, category, story minutes, deadline and completion time are optional.
    /// Without a category the task gets the category of its project.
    /// </summary>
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
            CategoryId = request.CategoryId ?? await _db.Projects
                .Where(p => p.Id == request.ProjectId)
                .Select(p => p.CategoryId)
                .FirstOrDefaultAsync(cancellationToken),
            StoryMinutes = request.StoryMinutes,
            DeadlineDate = request.DeadlineDate,
            CompletedAt = request.CompletedAt?.ToUniversalTime(),
        };
        _db.Tasks.Add(task);
        await _db.SaveChangesAsync(cancellationToken);

        return CreatedAtAction(nameof(Get), new { id = task.Id }, ToDto(task, (0, 0)));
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

        return Ok(ToDto(task, await GetUsageAsync(id, cancellationToken)));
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

    /// <summary>
    /// Imports tasks from a CSV file (UTF-8, comma-separated, header row required).
    /// Columns: project (required), name, description, projectColor (#rrggbb, used only for a new project),
    /// milestone, category, storyMinutes, deadlineDate (yyyy-MM-dd), completedAt (ISO 8601).
    /// Missing projects, milestones and categories are created. An empty category means the category of the project.
    /// With dryRun=true nothing is saved and the report shows what would happen.
    /// Nothing is saved if the report contains errors.
    /// </summary>
    [HttpPost("import")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(MaxImportBytes)]
    [ProducesResponseType<TaskImportReportDto>(StatusCodes.Status200OK)]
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
                "A project, milestone or category with the same name was created concurrently. Try again.");
        }
    }

    /// <summary>Exports tasks as CSV, either filtered or all of the user's tasks.</summary>
    [HttpGet("export")]
    [Produces("text/csv")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Export([FromQuery] TasksExportQuery query, CancellationToken cancellationToken)
    {
        var userId = _currentUser.UserId!.Value;
        var tasks = _db.Tasks.AsNoTracking()
            .Include(t => t.Project)
            .Include(t => t.Milestone)
            .Include(t => t.Category)
            .Where(t => t.UserId == userId);

        if (query.Scope == "filtered")
        {
            tasks = tasks.ApplyFilters(query);
        }

        var rows = await tasks.OrderBy(t => t.CreatedAt).ThenBy(t => t.Id).ToListAsync(cancellationToken);

        var csv = new StringBuilder();
        csv.AppendLine("project,projectColor,milestone,name,description,category,storyMinutes,deadlineDate,completedAt");
        foreach (var task in rows)
        {
            csv.AppendLine(string.Join(
                ",",
                CsvWriter.Field(task.Project!.Name),
                CsvWriter.Field(task.Project.Color),
                CsvWriter.Field(task.Milestone?.Name ?? string.Empty),
                CsvWriter.Field(task.Name ?? string.Empty),
                CsvWriter.Field(task.Description ?? string.Empty),
                CsvWriter.Field(task.Category?.Name ?? string.Empty),
                CsvWriter.Field(task.StoryMinutes?.ToString(CultureInfo.InvariantCulture) ?? string.Empty),
                CsvWriter.Field(task.DeadlineDate?.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture) ?? string.Empty),
                CsvWriter.Field(task.CompletedAt?.ToString("o", CultureInfo.InvariantCulture) ?? string.Empty)));
        }

        var bytes = Encoding.UTF8.GetBytes(csv.ToString());
        return File(bytes, "text/csv", "tasks.csv");
    }

    private static IQueryable<ProjectTask> OrderByDeadline(
        IQueryable<ProjectTask> tasks,
        bool descending,
        CursorValue? cursor)
    {
        if (cursor is not null)
        {
            ListTasksQuery.TryParseCursorValue(cursor.SortValue, out var cursorDeadline);
            tasks = ApplyDeadlineCursor(tasks, descending, cursorDeadline, Guid.Parse(cursor.Key));
        }

        return descending
            ? tasks.OrderBy(t => t.DeadlineDate == null).ThenByDescending(t => t.DeadlineDate).ThenByDescending(t => t.Id)
            : tasks.OrderBy(t => t.DeadlineDate == null).ThenBy(t => t.DeadlineDate).ThenBy(t => t.Id);
    }

    private static IQueryable<ProjectTask> OrderByCreation(
        IQueryable<ProjectTask> tasks,
        bool descending,
        CursorValue? cursor)
    {
        if (cursor is not null)
        {
            ListTasksQuery.TryParseCreatedAt(cursor.SortValue, out var createdAt);
            var cursorId = Guid.Parse(cursor.Key);
            tasks = descending
                ? tasks.Where(t => t.CreatedAt < createdAt || (t.CreatedAt == createdAt && t.Id.CompareTo(cursorId) < 0))
                : tasks.Where(t => t.CreatedAt > createdAt || (t.CreatedAt == createdAt && t.Id.CompareTo(cursorId) > 0));
        }

        return descending
            ? tasks.OrderByDescending(t => t.CreatedAt).ThenByDescending(t => t.Id)
            : tasks.OrderBy(t => t.CreatedAt).ThenBy(t => t.Id);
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

    private async Task<(int Count, int Minutes)> GetUsageAsync(Guid taskId, CancellationToken cancellationToken)
    {
        var durations = await _db.Stats.AsNoTracking()
            .Where(s => s.TaskId == taskId)
            .Select(s => s.DurationMinutes)
            .ToListAsync(cancellationToken);
        return (durations.Count, durations.Sum());
    }

    private ObjectResult TaskNotFound()
    {
        return ProblemResult(StatusCodes.Status404NotFound, "The task was not found.");
    }

    private static TaskDto ToDto(ProjectTask task, (int Count, int Minutes) usage)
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
            task.CompletedAt,
            usage.Count,
            usage.Minutes);
    }
}
