using FluentValidation;

namespace ScrumLife.Api.Budget;

public record CategoryRequest(string Name, CategoryType Type, string? Description);

public class CategoryRequestValidator : AbstractValidator<CategoryRequest>
{
    public CategoryRequestValidator()
    {
        RuleFor(r => r.Name).ValidName();
        RuleFor(r => r.Type).IsInEnum().WithMessage("Type must be one of: income, expense.");
        RuleFor(r => r.Description).ValidDescription();
    }
}

public record PlaceRequest(string Name, string? Description);

public class PlaceRequestValidator : AbstractValidator<PlaceRequest>
{
    public PlaceRequestValidator()
    {
        RuleFor(r => r.Name).ValidName();
        RuleFor(r => r.Description).ValidDescription();
    }
}

public record TransactionRequest(
    DateOnly Date,
    decimal Amount,
    string? Name,
    Guid CategoryId,
    Guid? PlaceId,
    string? Note);

public class TransactionRequestValidator : AbstractValidator<TransactionRequest>
{
    public TransactionRequestValidator()
    {
        RuleFor(r => r.Date).NotEqual(default(DateOnly)).WithMessage("Date is required.");
        RuleFor(r => r.Amount)
            .Must(BudgetRules.IsValidAmount)
            .WithMessage($"Amount must be greater than 0, have at most 2 decimal places and not exceed {BudgetRules.MaxAmount:0}.");
        RuleFor(r => r.Name)
            .Must(name => name is null || name.Trim().Length <= BudgetRules.TransactionNameMaxLength)
            .WithMessage($"Name must be at most {BudgetRules.TransactionNameMaxLength} characters long.");
        RuleFor(r => r.CategoryId).NotEqual(Guid.Empty).WithMessage("Category is required.");
        RuleFor(r => r.Note)
            .Must(note => note is null || note.Trim().Length <= BudgetRules.NoteMaxLength)
            .WithMessage($"Note must be at most {BudgetRules.NoteMaxLength} characters long.");
    }
}
