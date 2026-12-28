namespace ScrumLife.Api.Tasks;

public static class TaskFilters
{
    public static IQueryable<ProjectTask> ApplyFilters(
        this IQueryable<ProjectTask> tasks,
        Guid? projectId,
        Guid? milestoneId,
        IReadOnlyCollection<Guid>? categoryIds,
        bool uncategorized,
        DateOnly? from,
        DateOnly? to,
        bool? backlog,
        bool? completed)
    {
        if (projectId is { } project)
        {
            tasks = tasks.Where(t => t.ProjectId == project);
        }

        if (milestoneId is { } milestone)
        {
            tasks = tasks.Where(t => t.MilestoneId == milestone);
        }

        tasks = tasks.ApplyCategoryFilter(categoryIds, uncategorized);

        if (from is { } fromDate)
        {
            tasks = tasks.Where(t => t.DeadlineDate != null && t.DeadlineDate >= fromDate);
        }

        if (to is { } toDate)
        {
            tasks = tasks.Where(t => t.DeadlineDate != null && t.DeadlineDate <= toDate);
        }

        if (backlog is true)
        {
            tasks = tasks.Where(t => t.DeadlineDate == null);
        }
        else if (backlog is false)
        {
            tasks = tasks.Where(t => t.DeadlineDate != null);
        }

        if (completed is true)
        {
            tasks = tasks.Where(t => t.CompletedAt != null);
        }
        else if (completed is false)
        {
            tasks = tasks.Where(t => t.CompletedAt == null);
        }

        return tasks;
    }

    public static IQueryable<ProjectTask> ApplyCategoryFilter(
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
