namespace ScrumLife.Api.Stats;

public static class StatFilters
{
    /// <summary>
    /// Restricts to stats that overlap the period [from 00:00, to + 1 day 00:00). A stat that starts before
    /// 'from' but ends after it is included; a stat ending exactly at midnight after 'to' is excluded.
    /// </summary>
    public static IQueryable<Stat> ApplyPeriod(this IQueryable<Stat> stats, DateOnly? from, DateOnly? to)
    {
        if (from is { } fromDate)
        {
            var fromStart = fromDate.ToDateTime(TimeOnly.MinValue);
            stats = stats.Where(s => s.StartAt.AddMinutes(s.DurationMinutes) > fromStart);
        }

        if (to is { } toDate)
        {
            var toExclusive = toDate.AddDays(1).ToDateTime(TimeOnly.MinValue);
            stats = stats.Where(s => s.StartAt < toExclusive);
        }

        return stats;
    }

    public static IQueryable<Stat> ApplyCategoryFilter(
        this IQueryable<Stat> stats,
        IReadOnlyCollection<Guid>? categoryIds,
        bool uncategorized)
    {
        if (uncategorized && categoryIds is { Count: > 0 })
        {
            var ids = categoryIds.ToList();
            return stats.Where(s => s.CategoryId == null || ids.Contains(s.CategoryId!.Value));
        }

        if (uncategorized)
        {
            return stats.Where(s => s.CategoryId == null);
        }

        if (categoryIds is { Count: > 0 })
        {
            var ids = categoryIds.ToList();
            return stats.Where(s => s.CategoryId != null && ids.Contains(s.CategoryId!.Value));
        }

        return stats;
    }
}
