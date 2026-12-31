using FluentValidation;
using ScrumLife.Api.Common;

namespace ScrumLife.Api.Tasks;

public record ProjectRequest(string Name, string Color, string? Description, Guid? CategoryId);

public class ProjectRequestValidator : AbstractValidator<ProjectRequest>
{
    public ProjectRequestValidator()
    {
        RuleFor(r => r.Name).ValidProjectName();
        RuleFor(r => r.Color).Must(CategoryColors.IsValid).WithMessage("Color must be in the #rrggbb format.");
        RuleFor(r => r.Description).ValidDescription();
    }
}

public record MilestoneRequest(Guid ProjectId, string? Name, string? Description);

public class MilestoneRequestValidator : AbstractValidator<MilestoneRequest>
{
    public MilestoneRequestValidator()
    {
        RuleFor(r => r.ProjectId).NotEqual(Guid.Empty).WithMessage("Project is required.");
        RuleFor(r => r.Name).ValidOptionalName();
        RuleFor(r => r.Description).ValidDescription();
    }
}

public record TaskRequest(
    Guid ProjectId,
    Guid? MilestoneId,
    string? Name,
    string? Description,
    Guid? CategoryId,
    int? StoryMinutes,
    DateOnly? DeadlineDate,
    DateTimeOffset? CompletedAt);

public class TaskRequestValidator : AbstractValidator<TaskRequest>
{
    public TaskRequestValidator()
    {
        RuleFor(r => r.ProjectId).NotEqual(Guid.Empty).WithMessage("Project is required.");
        RuleFor(r => r.Name).ValidOptionalTaskName();
        RuleFor(r => r.Description).ValidTaskDescription();
        RuleFor(r => r.StoryMinutes)
            .Must(minutes => minutes is null || TaskRules.IsValidStoryMinutes(minutes.Value))
            .WithMessage(
                $"Story minutes must be between {TaskRules.MinStoryMinutes} and {TaskRules.MaxStoryMinutes}.");
    }
}
