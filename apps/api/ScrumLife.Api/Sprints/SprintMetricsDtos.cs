namespace ScrumLife.Api.Sprints;

/// <summary>
/// Values of one sprint day (Day starts at 0). RemainingTasks is the number of unfinished tasks at the end of the
/// day, RemainingBudget is the planned budget minus all expenses up to the day. Null means there is no data.
/// </summary>
public record SprintDayMetricsDto(
    int Day,
    decimal? RemainingTasks,
    decimal? Expense,
    decimal? RemainingBudget,
    decimal? Points);

public record SprintMetricsDto(
    decimal? TotalTasks,
    decimal? DoneTasks,
    decimal? PlannedBudget,
    decimal? Expense,
    decimal? Points,
    IReadOnlyList<SprintDayMetricsDto> Days);

public record SprintComparisonDto(
    SprintMetricsDto Current,
    SprintMetricsDto? Previous,
    SprintMetricsDto? Average,
    int AverageSprintCount);
