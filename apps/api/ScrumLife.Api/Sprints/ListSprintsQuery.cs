using FluentValidation;
using Microsoft.AspNetCore.Mvc;
using ScrumLife.Api.Common;

namespace ScrumLife.Api.Sprints;

public class ListSprintsQuery
{
    public const int DefaultLimit = 20;
    public const int MaxLimit = 100;

    /// <summary>Opaque cursor from the previous page's nextCursor.</summary>
    [FromQuery(Name = "cursor")]
    public string? Cursor { get; set; }

    /// <summary>Page size. Default 20, maximum 100.</summary>
    [FromQuery(Name = "limit")]
    public int Limit { get; set; } = DefaultLimit;

    /// <summary>Sort by start date: startDate or -startDate (default, newest first).</summary>
    [FromQuery(Name = "sort")]
    public string Sort { get; set; } = "-startDate";
}

public class ListSprintsQueryValidator : AbstractValidator<ListSprintsQuery>
{
    public ListSprintsQueryValidator()
    {
        RuleFor(q => q.Limit)
            .InclusiveBetween(1, ListSprintsQuery.MaxLimit)
            .WithMessage($"Limit must be between 1 and {ListSprintsQuery.MaxLimit}.");
        RuleFor(q => q.Sort)
            .Must(sort => sort is "startDate" or "-startDate")
            .WithMessage("Sort must be one of: startDate, -startDate.");
        RuleFor(q => q.Cursor)
            .Must(cursor => string.IsNullOrEmpty(cursor) || IsValidCursor(cursor))
            .WithMessage("The cursor is invalid.");
    }

    private static bool IsValidCursor(string cursor)
    {
        var decoded = CursorCodec.Decode(cursor);
        return decoded is not null && DateOnly.TryParseExact(decoded.Key, "yyyy-MM-dd", out _);
    }
}
