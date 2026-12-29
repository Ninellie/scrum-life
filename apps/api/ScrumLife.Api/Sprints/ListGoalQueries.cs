using FluentValidation;
using Microsoft.AspNetCore.Mvc;
using ScrumLife.Api.Common;

namespace ScrumLife.Api.Sprints;

public class ListGoalsQuery
{
    /// <summary>Opaque cursor from the previous page's nextCursor.</summary>
    [FromQuery(Name = "cursor")]
    public string? Cursor { get; set; }

    /// <summary>Page size. Default 20, maximum 100.</summary>
    [FromQuery(Name = "limit")]
    public int Limit { get; set; } = PageRules.DefaultLimit;

    /// <summary>Sort by name: name (default) or -name.</summary>
    [FromQuery(Name = "sort")]
    public string Sort { get; set; } = "name";

    /// <summary>Only goals of this sprint.</summary>
    [FromQuery(Name = "filter[sprintId]")]
    public Guid? SprintId { get; set; }
}

public class ListGoalsQueryValidator : AbstractValidator<ListGoalsQuery>
{
    public ListGoalsQueryValidator()
    {
        RuleFor(q => q.Limit).ValidLimit();
        RuleFor(q => q.Sort).Must(sort => sort is "name" or "-name")
            .WithMessage("Sort must be one of: name, -name.");
        RuleFor(q => q.Cursor).ValidCursor(cursor => Guid.TryParse(cursor.Key, out _));
    }
}

public class ListGoalTemplatesQuery
{
    /// <summary>Opaque cursor from the previous page's nextCursor.</summary>
    [FromQuery(Name = "cursor")]
    public string? Cursor { get; set; }

    /// <summary>Page size. Default 20, maximum 100.</summary>
    [FromQuery(Name = "limit")]
    public int Limit { get; set; } = PageRules.DefaultLimit;

    /// <summary>Sort by name: name (default) or -name.</summary>
    [FromQuery(Name = "sort")]
    public string Sort { get; set; } = "name";
}

public class ListGoalTemplatesQueryValidator : AbstractValidator<ListGoalTemplatesQuery>
{
    public ListGoalTemplatesQueryValidator()
    {
        RuleFor(q => q.Limit).ValidLimit();
        RuleFor(q => q.Sort).Must(sort => sort is "name" or "-name")
            .WithMessage("Sort must be one of: name, -name.");
        RuleFor(q => q.Cursor).ValidCursor(cursor => Guid.TryParse(cursor.Key, out _));
    }
}
