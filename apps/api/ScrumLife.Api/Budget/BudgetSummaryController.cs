using FluentValidation;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ScrumLife.Api.Common;
using ScrumLife.Api.Data;

namespace ScrumLife.Api.Budget;

public class BudgetSummaryQuery
{
    /// <summary>Only transactions on or after this date (yyyy-MM-dd). No lower bound if omitted.</summary>
    [FromQuery(Name = "from")]
    public DateOnly? From { get; set; }

    /// <summary>Only transactions on or before this date (yyyy-MM-dd). No upper bound if omitted.</summary>
    [FromQuery(Name = "to")]
    public DateOnly? To { get; set; }

    /// <summary>Only transactions of this type: income or expense.</summary>
    [FromQuery(Name = "type")]
    public string? Type { get; set; }

    /// <summary>Only transactions of these categories (repeat the parameter to pass several).</summary>
    [FromQuery(Name = "categoryIds")]
    public List<Guid>? CategoryIds { get; set; }

    /// <summary>Only transactions of these places (repeat the parameter to pass several).</summary>
    [FromQuery(Name = "placeIds")]
    public List<Guid>? PlaceIds { get; set; }
}

public class BudgetSummaryQueryValidator : AbstractValidator<BudgetSummaryQuery>
{
    public BudgetSummaryQueryValidator()
    {
        RuleFor(q => q.To)
            .GreaterThanOrEqualTo(q => q.From!.Value)
            .When(q => q.From.HasValue && q.To.HasValue)
            .WithMessage("The 'to' date must not be earlier than the 'from' date.");
        RuleFor(q => q.Type)
            .Must(type => type is null or "income" or "expense")
            .WithMessage("Type must be one of: income, expense.");
    }
}

[Route("api/budget/summary")]
[Produces("application/json")]
[ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
public class BudgetSummaryController : ApiControllerBase
{
    private readonly AppDbContext _db;
    private readonly ICurrentUser _currentUser;

    public BudgetSummaryController(AppDbContext db, ICurrentUser currentUser)
    {
        _db = db;
        _currentUser = currentUser;
    }

    /// <summary>
    /// Returns income, expense, balance, per-category totals, per-place totals, per-day totals
    /// (net, income, expense), per-day per-category totals and per-day per-place totals of the
    /// current user for the filtered transactions. Without filters it covers all time. Days without
    /// transactions are omitted. OpeningBalance is the net total (income minus expense) of the
    /// transactions that match the category, place and type filters and are dated before 'from'.
    /// </summary>
    [HttpGet]
    [ProducesResponseType<BudgetSummaryDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Get([FromQuery] BudgetSummaryQuery query, CancellationToken cancellationToken)
    {
        var userId = _currentUser.UserId!.Value;
        var transactions = _db.Transactions.AsNoTracking()
            .Where(t => t.UserId == userId)
            .ApplyFilters(query.From, query.To, query.Type, query.CategoryIds, query.PlaceIds);

        var totals = await transactions
            .GroupBy(t => new { t.CategoryId, t.Category.Type })
            .Select(g => new CategoryTotalDto(g.Key.CategoryId, g.Key.Type, g.Sum(t => t.Amount)))
            .ToListAsync(cancellationToken);

        var places = await transactions
            .GroupBy(t => new { t.PlaceId, t.Category.Type })
            .Select(g => new PlaceTotalDto(g.Key.PlaceId, g.Key.Type, g.Sum(t => t.Amount)))
            .ToListAsync(cancellationToken);

        var daily = await transactions
            .GroupBy(t => new { t.Date, t.Category.Type })
            .Select(g => new { g.Key.Date, g.Key.Type, Total = g.Sum(t => t.Amount) })
            .ToListAsync(cancellationToken);

        var days = daily
            .GroupBy(row => row.Date)
            .Select(group =>
            {
                var income = group.Where(row => row.Type == CategoryType.Income).Sum(row => row.Total);
                var expense = group.Where(row => row.Type == CategoryType.Expense).Sum(row => row.Total);
                return new DayTotalDto(group.Key, income - expense, income, expense);
            })
            .OrderBy(day => day.Date)
            .ToList();

        var categoryDaily = await transactions
            .GroupBy(t => new { t.Date, t.CategoryId, t.Category.Type })
            .Select(g => new { g.Key.Date, g.Key.CategoryId, g.Key.Type, Total = g.Sum(t => t.Amount) })
            .ToListAsync(cancellationToken);

        var categoryDays = categoryDaily
            .GroupBy(row => new { row.Date, row.CategoryId })
            .Select(group =>
            {
                var income = group.Where(row => row.Type == CategoryType.Income).Sum(row => row.Total);
                var expense = group.Where(row => row.Type == CategoryType.Expense).Sum(row => row.Total);
                return new CategoryDayTotalDto(group.Key.Date, group.Key.CategoryId, income, expense);
            })
            .OrderBy(row => row.Date)
            .ThenBy(row => row.CategoryId)
            .ToList();

        var placeDaily = await transactions
            .GroupBy(t => new { t.Date, t.PlaceId, t.Category.Type })
            .Select(g => new { g.Key.Date, g.Key.PlaceId, g.Key.Type, Total = g.Sum(t => t.Amount) })
            .ToListAsync(cancellationToken);

        var placeDays = placeDaily
            .GroupBy(row => new { row.Date, row.PlaceId })
            .Select(group =>
            {
                var income = group.Where(row => row.Type == CategoryType.Income).Sum(row => row.Total);
                var expense = group.Where(row => row.Type == CategoryType.Expense).Sum(row => row.Total);
                return new PlaceDayTotalDto(group.Key.Date, group.Key.PlaceId, income, expense);
            })
            .OrderBy(row => row.Date)
            .ThenBy(row => row.PlaceId)
            .ToList();

        var income = totals.Where(t => t.Type == CategoryType.Income).Sum(t => t.Total);
        var expense = totals.Where(t => t.Type == CategoryType.Expense).Sum(t => t.Total);
        var openingBalance = 0m;
        if (query.From is { } from && from > DateOnly.MinValue)
        {
            var before = await _db.Transactions.AsNoTracking()
                .Where(t => t.UserId == userId)
                .ApplyFilters(null, from.AddDays(-1), query.Type, query.CategoryIds, query.PlaceIds)
                .GroupBy(t => t.Category.Type)
                .Select(g => new { Type = g.Key, Total = g.Sum(t => t.Amount) })
                .ToListAsync(cancellationToken);
            openingBalance = before.Sum(row => row.Type == CategoryType.Income ? row.Total : -row.Total);
        }

        return Ok(new BudgetSummaryDto(
            income,
            expense,
            income - expense,
            totals,
            places,
            days,
            categoryDays,
            placeDays,
            openingBalance));
    }
}
