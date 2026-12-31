namespace ScrumLife.Api.Sprints;

public record GoalDto(Guid Id, Guid SprintId, string Name, int Points, DateTimeOffset CreatedAt);

public record GoalTemplateDto(Guid Id, string Name, int Points);
