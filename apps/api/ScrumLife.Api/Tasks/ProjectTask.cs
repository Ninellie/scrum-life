using ScrumLife.Api.Common;
using ScrumLife.Api.Stats;

namespace ScrumLife.Api.Tasks;

public class ProjectTask : IAuditable
{
    public Guid Id { get; set; }

    public Guid UserId { get; set; }

    public Guid ProjectId { get; set; }

    public Project? Project { get; set; }

    public Guid? MilestoneId { get; set; }

    public Milestone? Milestone { get; set; }

    public string? Name { get; set; }

    public string? Description { get; set; }

    public Guid? CategoryId { get; set; }

    public StatCategory? Category { get; set; }

    public int? StoryMinutes { get; set; }

    public DateOnly? DeadlineDate { get; set; }

    public DateTimeOffset? CompletedAt { get; set; }

    public ICollection<Stat> Stats { get; set; } = [];

    public DateTimeOffset CreatedAt { get; set; }

    public DateTimeOffset UpdatedAt { get; set; }

    public Guid CreatedBy { get; set; }

    public Guid UpdatedBy { get; set; }
}
