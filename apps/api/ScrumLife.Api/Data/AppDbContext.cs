using Microsoft.AspNetCore.DataProtection.EntityFrameworkCore;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using ScrumLife.Api.Budget;
using ScrumLife.Api.Common;
using ScrumLife.Api.Presets;
using ScrumLife.Api.Settings;
using ScrumLife.Api.Sprints;
using ScrumLife.Api.Stats;
using ScrumLife.Api.Tasks;

namespace ScrumLife.Api.Data;

public class AppDbContext : IdentityDbContext<AppUser, AppRole, Guid>, IDataProtectionKeyContext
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

    public DbSet<Goal> Goals => Set<Goal>();

    public DbSet<GoalTemplate> GoalTemplates => Set<GoalTemplate>();

    public DbSet<UserSettings> Settings => Set<UserSettings>();

    public DbSet<Category> Categories => Set<Category>();

    public DbSet<Place> Places => Set<Place>();

    public DbSet<Transaction> Transactions => Set<Transaction>();

    public DbSet<StatCategory> StatCategories => Set<StatCategory>();

    public DbSet<Stat> Stats => Set<Stat>();

    public DbSet<Project> Projects => Set<Project>();

    public DbSet<Milestone> Milestones => Set<Milestone>();

    public DbSet<ProjectTask> Tasks => Set<ProjectTask>();

    public DbSet<PagePreset> PagePresets => Set<PagePreset>();

    public DbSet<PageView> PageViews => Set<PageView>();

    public DbSet<DataProtectionKey> DataProtectionKeys => Set<DataProtectionKey>();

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
                table.HasCheckConstraint("ck_sprints_planned_budget", "planned_budget >= 0");
            });
            sprint.HasKey(s => s.Id);
            sprint.Property(s => s.PlannedBudget).HasPrecision(18, 2);
            sprint.HasOne<AppUser>().WithMany().HasForeignKey(s => s.UserId).OnDelete(DeleteBehavior.Cascade);
            sprint.HasIndex(s => new { s.UserId, s.StartDate });
            sprint.HasQueryFilter(s => CurrentUserIsAdmin || s.UserId == CurrentUserId);
        });

        builder.Entity<Goal>(goal =>
        {
            goal.ToTable("goals");
            goal.HasKey(g => g.Id);
            goal.Property(g => g.Name).HasMaxLength(GoalRules.NameMaxLength).IsRequired();
            goal.HasOne<AppUser>().WithMany().HasForeignKey(g => g.UserId).OnDelete(DeleteBehavior.Cascade);
            goal.HasOne<Sprint>().WithMany().HasForeignKey(g => g.SprintId).OnDelete(DeleteBehavior.Cascade);
            goal.HasIndex(g => new { g.UserId, g.SprintId });
            goal.HasQueryFilter(g => CurrentUserIsAdmin || g.UserId == CurrentUserId);
        });

        builder.Entity<GoalTemplate>(template =>
        {
            template.ToTable("goal_templates");
            template.HasKey(t => t.Id);
            template.Property(t => t.Name).HasMaxLength(GoalRules.NameMaxLength).IsRequired();
            template.HasOne<AppUser>().WithMany().HasForeignKey(t => t.UserId).OnDelete(DeleteBehavior.Cascade);
            template.HasIndex(t => t.UserId);
            template.HasQueryFilter(t => CurrentUserIsAdmin || t.UserId == CurrentUserId);
        });

        builder.Entity<Category>(category =>
        {
            category.ToTable("categories", table =>
            {
                table.HasCheckConstraint("ck_categories_type", "type in ('Income', 'Expense')");
                table.HasCheckConstraint("ck_categories_color", "color ~ '^#[0-9a-fA-F]{6}$'");
            });
            category.HasKey(c => c.Id);
            category.Property(c => c.Name).HasMaxLength(BudgetRules.NameMaxLength).IsRequired();
            category.Property(c => c.Type).HasConversion<string>().HasMaxLength(16);
            category.Property(c => c.Description).HasMaxLength(BudgetRules.DescriptionMaxLength);
            category.Property(c => c.Color).HasMaxLength(7).IsRequired();
            category.HasOne<AppUser>().WithMany().HasForeignKey(c => c.UserId).OnDelete(DeleteBehavior.Cascade);
            category.HasQueryFilter(c => CurrentUserIsAdmin || c.UserId == CurrentUserId);
        });

        builder.Entity<Place>(place =>
        {
            place.ToTable("places");
            place.HasKey(p => p.Id);
            place.Property(p => p.Name).HasMaxLength(BudgetRules.NameMaxLength).IsRequired();
            place.Property(p => p.Description).HasMaxLength(BudgetRules.DescriptionMaxLength);
            place.HasOne<AppUser>().WithMany().HasForeignKey(p => p.UserId).OnDelete(DeleteBehavior.Cascade);
            place.HasQueryFilter(p => CurrentUserIsAdmin || p.UserId == CurrentUserId);
        });

        builder.Entity<Transaction>(transaction =>
        {
            transaction.ToTable("transactions", table =>
                table.HasCheckConstraint("ck_transactions_amount_positive", "amount > 0"));
            transaction.HasKey(t => t.Id);
            transaction.Property(t => t.Amount).HasPrecision(18, 2);
            transaction.Property(t => t.Name).HasMaxLength(BudgetRules.TransactionNameMaxLength);
            transaction.Property(t => t.Note).HasMaxLength(BudgetRules.NoteMaxLength);
            transaction.HasOne<AppUser>().WithMany().HasForeignKey(t => t.UserId).OnDelete(DeleteBehavior.Cascade);
            transaction.HasOne(t => t.Category).WithMany().HasForeignKey(t => t.CategoryId).OnDelete(DeleteBehavior.Restrict);
            transaction.HasOne<Place>().WithMany().HasForeignKey(t => t.PlaceId).OnDelete(DeleteBehavior.SetNull);
            transaction.HasIndex(t => new { t.UserId, t.Date });
            transaction.HasQueryFilter(t => CurrentUserIsAdmin || t.UserId == CurrentUserId);
        });

        builder.Entity<StatCategory>(category =>
        {
            category.ToTable("stat_categories", table =>
            {
                table.HasCheckConstraint("ck_stat_categories_color", "color ~ '^#[0-9a-fA-F]{6}$'");
                table.HasCheckConstraint(
                    "ck_stat_categories_multiplier",
                    $"multiplier between {StatRules.MinMultiplier.ToString(System.Globalization.CultureInfo.InvariantCulture)} " +
                    $"and {StatRules.MaxMultiplier.ToString(System.Globalization.CultureInfo.InvariantCulture)}");
            });
            category.HasKey(c => c.Id);
            category.Property(c => c.Name).HasMaxLength(StatRules.CategoryNameMaxLength).IsRequired();
            category.Property(c => c.Color).HasMaxLength(7).IsRequired();
            category.Property(c => c.Multiplier).HasPrecision(6, 2);
            category.HasOne<AppUser>().WithMany().HasForeignKey(c => c.UserId).OnDelete(DeleteBehavior.Cascade);
            category.HasQueryFilter(c => CurrentUserIsAdmin || c.UserId == CurrentUserId);
        });

        builder.Entity<Stat>(stat =>
        {
            stat.ToTable("stats", table =>
                table.HasCheckConstraint(
                    "ck_stats_duration",
                    $"duration_minutes between {StatRules.MinDurationMinutes} and {StatRules.MaxDurationMinutes} " +
                    $"and duration_minutes % {StatRules.DurationStepMinutes} = 0"));
            stat.HasKey(s => s.Id);
            stat.Property(s => s.Name).HasMaxLength(StatRules.StatNameMaxLength);
            stat.Property(s => s.Description).HasMaxLength(StatRules.DescriptionMaxLength);
            stat.Property(s => s.StartAt).HasColumnType("timestamp without time zone");
            stat.HasOne<AppUser>().WithMany().HasForeignKey(s => s.UserId).OnDelete(DeleteBehavior.Cascade);
            stat.HasOne(s => s.Category).WithMany().HasForeignKey(s => s.CategoryId).OnDelete(DeleteBehavior.Restrict);
            stat.HasOne(s => s.Task).WithMany(t => t.Stats).HasForeignKey(s => s.TaskId).OnDelete(DeleteBehavior.SetNull);
            stat.HasIndex(s => new { s.UserId, s.StartAt, s.Id });
            stat.HasIndex(s => s.TaskId);
            stat.HasQueryFilter(s => CurrentUserIsAdmin || s.UserId == CurrentUserId);
        });

        builder.Entity<Project>(project =>
        {
            project.ToTable("projects", table =>
                table.HasCheckConstraint("ck_projects_color", "color ~ '^#[0-9a-fA-F]{6}$'"));
            project.HasKey(p => p.Id);
            project.Property(p => p.Name).HasMaxLength(TaskRules.NameMaxLength).IsRequired();
            project.Property(p => p.Color).HasMaxLength(7).IsRequired();
            project.Property(p => p.Description).HasMaxLength(TaskRules.DescriptionMaxLength);
            project.HasOne<AppUser>().WithMany().HasForeignKey(p => p.UserId).OnDelete(DeleteBehavior.Cascade);
            project.HasOne(p => p.Category).WithMany().HasForeignKey(p => p.CategoryId).OnDelete(DeleteBehavior.Restrict);
            project.HasIndex(p => p.UserId);
            project.HasQueryFilter(p => CurrentUserIsAdmin || p.UserId == CurrentUserId);
        });

        builder.Entity<Milestone>(milestone =>
        {
            milestone.ToTable("milestones");
            milestone.HasKey(m => m.Id);
            milestone.Property(m => m.Name).HasMaxLength(TaskRules.NameMaxLength);
            milestone.Property(m => m.Description).HasMaxLength(TaskRules.DescriptionMaxLength);
            milestone.HasOne<AppUser>().WithMany().HasForeignKey(m => m.UserId).OnDelete(DeleteBehavior.Cascade);
            milestone.HasOne(m => m.Project).WithMany().HasForeignKey(m => m.ProjectId).OnDelete(DeleteBehavior.Cascade);
            milestone.HasIndex(m => new { m.UserId, m.ProjectId });
            milestone.HasIndex(m => new { m.ProjectId, m.Order }).IsUnique();
            milestone.HasQueryFilter(m => CurrentUserIsAdmin || m.UserId == CurrentUserId);
        });

        builder.Entity<ProjectTask>(task =>
        {
            task.ToTable("tasks", table =>
                table.HasCheckConstraint(
                    "ck_tasks_story_minutes",
                    $"story_minutes is null or (story_minutes between {TaskRules.MinStoryMinutes} and {TaskRules.MaxStoryMinutes})"));
            task.HasKey(t => t.Id);
            task.Property(t => t.Name).HasMaxLength(TaskRules.TaskNameMaxLength);
            task.Property(t => t.Description).HasMaxLength(TaskRules.TaskDescriptionMaxLength);
            task.HasOne<AppUser>().WithMany().HasForeignKey(t => t.UserId).OnDelete(DeleteBehavior.Cascade);
            task.HasOne(t => t.Project).WithMany().HasForeignKey(t => t.ProjectId).OnDelete(DeleteBehavior.Cascade);
            task.HasOne(t => t.Milestone).WithMany().HasForeignKey(t => t.MilestoneId).OnDelete(DeleteBehavior.SetNull);
            task.HasOne(t => t.Category).WithMany().HasForeignKey(t => t.CategoryId).OnDelete(DeleteBehavior.Restrict);
            task.HasIndex(t => new { t.UserId, t.DeadlineDate, t.Id });
            task.HasIndex(t => t.ProjectId);
            task.HasIndex(t => t.MilestoneId);
            task.HasQueryFilter(t => CurrentUserIsAdmin || t.UserId == CurrentUserId);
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

        builder.Entity<PagePreset>(preset =>
        {
            preset.ToTable("page_presets", table =>
                table.HasCheckConstraint("ck_page_presets_page", "page in ('stats', 'wallet')"));
            preset.HasKey(p => new { p.UserId, p.Page });
            preset.Property(p => p.Page).HasMaxLength(16);
            preset.HasOne<AppUser>().WithMany().HasForeignKey(p => p.UserId).OnDelete(DeleteBehavior.Cascade);
            preset.HasQueryFilter(p => CurrentUserIsAdmin || p.UserId == CurrentUserId);
        });

        builder.Entity<PageView>(view =>
        {
            view.ToTable("page_views", table =>
                table.HasCheckConstraint("ck_page_views_page", "page in ('stats', 'wallet')"));
            view.HasKey(v => v.Id);
            view.Property(v => v.Page).HasMaxLength(16);
            view.Property(v => v.Name).HasMaxLength(32).IsRequired();
            view.Property(v => v.ChartsJson).HasColumnName("charts").HasColumnType("jsonb");
            view.Property(v => v.FiltersJson).HasColumnName("filters").HasColumnType("jsonb");
            view.HasOne<AppUser>().WithMany().HasForeignKey(v => v.UserId).OnDelete(DeleteBehavior.Cascade);
            view.HasIndex(v => new { v.UserId, v.Page });
            view.HasQueryFilter(v => CurrentUserIsAdmin || v.UserId == CurrentUserId);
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
