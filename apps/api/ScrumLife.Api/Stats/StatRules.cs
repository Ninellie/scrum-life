using FluentValidation;

namespace ScrumLife.Api.Stats;

public static class StatRules
{
    public const int CategoryNameMaxLength = 64;
    public const int StatNameMaxLength = 64;
    public const int DescriptionMaxLength = 500;

    public const int MinDurationMinutes = 15;
    public const int MaxDurationMinutes = 1440;
    public const int DurationStepMinutes = 15;

    public const decimal MinMultiplier = -100m;
    public const decimal MaxMultiplier = 100m;

    public const string DeleteAllConfirmation = "delete all my stats";

    /// <summary>Default swatches offered when creating a category, also used as import fallback colors.</summary>
    public static readonly IReadOnlyList<string> ColorPalette =
    [
        "#f87171", "#fb923c", "#fbbf24", "#a3e635",
        "#4ade80", "#34d399", "#2dd4bf", "#38bdf8",
        "#60a5fa", "#818cf8", "#a78bfa", "#f472b6",
    ];

    public static string NextPaletteColor(int existingCount)
    {
        return ColorPalette[existingCount % ColorPalette.Count];
    }

    public static bool IsValidColor(string? color)
    {
        if (string.IsNullOrEmpty(color) || color.Length != 7 || color[0] != '#')
        {
            return false;
        }

        for (var i = 1; i < color.Length; i++)
        {
            var c = color[i];
            var isHex = (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F');
            if (!isHex)
            {
                return false;
            }
        }

        return true;
    }

    public static bool IsValidMultiplier(decimal multiplier)
    {
        return multiplier >= MinMultiplier && multiplier <= MaxMultiplier && decimal.Round(multiplier, 2) == multiplier;
    }

    public static bool IsValidDuration(int minutes)
    {
        return minutes >= MinDurationMinutes && minutes <= MaxDurationMinutes && minutes % DurationStepMinutes == 0;
    }

    public static bool IsValidStartAt(DateTime startAt)
    {
        return startAt.Second == 0 && startAt.Millisecond == 0 && startAt.Minute % DurationStepMinutes == 0;
    }

    public static string? NormalizeText(string? text)
    {
        return string.IsNullOrWhiteSpace(text) ? null : text.Trim();
    }

    public static decimal PointsFor(int minutesInDay, decimal multiplier)
    {
        return decimal.Round(minutesInDay / 60m * multiplier, 2);
    }

    public static IRuleBuilderOptions<T, string> ValidCategoryName<T>(this IRuleBuilder<T, string> rule)
    {
        return rule
            .Must(name => !string.IsNullOrWhiteSpace(name)).WithMessage("Name is required.")
            .Must(name => name is null || name.Trim().Length <= CategoryNameMaxLength)
                .WithMessage($"Name must be at most {CategoryNameMaxLength} characters long.");
    }

    public static IRuleBuilderOptions<T, string?> ValidStatName<T>(this IRuleBuilder<T, string?> rule)
    {
        return rule
            .Must(name => name is null || name.Trim().Length <= StatNameMaxLength)
            .WithMessage($"Name must be at most {StatNameMaxLength} characters long.");
    }

    public static IRuleBuilderOptions<T, string?> ValidDescription<T>(this IRuleBuilder<T, string?> rule)
    {
        return rule
            .Must(text => text is null || text.Trim().Length <= DescriptionMaxLength)
            .WithMessage($"Description must be at most {DescriptionMaxLength} characters long.");
    }
}
