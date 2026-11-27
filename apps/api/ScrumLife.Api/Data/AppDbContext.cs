using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using ScrumLife.Api.Common;
using ScrumLife.Api.Settings;
using ScrumLife.Api.Sprints;

namespace ScrumLife.Api.Data;

public class AppDbContext : IdentityDbContext<AppUser, AppRole, Guid>
{
    private readonly ICurrentUser _currentUser;
    private readonly TimeProvider _timeProvider;

    public AppDbContext(
        DbContextOptions<AppDbContext> options,
        ICurrentUser currentUser,
        TimeProvider timeProvider) : base(options)
    {
        _currentUser = currentUser;
        _timeProvider = timeProvider;
    }

    public DbSet<Sprint> Sprints => Set<Sprint>();

    public DbSet<UserSettings> Settings => Set<UserSettings>();

    public Guid? CurrentUserId => _currentUser.UserId;

    public bool CurrentUserIsAdmin => _currentUser.IsAdmin;

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);

        builder.HasPostgresExtension("btree_gist");

        builder.Entity<AppUser>(user =>
        {
            user.ToTable("users");
            user.Property(u => u.UserName).HasMaxLength(32);
            user.Property(u => u.NormalizedUserName).HasMaxLength(32);
            user.Property(u => u.CreatedAt).IsRequired();

            user.Ignore(u => u.Email);
            user.Ignore(u => u.NormalizedEmail);
            user.Ignore(u => u.EmailConfirmed);
            user.Ignore(u => u.PhoneNumber);
            user.Ignore(u => u.PhoneNumberConfirmed);
            user.Ignore(u => u.TwoFactorEnabled);
        });

        builder.Entity<AppRole>(role =>
        {
            role.ToTable("roles");
            role.Property(r => r.Name).HasMaxLength(32);
            role.Property(r => r.NormalizedName).HasMaxLength(32);
        });

        builder.Entity<IdentityUserRole<Guid>>().ToTable("user_roles");
        builder.Entity<IdentityUserClaim<Guid>>().ToTable("user_claims");
        builder.Entity<IdentityUserLogin<Guid>>().ToTable("user_logins");
        builder.Entity<IdentityUserToken<Guid>>().ToTable("user_tokens");
        builder.Entity<IdentityRoleClaim<Guid>>().ToTable("role_claims");

        builder.Entity<Sprint>(sprint =>
        {
            sprint.ToTable("sprints", table =>
            {
                table.HasCheckConstraint("ck_sprints_dates", "end_date >= start_date");
                table.HasCheckConstraint("ck_sprints_starts_on_monday", "extract(isodow from start_date) = 1");
                table.HasCheckConstraint("ck_sprints_ends_on_sunday", "extract(isodow from end_date) = 7");
            });
            sprint.HasKey(s => s.Id);
            sprint.HasOne<AppUser>().WithMany().HasForeignKey(s => s.UserId).OnDelete(DeleteBehavior.Cascade);
            sprint.HasIndex(s => new { s.UserId, s.StartDate });
            sprint.HasQueryFilter(s => CurrentUserIsAdmin || s.UserId == CurrentUserId);
        });

        builder.Entity<UserSettings>(settings =>
        {
            settings.ToTable("user_settings", table =>
                table.HasCheckConstraint(
                    "ck_user_settings_sprint_length_weeks",
                    $"sprint_length_weeks between 1 and {UserSettings.MaxSprintLengthWeeks}"));
            settings.HasKey(s => s.UserId);
            settings.HasOne<AppUser>().WithOne().HasForeignKey<UserSettings>(s => s.UserId).OnDelete(DeleteBehavior.Cascade);
            settings.HasQueryFilter(s => CurrentUserIsAdmin || s.UserId == CurrentUserId);
        });
    }

    public override int SaveChanges(bool acceptAllChangesOnSuccess)
    {
        ApplyAudit();
        return base.SaveChanges(acceptAllChangesOnSuccess);
    }

    public override Task<int> SaveChangesAsync(
        bool acceptAllChangesOnSuccess,
        CancellationToken cancellationToken = default)
    {
        ApplyAudit();
        return base.SaveChangesAsync(acceptAllChangesOnSuccess, cancellationToken);
    }

    private void ApplyAudit()
    {
        var entries = ChangeTracker.Entries<IAuditable>()
            .Where(e => e.State is EntityState.Added or EntityState.Modified)
            .ToList();
        if (entries.Count == 0)
        {
            return;
        }

        var actor = _currentUser.UserId
            ?? throw new InvalidOperationException("An authenticated user is required to save audited entities.");
        var now = _timeProvider.GetUtcNow();

        foreach (var entry in entries)
        {
            if (entry.State == EntityState.Added)
            {
                entry.Entity.CreatedAt = now;
                entry.Entity.CreatedBy = actor;
            }
            else
            {
                entry.Property(e => e.CreatedAt).IsModified = false;
                entry.Property(e => e.CreatedBy).IsModified = false;
            }

            entry.Entity.UpdatedAt = now;
            entry.Entity.UpdatedBy = actor;
        }
    }
}
