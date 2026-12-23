namespace ScrumLife.Api.Presets;

public static class PresetPages
{
    public const string Stats = "stats";
    public const string Wallet = "wallet";

    public static readonly IReadOnlyList<string> All = [Stats, Wallet];
}

public static class ChartTypes
{
    public const string Line = "line";
    public const string Bar = "bar";
    public const string Donut = "donut";

    public static readonly IReadOnlyList<string> All = [Line, Bar, Donut];
    public static readonly IReadOnlyList<string> Series = [Line, Bar];
}

public static class XScales
{
    public const string Day = "day";
    public const string Week = "week";
    public const string Month = "month";

    public static readonly IReadOnlyList<string> All = [Day, Week, Month];
}

public static class ChartSplits
{
    public const string None = "none";
    public const string Category = "category";

    public static readonly IReadOnlyList<string> All = [None, Category];
}

public static class ChartSizes
{
    public const string Small = "small";
    public const string Medium = "medium";
    public const string Large = "large";

    public static readonly IReadOnlyList<string> All = [Small, Medium, Large];
}

public static class ChartCurves
{
    public const string Monotone = "monotone";
    public const string Linear = "linear";
    public const string Natural = "natural";
    public const string Step = "step";

    public static readonly IReadOnlyList<string> All = [Monotone, Linear, Natural, Step];
}

/// <summary>Fixed per-page catalog of chart metrics: which metrics exist, and whether each is a
/// time-series metric (used by line/bar charts) or a slice metric (used by donut charts).</summary>
public static class PresetCatalog
{
    private static readonly IReadOnlyDictionary<string, (IReadOnlyList<string> Series, IReadOnlyList<string> Slices)> Pages =
        new Dictionary<string, (IReadOnlyList<string>, IReadOnlyList<string>)>
        {
            [PresetPages.Stats] = (
                ["useful", "real", "minutes"],
                ["categoryMinutes", "categoryPoints", "categoryUsefulPoints"]),
            [PresetPages.Wallet] = (
                ["balance", "net", "expense", "income"],
                ["categoryBalance", "placeBalance", "categoryExpense", "placeExpense"]),
        };

    public static bool IsValidPage(string page)
    {
        return Pages.ContainsKey(page);
    }

    public static bool IsValidMetricForType(string page, string type, string metric)
    {
        if (!Pages.TryGetValue(page, out var metrics))
        {
            return false;
        }

        return type switch
        {
            ChartTypes.Line or ChartTypes.Bar => metrics.Series.Contains(metric),
            ChartTypes.Donut => metrics.Slices.Contains(metric),
            _ => false,
        };
    }

    /// <summary>Total number of distinct (type, metric) pairs available on a page.</summary>
    public static int CatalogSize(string page)
    {
        if (!Pages.TryGetValue(page, out var metrics))
        {
            return 0;
        }

        return metrics.Series.Count * 2 + metrics.Slices.Count;
    }

    /// <summary>All (type, metric) pairs for a page, in a stable catalog order.</summary>
    public static IReadOnlyList<(string Type, string Metric)> AllPairs(string page)
    {
        if (!Pages.TryGetValue(page, out var metrics))
        {
            return [];
        }

        var pairs = new List<(string, string)>();
        foreach (var metric in metrics.Series)
        {
            pairs.Add((ChartTypes.Line, metric));
            pairs.Add((ChartTypes.Bar, metric));
        }

        foreach (var metric in metrics.Slices)
        {
            pairs.Add((ChartTypes.Donut, metric));
        }

        return pairs;
    }
}
