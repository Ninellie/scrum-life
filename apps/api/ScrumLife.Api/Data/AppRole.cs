using Microsoft.AspNetCore.Identity;

namespace ScrumLife.Api.Data;

public class AppRole : IdentityRole<Guid>
{
    public AppRole()
    {
    }

    public AppRole(string name) : base(name)
    {
    }
}
