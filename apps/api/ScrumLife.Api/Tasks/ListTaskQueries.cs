using System.Globalization;
using FluentValidation;
using Microsoft.AspNetCore.Mvc;
using ScrumLife.Api.Common;

namespace ScrumLife.Api.Tasks;

public class ListProjectsQuery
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

public class ListProjectsQueryValidator : AbstractValidator<ListProjectsQuery>
{
    public ListProjectsQueryValidator()
    {
        RuleFor(q => q.Limit).ValidLimit();
        RuleFor(q => q.Sort).Must(sort => sort is "name" or "-name")
            .WithMessage("Sort must be one of: name, -name.");
        RuleFor(q => q.Cursor).ValidCursor(_ => true);
    }
}

public class ListMilestonesQuery
{
    /// <summary>Opaque cursor from the previous page's nextCursor.</summary>
    [FromQuery(Name = "cursor")]
    public string? Cursor { get; set; }

    /// <summary>Page size. Default 20, maximum 100.</summary>
    [FromQuery(Name = "limit")]
    public int Limit { get; set; } = PageRules.DefaultLimit;

    /// <summary>Sort by order: -order (default, newest first) or order.</summary>
    [FromQuery(Name = "sort")]
    public string Sort { get; set; } = "-order";

    /// <summary>Only milestones of this project.</summary>
    [FromQuery(Name = "filter[projectId]")]
    public Guid? ProjectId { get; set; }
}

public class ListMilestonesQueryValidator : AbstractValidator<ListMilestonesQuery>
{
    public ListMilestonesQueryValidator()
    {
        RuleFor(q => q.Limit).ValidLimit();
        RuleFor(q => q.Sort).Must(sort => sort is "order" or "-order")
            .WithMessage("Sort must be one of: order, -order.");
        RuleFor(q => q.Cursor).ValidCursor(cursor =>
            int.TryParse(cursor.SortValue, out _) && Guid.TryParse(cursor.Key, out _));
    }
}

/// <summary>Task filters shared by the list and the export.</summary>
public class TaskFilterQuery
{
    /// <summary>Only tasks of these projects (repeat the parameter to pass several).</summary>
    [FromQuery(Name = "filter[projectIds]")]
    public List<Guid>? ProjectIds { get; set; }

    /// <summary>Only tasks of these milestones (repeat the parameter to pass several).</summary>
    [FromQuery(Name = "filter[milestoneIds]")]
    public List<Guid>? MilestoneIds { get; set; }

    /// <summary>
    /// Only tasks with these statuses (repeat the parameter to pass several): notStarted (open, no events),
    /// started (open, has events), done (completed).
    /// </summary>
    [FromQuery(Name = "filter[statuses]")]
    public List<string>? Statuses { get; set; }

    /// <summary>Only tasks of these categories (repeat the parameter to pass several).</summary>
    [FromQuery(Name = "filter[categoryIds]")]
    public List<Guid>? CategoryIds { get; set; }

    /// <summary>Only tasks without a category.</summary>
    [FromQuery(Name = "filter[uncategorized]")]
    public bool Uncategorized { get; set; }

    /// <summary>Only tasks with a deadline on or after this date (yyyy-MM-dd).</summary>
    [FromQuery(Name = "filter[from]")]
    public DateOnly? From { get; set; }

    /// <summary>Only tasks with a deadline on or before this date (yyyy-MM-dd).</summary>
    [FromQuery(Name = "filter[to]")]
    public DateOnly? To { get; set; }

    /// <summary>Only backlog tasks (no deadline) when true; only tasks with a deadline when false.</summary>
    [FromQuery(Name = "filter[backlog]")]
    public bool? Backlog { get; set; }

    /// <summary>Only completed tasks when true; only open tasks when false.</summary>
    [FromQuery(Name = "filter[completed]")]
    public bool? Completed { get; set; }
}

public abstract class TaskFilterQueryValidator<T> : AbstractValidator<T>
    where T : TaskFilterQuery
{
    protected TaskFilterQueryValidator()
    {
        RuleFor(q => q.Statuses)
            .Must(statuses => statuses is null || statuses.All(TaskFilters.IsValidStatus))
            .WithMessage("Status must be one of: notStarted, started, done.");
        RuleFor(q => q.To)
            .GreaterThanOrEqualTo(q => q.From!.Value)
            .When(q => q.From.HasValue && q.To.HasValue)
            .WithMessage("The 'to' date must not be earlier than the 'from' date.");
    }
}

public class ListTasksQuery : TaskFilterQuery
{
    private const string DateFormat = "yyyy-MM-dd";
    private const string CreatedAtFormat = "o";

    /// <summary>Opaque cursor from the previous page's nextCursor.</summary>
    [FromQuery(Name = "cursor")]
    public string? Cursor { get; set; }

    /// <summary>Page size. Default 20, maximum 100.</summary>
    [FromQuery(Name = "limit")]
    public int Limit { get; set; } = PageRules.DefaultLimit;

    /// <summary>
    /// Sort by deadline: deadlineDate (default, soonest first) or -deadlineDate; tasks without a deadline come last.
    /// Sort by creation time: createdAt or -createdAt (newest first).
    /// </summary>
    [FromQuery(Name = "sort")]
    public string Sort { get; set; } = "deadlineDate";

    public bool SortsByCreation => Sort is "createdAt" or "-createdAt";

    public static string FormatCursorValue(DateOnly? deadlineDate) =>
        deadlineDate is { } date ? date.ToString(DateFormat) : string.Empty;

    public static string FormatCreatedAt(DateTimeOffset createdAt) =>
        createdAt.ToString(CreatedAtFormat, CultureInfo.InvariantCulture);

    public static bool TryParseCursorValue(string value, out DateOnly? deadlineDate)
    {
        if (value.Length == 0)
        {
            deadlineDate = null;
            return true;
        }

        if (DateOnly.TryParseExact(value, DateFormat, out var parsed))
        {
            deadlineDate = parsed;
            return true;
        }

        deadlineDate = null;
        return false;
    }

    public static bool TryParseCreatedAt(string value, out DateTimeOffset createdAt) =>
        DateTimeOffset.TryParseExact(
            value,
            CreatedAtFormat,
            CultureInfo.InvariantCulture,
            DateTimeStyles.RoundtripKind,
            out createdAt);
}

public class ListTasksQueryValidator : TaskFilterQueryValidator<ListTasksQuery>
{
    public ListTasksQueryValidator()
    {
        RuleFor(q => q.Limit).ValidLimit();
        RuleFor(q => q.Sort).Must(sort => sort is "deadlineDate" or "-deadlineDate" or "createdAt" or "-createdAt")
            .WithMessage("Sort must be one of: deadlineDate, -deadlineDate, createdAt, -createdAt.");
        RuleFor(q => q.Cursor)
            .ValidCursor(cursor =>
                ListTasksQuery.TryParseCursorValue(cursor.SortValue, out _) && Guid.TryParse(cursor.Key, out _))
            .When(q => !q.SortsByCreation);
        RuleFor(q => q.Cursor)
            .ValidCursor(cursor =>
                ListTasksQuery.TryParseCreatedAt(cursor.SortValue, out _) && Guid.TryParse(cursor.Key, out _))
            .When(q => q.SortsByCreation);
    }
}

public class TasksExportQuery : TaskFilterQuery
{
    /// <summary>Export scope: "filtered" (apply the filters below) or "all" (every task of the user).</summary>
    [FromQuery(Name = "scope")]
    public string Scope { get; set; } = "all";
}

public class TasksExportQueryValidator : TaskFilterQueryValidator<TasksExportQuery>
{
    public TasksExportQueryValidator()
    {
        RuleFor(q => q.Scope).Must(scope => scope is "filtered" or "all")
            .WithMessage("Scope must be one of: filtered, all.");
    }
}
