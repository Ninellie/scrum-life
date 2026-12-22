using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ScrumLife.Api.Common;
using ScrumLife.Api.Data;

namespace ScrumLife.Api.Presets;

public record ChartPresetDto(string Id, string Type, string Metric, string? XScale, bool Expanded, string? Split);

public record PagePresetDto(IReadOnlyList<ChartPresetDto> Charts, JsonElement Filters);

public record UpdatePagePresetRequest(IReadOnlyList<ChartPresetDto> Charts, JsonElement Filters);

[Route("api/users/me/presets/{page}")]
[Produces("application/json")]
[ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
public class PresetsController : ApiControllerBase
{
    private static readonly JsonElement EmptyFilters = JsonDocument.Parse("{}").RootElement;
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

    /// <summary>Returns the current user's chart preset for the page. An empty preset (no charts,
    /// no filters) is returned if nothing was saved yet.</summary>
    [HttpGet]
    [ProducesResponseType<PagePresetDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Get(string page, CancellationToken cancellationToken)
    {
        if (!PresetCatalog.IsValidPage(page))
        {
            return ProblemResult(StatusCodes.Status404NotFound, "Unknown preset page.");
        }

        var userId = _currentUser.UserId!.Value;
        var preset = await _db.PagePresets.AsNoTracking()
            .FirstOrDefaultAsync(p => p.UserId == userId && p.Page == page, cancellationToken);

        if (preset is null)
        {
            return Ok(new PagePresetDto([], EmptyFilters));
        }

        return Ok(ToDto(preset));
    }

    /// <summary>Replaces the current user's chart preset for the page: the full list of charts
    /// (order, scale, collapsed state) and the filters snapshot.</summary>
    [HttpPut]
    [ProducesResponseType<PagePresetDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Update(
        string page,
        UpdatePagePresetRequest request,
        CancellationToken cancellationToken)
    {
        if (!PresetCatalog.IsValidPage(page))
        {
            return ProblemResult(StatusCodes.Status404NotFound, "Unknown preset page.");
        }

        var charts = request.Charts ?? [];
        var validationProblem = Validate(page, charts);
        if (validationProblem is not null)
        {
            return validationProblem;
        }

        var userId = _currentUser.UserId!.Value;
        var preset = await _db.PagePresets.FirstOrDefaultAsync(
            p => p.UserId == userId && p.Page == page, cancellationToken);

        if (preset is null)
        {
            preset = new PagePreset { UserId = userId, Page = page };
            _db.PagePresets.Add(preset);
        }

        preset.ChartsJson = JsonSerializer.Serialize(charts, JsonOptions);
        preset.FiltersJson = request.Filters.ValueKind is JsonValueKind.Undefined or JsonValueKind.Null
            ? "{}"
            : request.Filters.GetRawText();

        await _db.SaveChangesAsync(cancellationToken);
        return Ok(ToDto(preset));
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
        var seenPairs = new HashSet<(string Type, string Metric)>();
        var catalogSize = PresetCatalog.CatalogSize(page);

        if (charts.Count > catalogSize)
        {
            var overflow = new ValidationProblemDetails(new Dictionary<string, string[]>
            {
                ["charts"] = [$"A page can hold at most {catalogSize} charts."],
            })
            {
                Status = StatusCodes.Status400BadRequest,
                Title = "Validation failed.",
                Detail = "One or more charts are invalid.",
            };
            return new ObjectResult(overflow) { StatusCode = StatusCodes.Status400BadRequest };
        }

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

            if (!PresetCatalog.IsValidMetricForType(page, chart.Type, chart.Metric))
            {
                AddError(i, $"Metric '{chart.Metric}' is not available for type '{chart.Type}' on this page.");
                continue;
            }

            if (!seenPairs.Add((chart.Type, chart.Metric)))
            {
                AddError(i, $"Duplicate chart of type '{chart.Type}' and metric '{chart.Metric}'.");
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

    private static PagePresetDto ToDto(PagePreset preset)
    {
        var charts = JsonSerializer.Deserialize<IReadOnlyList<ChartPresetDto>>(preset.ChartsJson, JsonOptions) ?? [];
        var filters = JsonDocument.Parse(preset.FiltersJson).RootElement;
        return new PagePresetDto(charts, filters);
    }
}
