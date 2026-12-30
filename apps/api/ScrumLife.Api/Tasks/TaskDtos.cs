namespace ScrumLife.Api.Tasks;

public record ProjectDto(Guid Id, string Name, string Color, string? Description, Guid? CategoryId, int UsageCount);

public record MilestoneDto(Guid Id, Guid ProjectId, string? Name, string? Description, int Order, int UsageCount);

public record TaskDto(
    Guid Id,
    Guid ProjectId,
    Guid? MilestoneId,
    string? Name,
    string? Description,
    Guid? CategoryId,
    int? StoryMinutes,
    DateOnly? DeadlineDate,
    DateTimeOffset? CompletedAt);
