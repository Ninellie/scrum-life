using FluentValidation;

namespace ScrumLife.Api.Sprints;

public record UpdateSprintRequest(DateOnly StartDate, DateOnly EndDate, decimal? PlannedBudget = null);

public class UpdateSprintRequestValidator : AbstractValidator<UpdateSprintRequest>
{
    public UpdateSprintRequestValidator()
    {
        RuleFor(r => r.StartDate)
            .NotEqual(default(DateOnly)).WithMessage("Start date is required.")
            .Must(date => date.DayOfWeek == DayOfWeek.Monday).WithMessage("Start date must be a Monday.");
        RuleFor(r => r.EndDate)
            .NotEqual(default(DateOnly)).WithMessage("End date is required.")
            .Must(date => date.DayOfWeek == DayOfWeek.Sunday).WithMessage("End date must be a Sunday.")
            .GreaterThanOrEqualTo(r => r.StartDate).WithMessage("End date must not be earlier than the start date.");
        RuleFor(r => r.PlannedBudget)
            .Must(budget => budget is null || GoalRules.IsValidPlannedBudget(budget.Value))
            .WithMessage("Planned budget must be greater than or equal to 0, have at most 16 digits before the decimal point and 2 after.");
    }
}
