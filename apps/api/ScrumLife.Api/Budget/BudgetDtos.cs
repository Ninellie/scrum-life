namespace ScrumLife.Api.Budget;

public record CategoryDto(Guid Id, string Name, CategoryType Type, string? Description, string Color, int UsageCount);

public record PlaceDto(Guid Id, string Name, string? Description, int UsageCount);

public record TransactionDto(
    Guid Id,
    DateOnly Date,
    decimal Amount,
    string? Name,
    CategoryType Type,
    Guid CategoryId,
    Guid? PlaceId,
    string? Note);

public record CategoryTotalDto(Guid CategoryId, CategoryType Type, decimal Total);

public record PlaceTotalDto(Guid? PlaceId, CategoryType Type, decimal Total);

public record DayTotalDto(DateOnly Date, decimal Total, decimal Income, decimal Expense);

public record CategoryDayTotalDto(DateOnly Date, Guid CategoryId, decimal Income, decimal Expense);

public record PlaceDayTotalDto(DateOnly Date, Guid? PlaceId, decimal Income, decimal Expense);

public record BudgetSummaryDto(
    decimal Income,
    decimal Expense,
    decimal Balance,
    IReadOnlyList<CategoryTotalDto> Categories,
    IReadOnlyList<PlaceTotalDto> Places,
    IReadOnlyList<DayTotalDto> Days,
    IReadOnlyList<CategoryDayTotalDto> CategoryDays,
    IReadOnlyList<PlaceDayTotalDto> PlaceDays,
    decimal OpeningBalance);

public record ImportErrorDto(int Row, string Field, string Message);

public record ImportReportDto(
    bool Committed,
    int Imported,
    int CategoriesCreated,
    int PlacesCreated,
    IReadOnlyList<ImportErrorDto> Errors);

public record DeleteAllTransactionsResultDto(int Deleted);

public record TransactionsCountDto(int Count);
