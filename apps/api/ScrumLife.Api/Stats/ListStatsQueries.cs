using System.Globalization;
using FluentValidation;
using Microsoft.AspNetCore.Mvc;
using ScrumLife.Api.Common;

namespace ScrumLife.Api.Stats;

public class ListStatCategoriesQuery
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

public class ListStatCategoriesQueryValidator : AbstractValidator<ListStatCategoriesQuery>
{
    public ListStatCategoriesQueryValidator()
    {
        RuleFor(q => q.Limit).ValidLimit();
        RuleFor(q => q.Sort).Must(sort => sort is "name" or "-name")
            .WithMessage("Sort must be one of: name, -name.");
        RuleFor(q => q.Cursor).ValidCursor(_ => true);
    }
}

public class ListStatsQuery
{
    private const string CursorFormat = "o";

    /// <summary>Opaque cursor from the previous page's nextCursor.</summary>
    [FromQuery(Name = "cursor")]
    public string? Cursor { get; set; }

    /// <summary>Page size. Default 20, maximum 100.</summary>
    [FromQuery(Name = "limit")]
    public int Limit { get; set; } = PageRules.DefaultLimit;

    /// <summary>Sort by start time: startAt or -startAt (default, newest first).</summary>
    [FromQuery(Name = "sort")]
    public string Sort { get; set; } = "-startAt";

    /// <summary>Only stats overlapping on or after this date (yyyy-MM-dd).</summary>
    [FromQuery(Name = "filter[from]")]
    public DateOnly? From { get; set; }

    /// <summary>Only stats overlapping on or before this date (yyyy-MM-dd).</summary>
    [FromQuery(Name = "filter[to]")]
    public DateOnly? To { get; set; }

    /// <summary>Only stats of these categories (repeat the parameter to pass several).</summary>
    [FromQuery(Name = "filter[categoryIds]")]
    public List<Guid>? CategoryIds { get; set; }

    /// <summary>Only stats without a category.</summary>
    [FromQuery(Name = "filter[uncategorized]")]
    public bool Uncategorized { get; set; }

    public static string FormatCursorValue(DateTime startAt) => startAt.ToString(CursorFormat, CultureInfo.InvariantCulture);

    public static bool TryParseCursorValue(string value, out DateTime startAt) =>
        DateTime.TryParseExact(
            value,
            CursorFormat,
            CultureInfo.InvariantCulture,
            DateTimeStyles.RoundtripKind,
            out startAt);
}

public class ListStatsQueryValidator : AbstractValidator<ListStatsQuery>
{
    public ListStatsQueryValidator()
    {
        RuleFor(q => q.Limit).ValidLimit();
        RuleFor(q => q.Sort).Must(sort => sort is "startAt" or "-startAt")
            .WithMessage("Sort must be one of: startAt, -startAt.");
        RuleFor(q => q.Cursor).ValidCursor(cursor =>
            ListStatsQuery.TryParseCursorValue(cursor.SortValue, out _) && Guid.TryParse(cursor.Key, out _));
        RuleFor(q => q.To)
            .GreaterThanOrEqualTo(q => q.From!.Value)
            .When(q => q.From.HasValue && q.To.HasValue)
            .WithMessage("The 'to' date must not be earlier than the 'from' date.");
    }
}

public class StatsSummaryQuery
{
    /// <summary>Only stats overlapping on or after this date (yyyy-MM-dd). No lower bound if omitted.</summary>
    [FromQuery(Name = "from")]
    public DateOnly? From { get; set; }

    /// <summary>Only stats overlapping on or before this date (yyyy-MM-dd). No upper bound if omitted.</summary>
    [FromQuery(Name = "to")]
    public DateOnly? To { get; set; }

    /// <summary>Only stats of these categories (repeat the parameter to pass several).</summary>
    [FromQuery(Name = "categoryIds")]
    public List<Guid>? CategoryIds { get; set; }

    /// <summary>Only stats without a category.</summary>
    [FromQuery(Name = "uncategorized")]
    public bool Uncategorized { get; set; }
}

public class StatsSummaryQueryValidator : AbstractValidator<StatsSummaryQuery>
{
    public StatsSummaryQueryValidator()
    {
        RuleFor(q => q.To)
            .GreaterThanOrEqualTo(q => q.From!.Value)
            .When(q => q.From.HasValue && q.To.HasValue)
            .WithMessage("The 'to' date must not be earlier than the 'from' date.");
    }
}

public class StatsExportQuery
{
    /// <summary>Export scope: "filtered" (apply the filters below) or "all" (every stat of the user).</summary>
    [FromQuery(Name = "scope")]
    public string Scope { get; set; } = "all";

    [FromQuery(Name = "from")]
    public DateOnly? From { get; set; }

    [FromQuery(Name = "to")]
    public DateOnly? To { get; set; }

    [FromQuery(Name = "categoryIds")]
    public List<Guid>? CategoryIds { get; set; }

    [FromQuery(Name = "uncategorized")]
    public bool Uncategorized { get; set; }
}

public class StatsExportQueryValidator : AbstractValidator<StatsExportQuery>
{
    public StatsExportQueryValidator()
    {
        RuleFor(q => q.Scope).Must(scope => scope is "filtered" or "all")
            .WithMessage("Scope must be one of: filtered, all.");
        RuleFor(q => q.To)
            .GreaterThanOrEqualTo(q => q.From!.Value)
            .When(q => q.From.HasValue && q.To.HasValue)
            .WithMessage("The 'to' date must not be earlier than the 'from' date.");
    }
}
