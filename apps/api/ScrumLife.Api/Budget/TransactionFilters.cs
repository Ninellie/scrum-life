namespace ScrumLife.Api.Budget;

public static class TransactionFilters
{
    public static IQueryable<Transaction> ApplyFilters(
        this IQueryable<Transaction> transactions,
        DateOnly? from,
        DateOnly? to,
        string? type,
        IReadOnlyCollection<Guid>? categoryIds,
        IReadOnlyCollection<Guid>? placeIds)
    {
        if (from is { } fromDate)
        {
            transactions = transactions.Where(t => t.Date >= fromDate);
        }

        if (to is { } toDate)
        {
            transactions = transactions.Where(t => t.Date <= toDate);
        }

        if (type is not null)
        {
            var categoryType = type == "income" ? CategoryType.Income : CategoryType.Expense;
            transactions = transactions.Where(t => t.Category.Type == categoryType);
        }

        if (categoryIds is { Count: > 0 })
        {
            var ids = categoryIds.ToList();
            transactions = transactions.Where(t => ids.Contains(t.CategoryId));
        }

        if (placeIds is { Count: > 0 })
        {
            var ids = placeIds.Cast<Guid?>().ToList();
            transactions = transactions.Where(t => ids.Contains(t.PlaceId));
        }

        return transactions;
    }
}
