using ScrumLife.Api.Common;

namespace ScrumLife.Api.Tasks;

public class Milestone : IAuditable
{
    public Guid Id { get; set; }

    public Guid UserId { get; set; }

    public Guid ProjectId { get; set; }

    public Project? Project { get; set; }

    public string? Name { get; set; }

    public string? Description { get; set; }

    public int Order { get; set; }

    public DateTimeOffset CreatedAt { get; set; }

    public DateTimeOffset UpdatedAt { get; set; }

    public Guid CreatedBy { get; set; }

    public Guid UpdatedBy { get; set; }
}
