using FluentValidation;
using Microsoft.AspNetCore.Mvc;

namespace ScrumLife.Api.Sprints;

public class RelativeSprintQuery
{
    /// <summary>Relative sprint: -1 previous, 0 current, 1 next.</summary>
    [FromQuery(Name = "offset")]
    public int Offset { get; set; }

    /// <summary>Local date (yyyy-MM-dd) used as "today".</summary>
    [FromQuery(Name = "date")]
    public DateOnly Date { get; set; }
}

public class RelativeSprintQueryValidator : AbstractValidator<RelativeSprintQuery>
{
    public RelativeSprintQueryValidator()
    {
        RuleFor(q => q.Offset)
            .Must(offset => offset is -1 or 0 or 1)
            .WithMessage("Offset must be one of: -1, 0, 1.");
        RuleFor(q => q.Date)
            .NotEqual(default(DateOnly))
            .WithMessage("Date is required.");
    }
}
