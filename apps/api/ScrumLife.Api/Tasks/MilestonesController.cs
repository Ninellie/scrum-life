using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ScrumLife.Api.Common;
using ScrumLife.Api.Data;

namespace ScrumLife.Api.Tasks;

[Route("api/milestones")]
[Produces("application/json")]
[ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
public class MilestonesController : ApiControllerBase
{
    private readonly AppDbContext _db;
    private readonly ICurrentUser _currentUser;

    public MilestonesController(AppDbContext db, ICurrentUser currentUser)
    {
        _db = db;
        _currentUser = currentUser;
    }

    /// <summary>Returns a page of the current user's milestones using cursor pagination.</summary>
    [HttpGet]
    [ProducesResponseType<CursorPage<MilestoneDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> List([FromQuery] ListMilestonesQuery query, CancellationToken cancellationToken)
    {
        var userId = _currentUser.UserId!.Value;
        var descending = query.Sort == "-order";
        var milestones = _db.Milestones.AsNoTracking().Where(m => m.UserId == userId);

        if (query.ProjectId is { } projectId)
        {
            milestones = milestones.Where(m => m.ProjectId == projectId);
        }

        var cursor = CursorCodec.Decode(query.Cursor);
        if (cursor is not null)
        {
            var order = int.Parse(cursor.SortValue);
            var cursorId = Guid.Parse(cursor.Key);
            milestones = descending
                ? milestones.Where(m =>
                    m.Order < order
                    || (m.Order == order && m.Id.CompareTo(cursorId) < 0))
                : milestones.Where(m =>
                    m.Order > order
                    || (m.Order == order && m.Id.CompareTo(cursorId) > 0));
        }

        milestones = descending
            ? milestones.OrderByDescending(m => m.Order).ThenByDescending(m => m.Id)
            : milestones.OrderBy(m => m.Order).ThenBy(m => m.Id);

        var rows = await milestones.Take(query.Limit + 1).ToListAsync(cancellationToken);
        var hasMore = rows.Count > query.Limit;
        var page = rows.Take(query.Limit).ToList();

        var nextCursor = hasMore
            ? CursorCodec.Encode(new CursorValue(page[^1].Order.ToString(), page[^1].Id.ToString()))
            : null;
        var ids = page.Select(m => m.Id).ToList();
        var usage = await _db.Tasks.AsNoTracking()
            .Where(t => t.MilestoneId != null && ids.Contains(t.MilestoneId.Value))
            .GroupBy(t => t.MilestoneId!.Value)
            .Select(g => new { MilestoneId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(row => row.MilestoneId, row => row.Count, cancellationToken);
        var items = page.Select(m => ToDto(m, usage.GetValueOrDefault(m.Id))).ToList();
        return Ok(new CursorPage<MilestoneDto>(items, nextCursor, hasMore));
    }

    /// <summary>Returns a milestone by id.</summary>
    [HttpGet("{id:guid}")]
    [ProducesResponseType<MilestoneDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Get(Guid id, CancellationToken cancellationToken)
    {
        var milestone = await _db.Milestones.AsNoTracking().FirstOrDefaultAsync(m => m.Id == id, cancellationToken);
        if (milestone is null)
        {
            return MilestoneNotFound();
        }

        return Ok(ToDto(milestone, await CountUsageAsync(id, cancellationToken)));
    }

    /// <summary>Creates a milestone in a project. The name is optional and not unique. The milestone gets the next order in the project.</summary>
    [HttpPost]
    [ProducesResponseType<MilestoneDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Create(MilestoneRequest request, CancellationToken cancellationToken)
    {
        var userId = _currentUser.UserId!.Value;
        var failure = await ResolveProjectAsync(userId, request.ProjectId, cancellationToken);
        if (failure is not null)
        {
            return failure;
        }

        var milestone = new Milestone
        {
            UserId = userId,
            ProjectId = request.ProjectId,
            Name = TaskRules.NormalizeText(request.Name),
            Description = TaskRules.NormalizeText(request.Description),
            Order = await NextOrderAsync(request.ProjectId, cancellationToken),
        };
        _db.Milestones.Add(milestone);
        await _db.SaveChangesAsync(cancellationToken);

        return CreatedAtAction(nameof(Get), new { id = milestone.Id }, ToDto(milestone, 0));
    }

    /// <summary>Updates a milestone. The project cannot be changed while the milestone has tasks. Moving to another project assigns the next order there.</summary>
    [HttpPut("{id:guid}")]
    [ProducesResponseType<MilestoneDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Update(Guid id, MilestoneRequest request, CancellationToken cancellationToken)
    {
        var milestone = await _db.Milestones.FirstOrDefaultAsync(m => m.Id == id, cancellationToken);
        if (milestone is null)
        {
            return MilestoneNotFound();
        }

        var failure = await ResolveProjectAsync(milestone.UserId, request.ProjectId, cancellationToken);
        if (failure is not null)
        {
            return failure;
        }

        if (milestone.ProjectId != request.ProjectId
            && await _db.Tasks.AnyAsync(t => t.MilestoneId == id, cancellationToken))
        {
            return ProblemResult(
                StatusCodes.Status409Conflict,
                "The project of a milestone that has tasks cannot be changed.");
        }

        if (milestone.ProjectId != request.ProjectId)
        {
            milestone.Order = await NextOrderAsync(request.ProjectId, cancellationToken);
        }

        milestone.ProjectId = request.ProjectId;
        milestone.Name = TaskRules.NormalizeText(request.Name);
        milestone.Description = TaskRules.NormalizeText(request.Description);
        await _db.SaveChangesAsync(cancellationToken);

        return Ok(ToDto(milestone, await CountUsageAsync(id, cancellationToken)));
    }

    /// <summary>Deletes a milestone. Tasks that used it stay in the project without a milestone.</summary>
    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        var milestone = await _db.Milestones.FirstOrDefaultAsync(m => m.Id == id, cancellationToken);
        if (milestone is null)
        {
            return MilestoneNotFound();
        }

        _db.Milestones.Remove(milestone);
        await _db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    private async Task<int> NextOrderAsync(Guid projectId, CancellationToken cancellationToken)
    {
        var maxOrder = await _db.Milestones
            .Where(m => m.ProjectId == projectId)
            .MaxAsync(m => (int?)m.Order, cancellationToken);
        return (maxOrder ?? 0) + 1;
    }

    private async Task<ObjectResult?> ResolveProjectAsync(
        Guid userId,
        Guid projectId,
        CancellationToken cancellationToken)
    {
        var exists = await _db.Projects.AsNoTracking()
            .AnyAsync(p => p.Id == projectId && p.UserId == userId, cancellationToken);
        return exists ? null : FieldProblem("projectId", "The project was not found.");
    }

    private ObjectResult MilestoneNotFound()
    {
        return ProblemResult(StatusCodes.Status404NotFound, "The milestone was not found.");
    }

    private Task<int> CountUsageAsync(Guid milestoneId, CancellationToken cancellationToken)
    {
        return _db.Tasks.CountAsync(t => t.MilestoneId == milestoneId, cancellationToken);
    }

    private static MilestoneDto ToDto(Milestone milestone, int usageCount)
    {
        return new MilestoneDto(
            milestone.Id,
            milestone.ProjectId,
            milestone.Name,
            milestone.Description,
            milestone.Order,
            usageCount);
    }
}
