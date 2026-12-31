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
    DateTimeOffset? CompletedAt,
    int EventCount,
    int EventMinutes);

public record TaskImportErrorDto(int Row, string Field, string Message);

public record TaskImportReportDto(
    bool Committed,
    int Imported,
    int ProjectsCreated,
    int MilestonesCreated,
    int CategoriesCreated,
    IReadOnlyList<TaskImportErrorDto> Errors);
