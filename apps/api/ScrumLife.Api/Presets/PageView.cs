using ScrumLife.Api.Common;

namespace ScrumLife.Api.Presets;

public class PageView : IAuditable
{
    public Guid Id { get; set; }

    public Guid UserId { get; set; }

    public string Page { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    public string ChartsJson { get; set; } = "[]";

    public string FiltersJson { get; set; } = "{}";

    public DateTimeOffset CreatedAt { get; set; }

    public DateTimeOffset UpdatedAt { get; set; }

    public Guid CreatedBy { get; set; }

    public Guid UpdatedBy { get; set; }
}
