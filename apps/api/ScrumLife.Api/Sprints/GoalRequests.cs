using FluentValidation;

namespace ScrumLife.Api.Sprints;

public record CreateGoalRequest(Guid SprintId, string Name, int Points);

public class CreateGoalRequestValidator : AbstractValidator<CreateGoalRequest>
{
    public CreateGoalRequestValidator()
    {
        RuleFor(r => r.SprintId).NotEqual(Guid.Empty).WithMessage("Sprint is required.");
        RuleFor(r => r.Name).ValidName();
        RuleFor(r => r.Points).GreaterThanOrEqualTo(0).WithMessage("Points must be greater than or equal to 0.");
    }
}

public record UpdateGoalRequest(string Name, int Points);

public class UpdateGoalRequestValidator : AbstractValidator<UpdateGoalRequest>
{
    public UpdateGoalRequestValidator()
    {
        RuleFor(r => r.Name).ValidName();
        RuleFor(r => r.Points).GreaterThanOrEqualTo(0).WithMessage("Points must be greater than or equal to 0.");
    }
}

public record GoalTemplateRequest(string Name, int Points);

public class GoalTemplateRequestValidator : AbstractValidator<GoalTemplateRequest>
{
    public GoalTemplateRequestValidator()
    {
        RuleFor(r => r.Name).ValidName();
        RuleFor(r => r.Points).GreaterThanOrEqualTo(0).WithMessage("Points must be greater than or equal to 0.");
    }
}
