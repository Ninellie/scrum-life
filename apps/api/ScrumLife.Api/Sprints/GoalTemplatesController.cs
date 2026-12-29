using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ScrumLife.Api.Common;
using ScrumLife.Api.Data;

namespace ScrumLife.Api.Sprints;

[Route("api/goal-templates")]
[Produces("application/json")]
[ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
public class GoalTemplatesController : ApiControllerBase
{
    private readonly AppDbContext _db;
    private readonly ICurrentUser _currentUser;

    public GoalTemplatesController(AppDbContext db, ICurrentUser currentUser)
    {
        _db = db;
        _currentUser = currentUser;
    }

    /// <summary>Returns a page of the current user's goal templates using cursor pagination.</summary>
    [HttpGet]
    [ProducesResponseType<CursorPage<GoalTemplateDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> List(
        [FromQuery] ListGoalTemplatesQuery query,
        CancellationToken cancellationToken)
    {
        var userId = _currentUser.UserId!.Value;
        var descending = query.Sort == "-name";
        var templates = _db.GoalTemplates.AsNoTracking().Where(t => t.UserId == userId);

        var cursor = CursorCodec.Decode(query.Cursor);
        if (cursor is not null)
        {
            var name = cursor.SortValue;
            var cursorId = Guid.Parse(cursor.Key);
            templates = ApplyNameCursor(templates, descending, name, cursorId);
        }

        templates = descending
            ? templates.OrderByDescending(t => t.Name).ThenByDescending(t => t.Id)
            : templates.OrderBy(t => t.Name).ThenBy(t => t.Id);

        var rows = await templates.Take(query.Limit + 1).ToListAsync(cancellationToken);
        var hasMore = rows.Count > query.Limit;
        var page = rows.Take(query.Limit).ToList();

        var nextCursor = hasMore
            ? CursorCodec.Encode(new CursorValue(page[^1].Name, page[^1].Id.ToString()))
            : null;
        var items = page.Select(ToDto).ToList();
        return Ok(new CursorPage<GoalTemplateDto>(items, nextCursor, hasMore));
    }

    /// <summary>Returns a goal template by id.</summary>
    [HttpGet("{id:guid}")]
    [ProducesResponseType<GoalTemplateDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Get(Guid id, CancellationToken cancellationToken)
    {
        var template = await _db.GoalTemplates.AsNoTracking()
            .FirstOrDefaultAsync(t => t.Id == id, cancellationToken);
        return template is null ? TemplateNotFound() : Ok(ToDto(template));
    }

    /// <summary>Creates a goal template. Names are not unique.</summary>
    [HttpPost]
    [ProducesResponseType<GoalTemplateDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Create(GoalTemplateRequest request, CancellationToken cancellationToken)
    {
        var template = new GoalTemplate
        {
            UserId = _currentUser.UserId!.Value,
            Name = request.Name.Trim(),
            Points = request.Points,
        };
        _db.GoalTemplates.Add(template);
        await _db.SaveChangesAsync(cancellationToken);

        return CreatedAtAction(nameof(Get), new { id = template.Id }, ToDto(template));
    }

    /// <summary>Updates a goal template.</summary>
    [HttpPut("{id:guid}")]
    [ProducesResponseType<GoalTemplateDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Update(
        Guid id,
        GoalTemplateRequest request,
        CancellationToken cancellationToken)
    {
        var template = await _db.GoalTemplates.FirstOrDefaultAsync(t => t.Id == id, cancellationToken);
        if (template is null)
        {
            return TemplateNotFound();
        }

        template.Name = request.Name.Trim();
        template.Points = request.Points;
        await _db.SaveChangesAsync(cancellationToken);

        return Ok(ToDto(template));
    }

    /// <summary>Deletes a goal template.</summary>
    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        var template = await _db.GoalTemplates.FirstOrDefaultAsync(t => t.Id == id, cancellationToken);
        if (template is null)
        {
            return TemplateNotFound();
        }

        _db.GoalTemplates.Remove(template);
        await _db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    private static IQueryable<GoalTemplate> ApplyNameCursor(
        IQueryable<GoalTemplate> templates,
        bool descending,
        string name,
        Guid cursorId)
    {
        return descending
            ? templates.Where(t =>
                string.Compare(t.Name, name) < 0
                || (t.Name == name && t.Id.CompareTo(cursorId) < 0))
            : templates.Where(t =>
                string.Compare(t.Name, name) > 0
                || (t.Name == name && t.Id.CompareTo(cursorId) > 0));
    }

    private ObjectResult TemplateNotFound()
    {
        return ProblemResult(StatusCodes.Status404NotFound, "The goal template was not found.");
    }

    private static GoalTemplateDto ToDto(GoalTemplate template)
    {
        return new GoalTemplateDto(template.Id, template.Name, template.Points);
    }
}
