using Microsoft.AspNetCore.Identity;

namespace ScrumLife.Api.Data;

public class AppUser : IdentityUser<Guid>
{
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}
