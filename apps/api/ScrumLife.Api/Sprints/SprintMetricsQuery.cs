using FluentValidation;
using Microsoft.AspNetCore.Mvc;

namespace ScrumLife.Api.Sprints;

public class SprintMetricsQuery
{
    /// <summary>IANA time zone of the client. Decides on which day a task was completed. Default UTC.</summary>
    [FromQuery(Name = "timeZone")]
    public string TimeZone { get; set; } = "UTC";
}

public class SprintMetricsQueryValidator : AbstractValidator<SprintMetricsQuery>
{
    public SprintMetricsQueryValidator()
    {
        RuleFor(q => q.TimeZone)
            .Must(timeZone => TimeZoneInfo.TryFindSystemTimeZoneById(timeZone, out _))
            .WithMessage("Time zone must be a valid IANA time zone.");
    }
}
