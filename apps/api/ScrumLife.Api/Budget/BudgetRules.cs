using FluentValidation;

namespace ScrumLife.Api.Budget;

public static class BudgetRules
{
    public const int NameMaxLength = 64;
    public const int DescriptionMaxLength = 500;
    public const int NoteMaxLength = 500;
    public const int TransactionNameMaxLength = 40;
    public const decimal MaxAmount = 1_000_000_000_000m;

    public const string DeleteAllConfirmation = "delete all my transactions";

    public static IRuleBuilderOptions<T, string> ValidName<T>(this IRuleBuilder<T, string> rule)
    {
        return rule
            .Must(name => !string.IsNullOrWhiteSpace(name)).WithMessage("Name is required.")
            .Must(name => name is null || name.Trim().Length <= NameMaxLength)
                .WithMessage($"Name must be at most {NameMaxLength} characters long.");
    }

    public static IRuleBuilderOptions<T, string?> ValidDescription<T>(this IRuleBuilder<T, string?> rule)
    {
        return rule
            .Must(text => text is null || text.Trim().Length <= DescriptionMaxLength)
            .WithMessage($"Description must be at most {DescriptionMaxLength} characters long.");
    }

    public static bool IsValidAmount(decimal amount)
    {
        return amount > 0 && amount <= MaxAmount && decimal.Round(amount, 2) == amount;
    }

    public static string? NormalizeText(string? text)
    {
        return string.IsNullOrWhiteSpace(text) ? null : text.Trim();
    }
}
