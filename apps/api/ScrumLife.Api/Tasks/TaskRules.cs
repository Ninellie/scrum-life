using FluentValidation;

namespace ScrumLife.Api.Tasks;

public static class TaskRules
{
    public const int NameMaxLength = 64;
    public const int TaskNameMaxLength = 200;
    public const int DescriptionMaxLength = 500;
    public const int TaskDescriptionMaxLength = 10_000;
    public const int MinStoryMinutes = 1;
    public const int MaxStoryMinutes = 1_000_000;

    public static IRuleBuilderOptions<T, string> ValidProjectName<T>(this IRuleBuilder<T, string> rule)
    {
        return rule
            .Must(name => !string.IsNullOrWhiteSpace(name)).WithMessage("Name is required.")
            .Must(name => name is null || name.Trim().Length <= NameMaxLength)
                .WithMessage($"Name must be at most {NameMaxLength} characters long.");
    }

    public static IRuleBuilderOptions<T, string?> ValidOptionalName<T>(this IRuleBuilder<T, string?> rule)
    {
        return rule
            .Must(name => name is null || name.Trim().Length <= NameMaxLength)
            .WithMessage($"Name must be at most {NameMaxLength} characters long.");
    }

    public static IRuleBuilderOptions<T, string?> ValidOptionalTaskName<T>(this IRuleBuilder<T, string?> rule)
    {
        return rule
            .Must(name => name is null || name.Trim().Length <= TaskNameMaxLength)
            .WithMessage($"Name must be at most {TaskNameMaxLength} characters long.");
    }

    public static IRuleBuilderOptions<T, string?> ValidDescription<T>(this IRuleBuilder<T, string?> rule)
    {
        return rule
            .Must(text => text is null || text.Trim().Length <= DescriptionMaxLength)
            .WithMessage($"Description must be at most {DescriptionMaxLength} characters long.");
    }

    public static IRuleBuilderOptions<T, string?> ValidTaskDescription<T>(this IRuleBuilder<T, string?> rule)
    {
        return rule
            .Must(text => text is null || text.Trim().Length <= TaskDescriptionMaxLength)
            .WithMessage($"Description must be at most {TaskDescriptionMaxLength} characters long.");
    }

    public static bool IsValidStoryMinutes(int minutes)
    {
        return minutes >= MinStoryMinutes && minutes <= MaxStoryMinutes;
    }

    public static string? NormalizeText(string? text)
    {
        return string.IsNullOrWhiteSpace(text) ? null : text.Trim();
    }
}
