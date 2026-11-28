using FluentValidation;
using Microsoft.AspNetCore.Mvc;
using ScrumLife.Api.Common;

namespace ScrumLife.Api.Budget;

public class ListCategoriesQuery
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

    /// <summary>Filter by type: income or expense.</summary>
    [FromQuery(Name = "filter[type]")]
    public string? Type { get; set; }
}

public class ListCategoriesQueryValidator : AbstractValidator<ListCategoriesQuery>
{
    public ListCategoriesQueryValidator()
    {
        RuleFor(q => q.Limit).ValidLimit();
        RuleFor(q => q.Sort).Must(sort => sort is "name" or "-name")
            .WithMessage("Sort must be one of: name, -name.");
        RuleFor(q => q.Cursor).ValidCursor(_ => true);
        RuleFor(q => q.Type)
            .Must(type => type is null or "income" or "expense")
            .WithMessage("Type must be one of: income, expense.");
    }
}

public class ListPlacesQuery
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

public class ListPlacesQueryValidator : AbstractValidator<ListPlacesQuery>
{
    public ListPlacesQueryValidator()
    {
        RuleFor(q => q.Limit).ValidLimit();
        RuleFor(q => q.Sort).Must(sort => sort is "name" or "-name")
            .WithMessage("Sort must be one of: name, -name.");
        RuleFor(q => q.Cursor).ValidCursor(_ => true);
    }
}

public class ListTransactionsQuery
{
    private const string DateFormat = "yyyy-MM-dd";

    /// <summary>Opaque cursor from the previous page's nextCursor.</summary>
    [FromQuery(Name = "cursor")]
    public string? Cursor { get; set; }

    /// <summary>Page size. Default 20, maximum 100.</summary>
    [FromQuery(Name = "limit")]
    public int Limit { get; set; } = PageRules.DefaultLimit;

    /// <summary>Sort by date: date or -date (default, newest first).</summary>
    [FromQuery(Name = "sort")]
    public string Sort { get; set; } = "-date";

    /// <summary>Only transactions on or after this date (yyyy-MM-dd).</summary>
    [FromQuery(Name = "filter[from]")]
    public DateOnly? From { get; set; }

    /// <summary>Only transactions on or before this date (yyyy-MM-dd).</summary>
    [FromQuery(Name = "filter[to]")]
    public DateOnly? To { get; set; }

    /// <summary>Only transactions of these categories (repeat the parameter to pass several).</summary>
    [FromQuery(Name = "filter[categoryIds]")]
    public List<Guid>? CategoryIds { get; set; }

    /// <summary>Only transactions of these places (repeat the parameter to pass several).</summary>
    [FromQuery(Name = "filter[placeIds]")]
    public List<Guid>? PlaceIds { get; set; }

    /// <summary>Only transactions of this type: income or expense.</summary>
    [FromQuery(Name = "filter[type]")]
    public string? Type { get; set; }

    public static string FormatDate(DateOnly date) => date.ToString(DateFormat);

    public static bool TryParseDate(string value, out DateOnly date) =>
        DateOnly.TryParseExact(value, DateFormat, out date);
}

public class ListTransactionsQueryValidator : AbstractValidator<ListTransactionsQuery>
{
    public ListTransactionsQueryValidator()
    {
        RuleFor(q => q.Limit).ValidLimit();
        RuleFor(q => q.Sort).Must(sort => sort is "date" or "-date")
            .WithMessage("Sort must be one of: date, -date.");
        RuleFor(q => q.Cursor).ValidCursor(cursor =>
            ListTransactionsQuery.TryParseDate(cursor.SortValue, out _) && Guid.TryParse(cursor.Key, out _));
        RuleFor(q => q.Type)
            .Must(type => type is null or "income" or "expense")
            .WithMessage("Type must be one of: income, expense.");
        RuleFor(q => q.To)
            .GreaterThanOrEqualTo(q => q.From!.Value)
            .When(q => q.From.HasValue && q.To.HasValue)
            .WithMessage("The 'to' date must not be earlier than the 'from' date.");
    }
}
