namespace ScrumLife.Api.Common;

public static class CategoryColors
{
    public static readonly IReadOnlyList<string> Palette =
    [
        "#f87171", "#fb923c", "#fbbf24", "#a3e635",
        "#4ade80", "#34d399", "#2dd4bf", "#38bdf8",
        "#60a5fa", "#818cf8", "#a78bfa", "#f472b6",
    ];

    public static string Next(int existingCount)
    {
        return Palette[existingCount % Palette.Count];
    }

    public static bool IsValid(string? color)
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
}
