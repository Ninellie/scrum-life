namespace ScrumLife.Api.Sprints;

public record GoalDto(Guid Id, Guid SprintId, string Name, int Points);

public record GoalTemplateDto(Guid Id, string Name, int Points);
