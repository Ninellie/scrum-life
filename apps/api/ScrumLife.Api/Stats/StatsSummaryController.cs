using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ScrumLife.Api.Common;
using ScrumLife.Api.Data;

namespace ScrumLife.Api.Stats;

[Route("api/stats/summary")]
[Produces("application/json")]
[ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
public class StatsSummaryController : ApiControllerBase
{
    private readonly AppDbContext _db;
    private readonly ICurrentUser _currentUser;

    public StatsSummaryController(AppDbContext db, ICurrentUser currentUser)
    {
        _db = db;
        _currentUser = currentUser;
    }

    /// <summary>
    /// Returns per-day useful/real points, per-category minutes/points, and per-day per-category
    /// values for the current user's stats that overlap the filtered period. A stat crossing midnight
    /// or a period boundary contributes only the part of its duration that falls on each day / within
    /// the period.
    /// </summary>
    [HttpGet]
    [ProducesResponseType<StatsSummaryDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Get([FromQuery] StatsSummaryQuery query, CancellationToken cancellationToken)
    {
        var userId = _currentUser.UserId!.Value;
        var rows = await _db.Stats.AsNoTracking()
            .Where(s => s.UserId == userId)
            .ApplyPeriod(query.From, query.To)
            .ApplyCategoryFilter(query.CategoryIds, query.Uncategorized)
            .Select(s => new
            {
                s.StartAt,
                s.DurationMinutes,
                s.CategoryId,
                Multiplier = s.Category != null ? s.Category.Multiplier : 0m,
            })
            .ToListAsync(cancellationToken);

        var days = new Dictionary<DateOnly, (decimal Useful, decimal Real, int Minutes)>();
        var categories = new Dictionary<Guid, (int Minutes, decimal Points)>();
        var categoryDays = new Dictionary<(DateOnly Date, Guid? CategoryId), (decimal Useful, decimal Real, int Minutes)>();
        var uncategorized = (Minutes: 0, Points: 0m);
        var totalMinutes = 0;

        foreach (var row in rows)
        {
            var segments = StatDaySplitter.SplitWithinRange(row.StartAt, row.DurationMinutes, query.From, query.To).ToList();
            foreach (var segment in segments)
            {
                var points = StatRules.PointsFor(segment.Minutes, row.Multiplier);
                var usefulPoints = row.Multiplier > 0 ? points : 0;
                var (useful, real, dayMinutes) = days.GetValueOrDefault(segment.Date);
                days[segment.Date] = (
                    useful + usefulPoints,
                    real + points,
                    dayMinutes + segment.Minutes);

                var categoryKey = (segment.Date, row.CategoryId);
                var (catUseful, catReal, catMinutes) = categoryDays.GetValueOrDefault(categoryKey);
                categoryDays[categoryKey] = (
                    catUseful + usefulPoints,
                    catReal + points,
                    catMinutes + segment.Minutes);

                if (row.CategoryId is { } categoryId)
                {
                    var (minutes, catPoints) = categories.GetValueOrDefault(categoryId);
                    categories[categoryId] = (minutes + segment.Minutes, catPoints + points);
                }
                else
                {
                    uncategorized = (uncategorized.Minutes + segment.Minutes, uncategorized.Points + points);
                }

                totalMinutes += segment.Minutes;
            }
        }

        var dayDtos = days
            .Select(entry => new StatDaySummaryDto(
                entry.Key, entry.Value.Useful, entry.Value.Real, entry.Value.Minutes))
            .OrderBy(day => day.Date)
            .ToList();
        var categoryDtos = categories
            .Select(entry => new StatCategorySummaryDto(entry.Key, entry.Value.Minutes, entry.Value.Points))
            .ToList();
        if (uncategorized.Minutes > 0)
        {
            categoryDtos.Add(new StatCategorySummaryDto(null, uncategorized.Minutes, uncategorized.Points));
        }

        var categoryDayDtos = categoryDays
            .Select(entry => new StatCategoryDaySummaryDto(
                entry.Key.Date,
                entry.Key.CategoryId,
                entry.Value.Useful,
                entry.Value.Real,
                entry.Value.Minutes))
            .OrderBy(day => day.Date)
            .ThenBy(day => day.CategoryId)
            .ToList();

        return Ok(new StatsSummaryDto(dayDtos, categoryDtos, categoryDayDtos, totalMinutes));
    }
}
