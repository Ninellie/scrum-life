using FluentValidation;

namespace ScrumLife.Api.Sprints;

public record UpdateSprintRequest(DateOnly StartDate, DateOnly EndDate);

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
    }
}
