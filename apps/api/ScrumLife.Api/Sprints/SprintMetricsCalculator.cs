using Microsoft.EntityFrameworkCore;
using ScrumLife.Api.Budget;
using ScrumLife.Api.Data;
using ScrumLife.Api.Stats;

namespace ScrumLife.Api.Sprints;

public class SprintMetricsCalculator
{
    private readonly AppDbContext _db;

    public SprintMetricsCalculator(AppDbContext db)
    {
        _db = db;
    }

    /// <summary>
    /// Compares the sprint with the previous one and with the average of all earlier sprints. A sprint without
    /// tasks, expenses, a plan or events is left out of the average of that particular value.
    /// </summary>
    public async Task<SprintComparisonDto> CompareAsync(
        Sprint sprint,
        TimeZoneInfo timeZone,
        CancellationToken cancellationToken)
    {
        var sprints = await _db.Sprints.AsNoTracking()
            .Where(s => s.UserId == sprint.UserId && s.StartDate <= sprint.StartDate)
            .OrderBy(s => s.StartDate)
            .ToListAsync(cancellationToken);
        var source = await LoadAsync(sprint.UserId, sprints[0].StartDate, sprint.EndDate, timeZone, cancellationToken);

        var metrics = sprints.Select(s => Calculate(s, source)).ToList();
        var earlier = metrics.Take(metrics.Count - 1).ToList();

        return new SprintComparisonDto(
            metrics[^1],
            earlier.LastOrDefault(),
            earlier.Count > 0 ? Average(earlier) : null,
            earlier.Count);
    }

    private async Task<Source> LoadAsync(
        Guid userId,
        DateOnly from,
        DateOnly to,
        TimeZoneInfo timeZone,
        CancellationToken cancellationToken)
    {
        var tasks = await _db.Tasks.AsNoTracking()
            .Where(t => t.UserId == userId && t.DeadlineDate != null && t.DeadlineDate >= from && t.DeadlineDate <= to)
            .Select(t => new { t.DeadlineDate, t.CompletedAt })
            .ToListAsync(cancellationToken);

        var expenses = await _db.Transactions.AsNoTracking()
            .Where(t => t.UserId == userId
                && t.Date >= from
                && t.Date <= to
                && t.Category.Type == CategoryType.Expense)
            .GroupBy(t => t.Date)
            .Select(g => new { Date = g.Key, Total = g.Sum(t => t.Amount) })
            .ToDictionaryAsync(row => row.Date, row => row.Total, cancellationToken);

        var stats = await _db.Stats.AsNoTracking()
            .Where(s => s.UserId == userId)
            .ApplyPeriod(from, to)
            .Select(s => new
            {
                s.StartAt,
                s.DurationMinutes,
                Multiplier = s.Category != null ? s.Category.Multiplier : 0m,
            })
            .ToListAsync(cancellationToken);

        var points = new Dictionary<DateOnly, decimal>();
        foreach (var stat in stats)
        {
            foreach (var segment in StatDaySplitter.SplitWithinRange(stat.StartAt, stat.DurationMinutes, from, to))
            {
                points[segment.Date] = points.GetValueOrDefault(segment.Date)
                    + StatRules.PointsFor(segment.Minutes, stat.Multiplier);
            }
        }

        return new Source(
            tasks
                .Select(t => new TaskDates(
                    t.DeadlineDate!.Value,
                    t.CompletedAt is { } completedAt ? ToLocalDate(completedAt, timeZone) : null))
                .ToList(),
            expenses,
            points);
    }

    private static DateOnly? ToLocalDate(DateTimeOffset instant, TimeZoneInfo timeZone)
    {
        return DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(instant, timeZone).DateTime);
    }

    private static SprintMetricsDto Calculate(Sprint sprint, Source source)
    {
        var tasks = source.Tasks
            .Where(t => t.DeadlineDate >= sprint.StartDate && t.DeadlineDate <= sprint.EndDate)
            .ToList();
        var hasPlan = sprint.PlannedBudget > 0;
        var length = sprint.EndDate.DayNumber - sprint.StartDate.DayNumber + 1;
        var days = new List<SprintDayMetricsDto>(length);
        var spent = 0m;
        var points = 0m;

        for (var day = 0; day < length; day++)
        {
            var date = sprint.StartDate.AddDays(day);
            var expense = source.Expenses.GetValueOrDefault(date);
            var dayPoints = source.Points.GetValueOrDefault(date);
            var remaining = tasks.Count(t => t.CompletedDate is null || t.CompletedDate > date);
            spent += expense;
            points += dayPoints;
            days.Add(new SprintDayMetricsDto(
                day,
                remaining,
                expense,
                hasPlan ? sprint.PlannedBudget - spent : null,
                dayPoints));
        }

        return new SprintMetricsDto(
            tasks.Count,
            tasks.Count - days[^1].RemainingTasks,
            sprint.PlannedBudget,
            spent,
            points,
            days);
    }

    private static SprintMetricsDto Average(List<SprintMetricsDto> sprints)
    {
        var withTasks = sprints.Where(s => s.TotalTasks > 0).ToList();
        var withExpenses = sprints.Where(s => s.Days.Any(d => d.Expense != 0)).ToList();
        var withPlan = sprints.Where(s => s.PlannedBudget > 0).ToList();
        var withPoints = sprints.Where(s => s.Days.Any(d => d.Points != 0)).ToList();
        var length = sprints.Max(s => s.Days.Count);

        var days = Enumerable.Range(0, length)
            .Select(day => new SprintDayMetricsDto(
                day,
                AverageOf(withTasks, day, d => d.RemainingTasks),
                AverageOf(withExpenses, day, d => d.Expense),
                AverageOf(withPlan, day, d => d.RemainingBudget),
                AverageOf(withPoints, day, d => d.Points)))
            .ToList();

        return new SprintMetricsDto(
            Round(withTasks.Average(s => s.TotalTasks)),
            Round(withTasks.Average(s => s.DoneTasks)),
            Round(withPlan.Average(s => s.PlannedBudget)),
            Round(withExpenses.Average(s => s.Expense)),
            Round(withPoints.Average(s => s.Points)),
            days);
    }

    private static decimal? AverageOf(
        List<SprintMetricsDto> sprints,
        int day,
        Func<SprintDayMetricsDto, decimal?> valueOf)
    {
        return Round(sprints.Where(s => s.Days.Count > day).Average(s => valueOf(s.Days[day])));
    }

    private static decimal? Round(decimal? value)
    {
        return value is { } number ? decimal.Round(number, 2) : null;
    }

    private record TaskDates(DateOnly DeadlineDate, DateOnly? CompletedDate);

    private record Source(
        IReadOnlyList<TaskDates> Tasks,
        IReadOnlyDictionary<DateOnly, decimal> Expenses,
        IReadOnlyDictionary<DateOnly, decimal> Points);
}
