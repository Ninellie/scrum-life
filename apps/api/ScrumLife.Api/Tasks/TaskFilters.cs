namespace ScrumLife.Api.Tasks;

public static class TaskFilters
{
    public const string NotStarted = "notStarted";
    public const string Started = "started";
    public const string Done = "done";

    public static bool IsValidStatus(string status)
    {
        return status is NotStarted or Started or Done;
    }

    public static IQueryable<ProjectTask> ApplyFilters(this IQueryable<ProjectTask> tasks, TaskFilterQuery filter)
    {
        if (filter.ProjectIds is { Count: > 0 } projectIds)
        {
            tasks = tasks.Where(t => projectIds.Contains(t.ProjectId));
        }

        if (filter.MilestoneIds is { Count: > 0 } milestoneIds)
        {
            tasks = tasks.Where(t => t.MilestoneId != null && milestoneIds.Contains(t.MilestoneId!.Value));
        }

        tasks = tasks
            .ApplyCategoryFilter(filter.CategoryIds, filter.Uncategorized)
            .ApplyStatusFilter(filter.Statuses);

        if (filter.From is { } fromDate)
        {
            tasks = tasks.Where(t => t.DeadlineDate != null && t.DeadlineDate >= fromDate);
        }

        if (filter.To is { } toDate)
        {
            tasks = tasks.Where(t => t.DeadlineDate != null && t.DeadlineDate <= toDate);
        }

        if (filter.Backlog is true)
        {
            tasks = tasks.Where(t => t.DeadlineDate == null);
        }
        else if (filter.Backlog is false)
        {
            tasks = tasks.Where(t => t.DeadlineDate != null);
        }

        if (filter.Completed is true)
        {
            tasks = tasks.Where(t => t.CompletedAt != null);
        }
        else if (filter.Completed is false)
        {
            tasks = tasks.Where(t => t.CompletedAt == null);
        }

        return tasks;
    }

    private static IQueryable<ProjectTask> ApplyStatusFilter(
        this IQueryable<ProjectTask> tasks,
        IReadOnlyCollection<string>? statuses)
    {
        if (statuses is not { Count: > 0 })
        {
            return tasks;
        }

        var notStarted = statuses.Contains(NotStarted);
        var started = statuses.Contains(Started);
        var done = statuses.Contains(Done);

        return tasks.Where(t =>
            (done && t.CompletedAt != null)
            || (started && t.CompletedAt == null && t.Stats.Any())
            || (notStarted && t.CompletedAt == null && !t.Stats.Any()));
    }

    private static IQueryable<ProjectTask> ApplyCategoryFilter(
        this IQueryable<ProjectTask> tasks,
        IReadOnlyCollection<Guid>? categoryIds,
        bool uncategorized)
    {
        if (uncategorized && categoryIds is { Count: > 0 })
        {
            var ids = categoryIds.ToList();
            return tasks.Where(t => t.CategoryId == null || ids.Contains(t.CategoryId!.Value));
        }

        if (uncategorized)
        {
            return tasks.Where(t => t.CategoryId == null);
        }

        if (categoryIds is { Count: > 0 })
        {
            var ids = categoryIds.ToList();
            return tasks.Where(t => t.CategoryId != null && ids.Contains(t.CategoryId!.Value));
        }

        return tasks;
    }
}
