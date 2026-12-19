using ScrumLife.Api.Common;

namespace ScrumLife.Api.Stats;

public class Stat : IAuditable
{
    public Guid Id { get; set; }

    public Guid UserId { get; set; }

    public string? Name { get; set; }

    public string? Description { get; set; }

    public Guid? CategoryId { get; set; }

    public StatCategory? Category { get; set; }

    public DateTime StartAt { get; set; }

    public int DurationMinutes { get; set; }

    public DateTimeOffset CreatedAt { get; set; }

    public DateTimeOffset UpdatedAt { get; set; }

    public Guid CreatedBy { get; set; }

    public Guid UpdatedBy { get; set; }
}
