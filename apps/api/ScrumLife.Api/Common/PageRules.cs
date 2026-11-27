using FluentValidation;

namespace ScrumLife.Api.Common;

public static class PageRules
{
    public const int DefaultLimit = 20;
    public const int MaxLimit = 100;

    public static IRuleBuilderOptions<T, int> ValidLimit<T>(this IRuleBuilder<T, int> rule)
    {
        return rule.InclusiveBetween(1, MaxLimit).WithMessage($"Limit must be between 1 and {MaxLimit}.");
    }

    public static IRuleBuilderOptions<T, string?> ValidCursor<T>(
        this IRuleBuilder<T, string?> rule,
        Func<CursorValue, bool> isValid)
    {
        return rule
            .Must(cursor => string.IsNullOrEmpty(cursor) || CursorCodec.Decode(cursor) is { } decoded && isValid(decoded))
            .WithMessage("The cursor is invalid.");
    }
}
