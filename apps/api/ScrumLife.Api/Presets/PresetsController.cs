using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ScrumLife.Api.Common;
using ScrumLife.Api.Data;

namespace ScrumLife.Api.Presets;

public record ChartPresetDto(
    string Id,
    string Type,
    string Metric,
    string? XScale,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    bool? Expanded,
    string? Split,
    string? Size,
    string? Curve,
    bool? ShowValues);

[Route("api/users/me/presets/{page}")]
[Produces("application/json")]
[ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
public class PresetsController : ApiControllerBase
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        PropertyNameCaseInsensitive = true,
    };

    private readonly AppDbContext _db;
    private readonly ICurrentUser _currentUser;

    public PresetsController(AppDbContext db, ICurrentUser currentUser)
    {
        _db = db;
        _currentUser = currentUser;
    }

    /// <summary>Returns the current user's saved views for the page. If none exist, a default
    /// view named Основной is created and made active.</summary>
    [HttpGet]
    [ProducesResponseType<PageViewsDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Get(string page, CancellationToken cancellationToken)
    {
        if (!PresetCatalog.IsValidPage(page))
        {
            return ProblemResult(StatusCodes.Status404NotFound, "Unknown preset page.");
        }

        var userId = _currentUser.UserId!.Value;
        var views = await LoadViewsAsync(userId, page, cancellationToken);
        if (views.Count == 0)
        {
            try
            {
                await CreateDefaultViewAsync(userId, page, cancellationToken);
            }
            catch (DbUpdateException exception) when (DbErrors.IsUniqueViolation(exception))
            {
                _db.ChangeTracker.Clear();
            }

            views = await LoadViewsAsync(userId, page, cancellationToken);
            if (views.Count == 0)
            {
                await CreateDefaultViewAsync(userId, page, cancellationToken);
                views = await LoadViewsAsync(userId, page, cancellationToken);
            }
        }

        var preset = await _db.PagePresets.AsNoTracking()
            .FirstOrDefaultAsync(p => p.UserId == userId && p.Page == page, cancellationToken);
        var activeViewId = ResolveActiveViewId(preset?.ActiveViewId, views);
        return Ok(new PageViewsDto(activeViewId, views.Select(ToViewDto).ToList()));
    }

    /// <summary>Makes the given view active for the page.</summary>
    [HttpPut("active")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> SetActive(
        string page,
        SetActiveViewRequest request,
        CancellationToken cancellationToken)
    {
        if (!PresetCatalog.IsValidPage(page))
        {
            return ProblemResult(StatusCodes.Status404NotFound, "Unknown preset page.");
        }

        var userId = _currentUser.UserId!.Value;
        var view = await FindViewAsync(userId, page, request.ViewId, cancellationToken);
        if (view is null)
        {
            return ViewNotFound();
        }

        var preset = await GetOrCreatePresetAsync(userId, page, cancellationToken);
        preset.ActiveViewId = view.Id;
        await _db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    /// <summary>Creates a view and makes it active.</summary>
    [HttpPost("views")]
    [ProducesResponseType<PageViewDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> CreateView(
        string page,
        CreatePageViewRequest request,
        CancellationToken cancellationToken)
    {
        if (!PresetCatalog.IsValidPage(page))
        {
            return ProblemResult(StatusCodes.Status404NotFound, "Unknown preset page.");
        }

        var charts = (request.Charts ?? []).Select(NormalizeChart).ToList();
        var validationProblem = Validate(page, charts);
        if (validationProblem is not null)
        {
            return validationProblem;
        }

        var userId = _currentUser.UserId!.Value;
        var view = new PageView
        {
            UserId = userId,
            Page = page,
            Name = (request.Name ?? string.Empty).Trim(),
            ChartsJson = JsonSerializer.Serialize(charts, JsonOptions),
            FiltersJson = SerializeFilters(request.Filters),
        };
        _db.PageViews.Add(view);

        var preset = await GetOrCreatePresetAsync(userId, page, cancellationToken);
        preset.ActiveViewId = view.Id;

        await _db.SaveChangesAsync(cancellationToken);
        return StatusCode(StatusCodes.Status201Created, ToViewDto(view));
    }

    /// <summary>Replaces a view's name, charts and filters.</summary>
    [HttpPut("views/{id:guid}")]
    [ProducesResponseType<PageViewDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> UpdateView(
        string page,
        Guid id,
        UpdatePageViewRequest request,
        CancellationToken cancellationToken)
    {
        if (!PresetCatalog.IsValidPage(page))
        {
            return ProblemResult(StatusCodes.Status404NotFound, "Unknown preset page.");
        }

        var charts = (request.Charts ?? []).Select(NormalizeChart).ToList();
        var validationProblem = Validate(page, charts);
        if (validationProblem is not null)
        {
            return validationProblem;
        }

        var userId = _currentUser.UserId!.Value;
        var view = await FindViewAsync(userId, page, id, cancellationToken);
        if (view is null)
        {
            return ViewNotFound();
        }

        view.Name = (request.Name ?? string.Empty).Trim();
        view.ChartsJson = JsonSerializer.Serialize(charts, JsonOptions);
        view.FiltersJson = SerializeFilters(request.Filters);

        await _db.SaveChangesAsync(cancellationToken);
        return Ok(ToViewDto(view));
    }

    /// <summary>Deletes a view. The last remaining view cannot be deleted. If the active view is
    /// deleted, the first remaining view (by creation date) becomes active.</summary>
    [HttpDelete("views/{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> DeleteView(string page, Guid id, CancellationToken cancellationToken)
    {
        if (!PresetCatalog.IsValidPage(page))
        {
            return ProblemResult(StatusCodes.Status404NotFound, "Unknown preset page.");
        }

        var userId = _currentUser.UserId!.Value;
        var views = await _db.PageViews
            .Where(v => v.UserId == userId && v.Page == page)
            .OrderBy(v => v.CreatedAt)
            .ToListAsync(cancellationToken);
        var view = views.FirstOrDefault(v => v.Id == id);
        if (view is null)
        {
            return ViewNotFound();
        }

        if (views.Count == 1)
        {
            return ProblemResult(StatusCodes.Status409Conflict, "The last view cannot be deleted.");
        }

        _db.PageViews.Remove(view);

        var preset = await _db.PagePresets
            .FirstOrDefaultAsync(p => p.UserId == userId && p.Page == page, cancellationToken);
        if (preset is not null && preset.ActiveViewId == view.Id)
        {
            preset.ActiveViewId = views.First(v => v.Id != view.Id).Id;
        }

        await _db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    private async Task<List<PageView>> LoadViewsAsync(Guid userId, string page, CancellationToken cancellationToken)
    {
        return await _db.PageViews.AsNoTracking()
            .Where(v => v.UserId == userId && v.Page == page)
            .OrderBy(v => v.CreatedAt)
            .ToListAsync(cancellationToken);
    }

    private async Task<PageView?> FindViewAsync(
        Guid userId,
        string page,
        Guid id,
        CancellationToken cancellationToken)
    {
        return await _db.PageViews.FirstOrDefaultAsync(
            v => v.Id == id && v.UserId == userId && v.Page == page,
            cancellationToken);
    }

    private async Task CreateDefaultViewAsync(Guid userId, string page, CancellationToken cancellationToken)
    {
        await using var transaction = await _db.Database.BeginTransactionAsync(cancellationToken);
        await transaction.CreateSavepointAsync("before_preset", cancellationToken);

        PagePreset preset;
        try
        {
            preset = await GetOrCreatePresetAsync(userId, page, cancellationToken);
            await _db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException exception) when (DbErrors.IsUniqueViolation(exception))
        {
            await transaction.RollbackToSavepointAsync("before_preset", cancellationToken);
            _db.ChangeTracker.Clear();
            preset = await _db.PagePresets.FirstAsync(
                p => p.UserId == userId && p.Page == page,
                cancellationToken);
        }

        await _db.Database.ExecuteSqlInterpolatedAsync(
            $"SELECT 1 FROM page_presets WHERE user_id = {userId} AND page = {page} FOR UPDATE",
            cancellationToken);

        var hasViews = await _db.PageViews.AnyAsync(
            v => v.UserId == userId && v.Page == page,
            cancellationToken);
        if (hasViews)
        {
            await transaction.CommitAsync(cancellationToken);
            return;
        }

        var view = new PageView
        {
            UserId = userId,
            Page = page,
            Name = PageViewRules.DefaultName,
            ChartsJson = "[]",
            FiltersJson = "{}",
        };
        _db.PageViews.Add(view);
        preset.ActiveViewId = view.Id;
        await _db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
    }

    private async Task<PagePreset> GetOrCreatePresetAsync(Guid userId, string page, CancellationToken cancellationToken)
    {
        var preset = await _db.PagePresets
            .FirstOrDefaultAsync(p => p.UserId == userId && p.Page == page, cancellationToken);
        if (preset is not null)
        {
            return preset;
        }

        preset = new PagePreset { UserId = userId, Page = page };
        _db.PagePresets.Add(preset);
        return preset;
    }

    private static Guid ResolveActiveViewId(Guid? activeViewId, IReadOnlyList<PageView> views)
    {
        if (activeViewId is Guid id && views.Any(v => v.Id == id))
        {
            return id;
        }

        return views[0].Id;
    }

    private ObjectResult ViewNotFound()
    {
        return ProblemResult(StatusCodes.Status404NotFound, "The view was not found.");
    }

    private ObjectResult? Validate(string page, IReadOnlyList<ChartPresetDto> charts)
    {
        var errors = new Dictionary<string, List<string>>();

        void AddError(int index, string message)
        {
            var key = $"charts[{index}]";
            if (!errors.TryGetValue(key, out var messages))
            {
                messages = [];
                errors[key] = messages;
            }

            messages.Add(message);
        }

        var seenIds = new HashSet<string>();

        for (var i = 0; i < charts.Count; i++)
        {
            var chart = charts[i];

            if (string.IsNullOrWhiteSpace(chart.Id))
            {
                AddError(i, "Id is required.");
            }
            else if (!seenIds.Add(chart.Id))
            {
                AddError(i, $"Duplicate chart id '{chart.Id}'.");
            }

            if (chart.Type is null || !ChartTypes.All.Contains(chart.Type))
            {
                AddError(i, $"Type must be one of: {string.Join(", ", ChartTypes.All)}.");
                continue;
            }

            if (ChartTypes.Series.Contains(chart.Type))
            {
                if (chart.XScale is null || !XScales.All.Contains(chart.XScale))
                {
                    AddError(i, $"XScale must be one of: {string.Join(", ", XScales.All)}.");
                }
            }
            else if (chart.XScale is not null)
            {
                AddError(i, "XScale must be null for a donut chart.");
            }

            if (chart.Type == ChartTypes.Line)
            {
                if (chart.Split is not null && !ChartSplits.All.Contains(chart.Split))
                {
                    AddError(i, $"Split must be one of: {string.Join(", ", ChartSplits.All)}.");
                }
            }
            else if (chart.Split is not null)
            {
                AddError(i, "Split must be null unless the chart is a line chart.");
            }

            if (chart.Type == ChartTypes.Line)
            {
                if (chart.Curve is null || !ChartCurves.All.Contains(chart.Curve))
                {
                    AddError(i, $"Curve must be one of: {string.Join(", ", ChartCurves.All)}.");
                }
            }
            else if (chart.Curve is not null)
            {
                AddError(i, "Curve must be null unless the chart is a line chart.");
            }

            if (ChartTypes.Series.Contains(chart.Type))
            {
                if (chart.ShowValues is null)
                {
                    AddError(i, "ShowValues is required for a series chart.");
                }
            }
            else if (chart.ShowValues is not null)
            {
                AddError(i, "ShowValues must be null unless the chart is a series chart.");
            }

            if (chart.Size is null || !ChartSizes.All.Contains(chart.Size))
            {
                AddError(i, $"Size must be one of: {string.Join(", ", ChartSizes.All)}.");
            }

            if (!PresetCatalog.IsValidMetricForType(page, chart.Type, chart.Metric))
            {
                AddError(i, $"Metric '{chart.Metric}' is not available for type '{chart.Type}' on this page.");
            }
        }

        if (errors.Count == 0)
        {
            return null;
        }

        var problem = new ValidationProblemDetails(errors.ToDictionary(e => e.Key, e => e.Value.ToArray()))
        {
            Status = StatusCodes.Status400BadRequest,
            Title = "Validation failed.",
            Detail = "One or more charts are invalid.",
        };
        return new ObjectResult(problem) { StatusCode = StatusCodes.Status400BadRequest };
    }

    private static PageViewDto ToViewDto(PageView view)
    {
        var charts = (JsonSerializer.Deserialize<IReadOnlyList<ChartPresetDto>>(view.ChartsJson, JsonOptions) ?? [])
            .Select(NormalizeChart)
            .ToList();
        using var document = JsonDocument.Parse(view.FiltersJson);
        return new PageViewDto(view.Id, view.Name, charts, document.RootElement.Clone());
    }

    private static string SerializeFilters(JsonElement filters)
    {
        return filters.ValueKind is JsonValueKind.Undefined or JsonValueKind.Null
            ? "{}"
            : filters.GetRawText();
    }

    private static ChartPresetDto NormalizeChart(ChartPresetDto chart)
    {
        var size = chart.Size;
        if (size is null || !ChartSizes.All.Contains(size))
        {
            size = chart.Expanded == false
                ? ChartSizes.Small
                : chart.Type == ChartTypes.Donut
                    ? ChartSizes.Large
                    : ChartSizes.Medium;
        }

        string? curve = null;
        bool? showValues = null;
        if (chart.Type == ChartTypes.Line)
        {
            curve = chart.Curve is not null && ChartCurves.All.Contains(chart.Curve)
                ? chart.Curve
                : ChartCurves.Monotone;
        }

        if (ChartTypes.Series.Contains(chart.Type))
        {
            showValues = chart.ShowValues == true;
        }

        return chart with { Size = size, Curve = curve, ShowValues = showValues, Expanded = null };
    }
}
