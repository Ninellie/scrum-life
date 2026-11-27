using FluentValidation;

namespace ScrumLife.Api.Common;

public static class CommonRules
{
    public const int UserNameMinLength = 3;
    public const int UserNameMaxLength = 32;
    public const int PasswordMinLength = 8;
    public const int PasswordMaxLength = 128;
    public const string UserNameAllowedCharacters =
        "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-._";

    public static IRuleBuilderOptions<T, string> ValidUserName<T>(this IRuleBuilder<T, string> rule)
    {
        return rule
            .NotEmpty().WithMessage("User name is required.")
            .MinimumLength(UserNameMinLength)
                .WithMessage($"User name must be at least {UserNameMinLength} characters long.")
            .MaximumLength(UserNameMaxLength)
                .WithMessage($"User name must be at most {UserNameMaxLength} characters long.")
            .Must(name => name.All(UserNameAllowedCharacters.Contains))
                .WithMessage("User name may contain only Latin letters, digits, '-', '.' and '_'.");
    }

    public static IRuleBuilderOptions<T, string> ValidPassword<T>(this IRuleBuilder<T, string> rule)
    {
        return rule
            .NotEmpty().WithMessage("Password is required.")
            .MinimumLength(PasswordMinLength)
                .WithMessage($"Password must be at least {PasswordMinLength} characters long.")
            .MaximumLength(PasswordMaxLength)
                .WithMessage($"Password must be at most {PasswordMaxLength} characters long.");
    }

    public static IRuleBuilderOptions<T, string> ValidRole<T>(this IRuleBuilder<T, string> rule)
    {
        return rule
            .NotEmpty().WithMessage("Role is required.")
            .Must(role => Roles.All.Contains(role))
                .WithMessage($"Role must be one of: {string.Join(", ", Roles.All)}.");
    }
}
