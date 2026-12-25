using ScrumLife.Api.Common;

namespace ScrumLife.Api.Presets;

public class PagePreset : IAuditable
{
    public Guid UserId { get; set; }

    public string Page { get; set; } = string.Empty;

    public Guid? ActiveViewId { get; set; }

    public DateTimeOffset CreatedAt { get; set; }

    public DateTimeOffset UpdatedAt { get; set; }

    public Guid CreatedBy { get; set; }

    public Guid UpdatedBy { get; set; }
}
