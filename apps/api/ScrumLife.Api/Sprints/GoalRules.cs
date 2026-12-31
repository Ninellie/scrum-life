using FluentValidation;

namespace ScrumLife.Api.Sprints;

public static class GoalRules
{
    public const int NameMaxLength = 200;
    public const decimal MaxPlannedBudget = 9_999_999_999_999_999.99m;

    public static IRuleBuilderOptions<T, string> ValidName<T>(this IRuleBuilder<T, string> rule)
    {
        return rule
            .Must(name => !string.IsNullOrWhiteSpace(name)).WithMessage("Name is required.")
            .Must(name => name is null || name.Trim().Length <= NameMaxLength)
                .WithMessage($"Name must be at most {NameMaxLength} characters long.");
    }

    public static bool IsValidPlannedBudget(decimal budget)
    {
        return budget >= 0 && budget <= MaxPlannedBudget && decimal.Round(budget, 2) == budget;
    }
}
