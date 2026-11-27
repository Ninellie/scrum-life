using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using ScrumLife.Api.Common;

namespace ScrumLife.Api.Data;

public class DatabaseInitializer : IHostedService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly IConfiguration _configuration;
    private readonly ILogger<DatabaseInitializer> _logger;

    public DatabaseInitializer(
        IServiceScopeFactory scopeFactory,
        IConfiguration configuration,
        ILogger<DatabaseInitializer> logger)
    {
        _scopeFactory = scopeFactory;
        _configuration = configuration;
        _logger = logger;
    }

    public async Task StartAsync(CancellationToken cancellationToken)
    {
        using var scope = _scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var roleManager = scope.ServiceProvider.GetRequiredService<RoleManager<AppRole>>();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<AppUser>>();

        await db.Database.MigrateAsync(cancellationToken);
        await EnsureRolesAsync(roleManager);
        await EnsureAdminAsync(userManager);
    }

    public Task StopAsync(CancellationToken cancellationToken)
    {
        return Task.CompletedTask;
    }

    private static async Task EnsureRolesAsync(RoleManager<AppRole> roleManager)
    {
        foreach (var roleName in Roles.All)
        {
            if (await roleManager.RoleExistsAsync(roleName))
            {
                continue;
            }

            var result = await roleManager.CreateAsync(new AppRole(roleName));
            if (!result.Succeeded)
            {
                throw new InvalidOperationException(
                    $"Failed to create role '{roleName}': {DescribeErrors(result)}");
            }
        }
    }

    private async Task EnsureAdminAsync(UserManager<AppUser> userManager)
    {
        var admins = await userManager.GetUsersInRoleAsync(Roles.Admin);
        if (admins.Count > 0)
        {
            return;
        }

        var userName = _configuration["Admin:UserName"];
        var password = _configuration["Admin:Password"];
        if (string.IsNullOrWhiteSpace(userName) || string.IsNullOrWhiteSpace(password))
        {
            _logger.LogWarning("No administrator exists and Admin:UserName / Admin:Password are not configured.");
            return;
        }

        var admin = new AppUser { UserName = userName };
        var createResult = await userManager.CreateAsync(admin, password);
        if (!createResult.Succeeded)
        {
            throw new InvalidOperationException(
                $"Failed to create the initial administrator: {DescribeErrors(createResult)}");
        }

        await userManager.AddToRoleAsync(admin, Roles.Admin);
        _logger.LogInformation("Initial administrator '{UserName}' created.", userName);
    }

    private static string DescribeErrors(IdentityResult result)
    {
        return string.Join("; ", result.Errors.Select(e => e.Description));
    }
}
