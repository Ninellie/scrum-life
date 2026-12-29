namespace ScrumLife.Api.Sprints;

public record SprintDto(Guid Id, Guid UserId, DateOnly StartDate, DateOnly EndDate, decimal PlannedBudget);
