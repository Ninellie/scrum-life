using ScrumLife.Api.Common;

namespace ScrumLife.Api.Settings;

public class UserSettings : IAuditable
{
    public const int DefaultSprintLengthWeeks = 2;
    public const int MaxSprintLengthWeeks = 52;

    public Guid UserId { get; set; }

    public int SprintLengthWeeks { get; set; } = DefaultSprintLengthWeeks;

    public DateTimeOffset CreatedAt { get; set; }

    public DateTimeOffset UpdatedAt { get; set; }

    public Guid CreatedBy { get; set; }

    public Guid UpdatedBy { get; set; }
}
