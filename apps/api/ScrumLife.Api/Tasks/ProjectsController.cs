using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ScrumLife.Api.Common;
using ScrumLife.Api.Data;

namespace ScrumLife.Api.Tasks;

[Route("api/projects")]
[Produces("application/json")]
[ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
public class ProjectsController : ApiControllerBase
{
    private readonly AppDbContext _db;
    private readonly ICurrentUser _currentUser;

    public ProjectsController(AppDbContext db, ICurrentUser currentUser)
    {
        _db = db;
        _currentUser = currentUser;
    }

    /// <summary>Returns a page of the current user's projects using cursor pagination.</summary>
    [HttpGet]
    [ProducesResponseType<CursorPage<ProjectDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> List([FromQuery] ListProjectsQuery query, CancellationToken cancellationToken)
    {
        var userId = _currentUser.UserId!.Value;
        var descending = query.Sort == "-name";
        var projects = _db.Projects.AsNoTracking().Where(p => p.UserId == userId);

        var cursor = CursorCodec.Decode(query.Cursor);
        if (cursor is not null)
        {
            var name = cursor.SortValue;
            projects = descending
                ? projects.Where(p => string.Compare(p.Name, name) < 0)
                : projects.Where(p => string.Compare(p.Name, name) > 0);
        }

        projects = descending ? projects.OrderByDescending(p => p.Name) : projects.OrderBy(p => p.Name);

        var rows = await projects.Take(query.Limit + 1).ToListAsync(cancellationToken);
        var hasMore = rows.Count > query.Limit;
        var page = rows.Take(query.Limit).ToList();

        var nextCursor = hasMore
            ? CursorCodec.Encode(new CursorValue(page[^1].Name, page[^1].Id.ToString()))
            : null;
        var ids = page.Select(p => p.Id).ToList();
        var usage = await _db.Tasks.AsNoTracking()
            .Where(t => ids.Contains(t.ProjectId))
            .GroupBy(t => t.ProjectId)
            .Select(g => new { ProjectId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(row => row.ProjectId, row => row.Count, cancellationToken);
        var items = page.Select(p => ToDto(p, usage.GetValueOrDefault(p.Id))).ToList();
        return Ok(new CursorPage<ProjectDto>(items, nextCursor, hasMore));
    }

    /// <summary>Returns a project by id.</summary>
    [HttpGet("{id:guid}")]
    [ProducesResponseType<ProjectDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Get(Guid id, CancellationToken cancellationToken)
    {
        var project = await _db.Projects.AsNoTracking().FirstOrDefaultAsync(p => p.Id == id, cancellationToken);
        if (project is null)
        {
            return ProjectNotFound();
        }

        return Ok(ToDto(project, await CountUsageAsync(id, cancellationToken)));
    }

    /// <summary>Creates a project. Names are unique per user, ignoring case. The category is optional.</summary>
    [HttpPost]
    [ProducesResponseType<ProjectDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Create(ProjectRequest request, CancellationToken cancellationToken)
    {
        var userId = _currentUser.UserId!.Value;
        var failure = await ResolveCategoryAsync(userId, request.CategoryId, cancellationToken);
        if (failure is not null)
        {
            return failure;
        }

        var project = new Project
        {
            UserId = userId,
            Name = request.Name.Trim(),
            Color = request.Color,
            Description = TaskRules.NormalizeText(request.Description),
            CategoryId = request.CategoryId,
        };
        _db.Projects.Add(project);

        try
        {
            await _db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException exception) when (DbErrors.IsUniqueViolation(exception))
        {
            return NameTaken();
        }

        return CreatedAtAction(nameof(Get), new { id = project.Id }, ToDto(project, 0));
    }

    /// <summary>Updates a project.</summary>
    [HttpPut("{id:guid}")]
    [ProducesResponseType<ProjectDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Update(Guid id, ProjectRequest request, CancellationToken cancellationToken)
    {
        var project = await _db.Projects.FirstOrDefaultAsync(p => p.Id == id, cancellationToken);
        if (project is null)
        {
            return ProjectNotFound();
        }

        var failure = await ResolveCategoryAsync(project.UserId, request.CategoryId, cancellationToken);
        if (failure is not null)
        {
            return failure;
        }

        project.Name = request.Name.Trim();
        project.Color = request.Color;
        project.Description = TaskRules.NormalizeText(request.Description);
        project.CategoryId = request.CategoryId;

        try
        {
            await _db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException exception) when (DbErrors.IsUniqueViolation(exception))
        {
            return NameTaken();
        }

        return Ok(ToDto(project, await CountUsageAsync(id, cancellationToken)));
    }

    /// <summary>Deletes a project together with its milestones and tasks.</summary>
    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        var project = await _db.Projects.FirstOrDefaultAsync(p => p.Id == id, cancellationToken);
        if (project is null)
        {
            return ProjectNotFound();
        }

        _db.Projects.Remove(project);
        await _db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    private async Task<ObjectResult?> ResolveCategoryAsync(
        Guid userId,
        Guid? categoryId,
        CancellationToken cancellationToken)
    {
        if (categoryId is null)
        {
            return null;
        }

        var exists = await _db.StatCategories.AsNoTracking()
            .AnyAsync(c => c.Id == categoryId && c.UserId == userId, cancellationToken);
        return exists ? null : FieldProblem("categoryId", "The category was not found.");
    }

    private ObjectResult ProjectNotFound()
    {
        return ProblemResult(StatusCodes.Status404NotFound, "The project was not found.");
    }

    private ObjectResult NameTaken()
    {
        return ProblemResult(StatusCodes.Status409Conflict, "A project with this name already exists.");
    }

    private Task<int> CountUsageAsync(Guid projectId, CancellationToken cancellationToken)
    {
        return _db.Tasks.CountAsync(t => t.ProjectId == projectId, cancellationToken);
    }

    private static ProjectDto ToDto(Project project, int usageCount)
    {
        return new ProjectDto(project.Id, project.Name, project.Color, project.Description, project.CategoryId, usageCount);
    }
}
