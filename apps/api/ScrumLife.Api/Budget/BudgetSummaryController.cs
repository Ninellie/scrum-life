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
}

public class BudgetSummaryQueryValidator : AbstractValidator<BudgetSummaryQuery>
{
    public BudgetSummaryQueryValidator()
    {
        RuleFor(q => q.To)
            .GreaterThanOrEqualTo(q => q.From!.Value)
            .When(q => q.From.HasValue && q.To.HasValue)
            .WithMessage("The 'to' date must not be earlier than the 'from' date.");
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
    /// Returns income, expense, balance and per-category totals of the current user for a period.
    /// Without from and to it covers all time.
    /// </summary>
    [HttpGet]
    [ProducesResponseType<BudgetSummaryDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Get([FromQuery] BudgetSummaryQuery query, CancellationToken cancellationToken)
    {
        var userId = _currentUser.UserId!.Value;
        var transactions = _db.Transactions.AsNoTracking().Where(t => t.UserId == userId);

        if (query.From is { } from)
        {
            transactions = transactions.Where(t => t.Date >= from);
        }

        if (query.To is { } to)
        {
            transactions = transactions.Where(t => t.Date <= to);
        }

        var totals = await transactions
            .GroupBy(t => new { t.CategoryId, t.Category.Type })
            .Select(g => new CategoryTotalDto(g.Key.CategoryId, g.Key.Type, g.Sum(t => t.Amount)))
            .ToListAsync(cancellationToken);

        var income = totals.Where(t => t.Type == CategoryType.Income).Sum(t => t.Total);
        var expense = totals.Where(t => t.Type == CategoryType.Expense).Sum(t => t.Total);
        return Ok(new BudgetSummaryDto(income, expense, income - expense, totals));
    }
}
