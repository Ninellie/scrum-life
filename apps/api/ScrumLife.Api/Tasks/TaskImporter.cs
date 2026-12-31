using System.Globalization;
using Microsoft.EntityFrameworkCore;
using ScrumLife.Api.Budget;
using ScrumLife.Api.Common;
using ScrumLife.Api.Data;
using ScrumLife.Api.Stats;

namespace ScrumLife.Api.Tasks;

public class TaskImporter
{
    public const int MaxRows = 10_000;
    public const int MaxErrors = 100;

    private const string DateFormat = "yyyy-MM-dd";

    private static readonly string[] RequiredColumns = ["project"];

    private readonly AppDbContext _db;

    public TaskImporter(AppDbContext db)
    {
        _db = db;
    }

    public async Task<TaskImportReportDto> ImportAsync(
        Stream stream,
        Guid userId,
        bool dryRun,
        CancellationToken cancellationToken)
    {
        var errors = new List<TaskImportErrorDto>();
        var tasks = new List<ProjectTask>();
        var references = await LoadReferencesAsync(userId, cancellationToken);

        using var reader = new StreamReader(stream, System.Text.Encoding.UTF8);

        try
        {
            using var records = CsvRecords.Read(reader).GetEnumerator();
            if (!records.MoveNext())
            {
                errors.Add(new TaskImportErrorDto(1, "file", "The file is empty."));
                return Report(errors, 0, references, false);
            }

            var columns = ReadColumns(records.Current);
            foreach (var column in RequiredColumns.Where(c => !columns.ContainsKey(c)))
            {
                errors.Add(new TaskImportErrorDto(1, column, $"The '{column}' column is missing."));
            }

            if (errors.Count > 0)
            {
                return Report(errors, 0, references, false);
            }

            var rowCount = 0;
            while (errors.Count < MaxErrors && records.MoveNext())
            {
                rowCount++;
                if (rowCount > MaxRows)
                {
                    errors.Add(new TaskImportErrorDto(
                        records.Current.Row, "file", $"The file must not exceed {MaxRows} rows."));
                    break;
                }

                var row = ParseRow(records.Current, columns, errors);
                if (row is not null)
                {
                    tasks.Add(CreateTask(row, userId, references));
                }
            }

            if (rowCount == 0)
            {
                errors.Add(new TaskImportErrorDto(1, "file", "The file contains no data rows."));
            }
        }
        catch (FormatException exception)
        {
            errors.Add(new TaskImportErrorDto(0, "file", exception.Message));
        }

        if (errors.Count > 0)
        {
            return Report(errors, 0, references, false);
        }

        if (!dryRun)
        {
            _db.StatCategories.AddRange(references.NewCategories);
            _db.Projects.AddRange(references.NewProjects);
            _db.Milestones.AddRange(references.NewMilestones);
            _db.Tasks.AddRange(tasks);
            await _db.SaveChangesAsync(cancellationToken);
        }

        return Report(errors, tasks.Count, references, !dryRun);
    }

    private async Task<References> LoadReferencesAsync(Guid userId, CancellationToken cancellationToken)
    {
        var projects = await _db.Projects.AsNoTracking()
            .Where(p => p.UserId == userId)
            .ToListAsync(cancellationToken);
        var milestones = await _db.Milestones.AsNoTracking()
            .Where(m => m.UserId == userId)
            .OrderBy(m => m.Order)
            .ToListAsync(cancellationToken);
        var categories = await _db.StatCategories.AsNoTracking()
            .Where(c => c.UserId == userId)
            .ToListAsync(cancellationToken);

        return new References(projects, milestones, categories);
    }

    private static Dictionary<string, int> ReadColumns(CsvRecord header)
    {
        var columns = new Dictionary<string, int>();
        for (var i = 0; i < header.Fields.Count; i++)
        {
            columns.TryAdd(header.Fields[i].Trim().ToLowerInvariant(), i);
        }

        return columns;
    }

    private static ImportRow? ParseRow(
        CsvRecord record,
        Dictionary<string, int> columns,
        List<TaskImportErrorDto> errors)
    {
        var errorsBefore = errors.Count;

        string Field(string name) =>
            columns.TryGetValue(name, out var index) && index < record.Fields.Count
                ? record.Fields[index].Trim()
                : string.Empty;

        void Fail(string field, string message) => errors.Add(new TaskImportErrorDto(record.Row, field, message));

        string Text(string name, int maxLength)
        {
            var value = Field(name.ToLowerInvariant());
            if (value.Length > maxLength)
            {
                Fail(name, $"The value must be at most {maxLength} characters long.");
            }

            return value;
        }

        var project = Text("project", TaskRules.NameMaxLength);
        if (project.Length == 0)
        {
            Fail("project", "Project is required.");
        }

        var name = Text("name", TaskRules.TaskNameMaxLength);
        var description = Text("description", TaskRules.TaskDescriptionMaxLength);
        var milestone = Text("milestone", TaskRules.NameMaxLength);
        var category = Text("category", StatRules.CategoryNameMaxLength);

        int? storyMinutes = null;
        var storyText = Field("storyminutes");
        if (storyText.Length > 0)
        {
            if (int.TryParse(storyText, NumberStyles.None, CultureInfo.InvariantCulture, out var minutes)
                && TaskRules.IsValidStoryMinutes(minutes))
            {
                storyMinutes = minutes;
            }
            else
            {
                Fail(
                    "storyMinutes",
                    $"Story minutes must be an integer between {TaskRules.MinStoryMinutes} and {TaskRules.MaxStoryMinutes}.");
            }
        }

        DateOnly? deadlineDate = null;
        var deadlineText = Field("deadlinedate");
        if (deadlineText.Length > 0)
        {
            if (DateOnly.TryParseExact(
                    deadlineText, DateFormat, CultureInfo.InvariantCulture, DateTimeStyles.None, out var date))
            {
                deadlineDate = date;
            }
            else
            {
                Fail("deadlineDate", $"Deadline must be in the {DateFormat} format.");
            }
        }

        DateTimeOffset? completedAt = null;
        var completedText = Field("completedat");
        if (completedText.Length > 0)
        {
            if (DateTimeOffset.TryParse(
                    completedText, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out var completed))
            {
                completedAt = completed.ToUniversalTime();
            }
            else
            {
                Fail("completedAt", "Completion time must be an ISO 8601 date and time.");
            }
        }

        return errors.Count > errorsBefore
            ? null
            : new ImportRow(
                project,
                Field("projectcolor"),
                milestone,
                name,
                description,
                category,
                storyMinutes,
                deadlineDate,
                completedAt);
    }

    private static ProjectTask CreateTask(ImportRow row, Guid userId, References references)
    {
        var project = references.GetOrCreateProject(row.Project, row.ProjectColor, userId);
        Guid? milestoneId = row.Milestone.Length > 0
            ? references.GetOrCreateMilestone(project.Id, row.Milestone, userId).Id
            : null;
        var categoryId = row.Category.Length > 0
            ? references.GetOrCreateCategory(row.Category, userId).Id
            : project.CategoryId;

        return new ProjectTask
        {
            UserId = userId,
            ProjectId = project.Id,
            MilestoneId = milestoneId,
            Name = TaskRules.NormalizeText(row.Name),
            Description = TaskRules.NormalizeText(row.Description),
            CategoryId = categoryId,
            StoryMinutes = row.StoryMinutes,
            DeadlineDate = row.DeadlineDate,
            CompletedAt = row.CompletedAt,
        };
    }

    private static TaskImportReportDto Report(
        List<TaskImportErrorDto> errors,
        int imported,
        References references,
        bool committed)
    {
        var failed = errors.Count > 0;
        return new TaskImportReportDto(
            committed,
            imported,
            failed ? 0 : references.NewProjects.Count,
            failed ? 0 : references.NewMilestones.Count,
            failed ? 0 : references.NewCategories.Count,
            errors);
    }

    private record ImportRow(
        string Project,
        string ProjectColor,
        string Milestone,
        string Name,
        string Description,
        string Category,
        int? StoryMinutes,
        DateOnly? DeadlineDate,
        DateTimeOffset? CompletedAt);

    private class References
    {
        private readonly Dictionary<string, Project> _projects;
        private readonly Dictionary<(Guid ProjectId, string Name), Milestone> _milestones = [];
        private readonly Dictionary<Guid, int> _lastOrders = [];
        private readonly Dictionary<string, StatCategory> _categories;

        public References(List<Project> projects, List<Milestone> milestones, List<StatCategory> categories)
        {
            _projects = projects.ToDictionary(p => p.Name, StringComparer.OrdinalIgnoreCase);
            _categories = categories.ToDictionary(c => c.Name, StringComparer.OrdinalIgnoreCase);

            foreach (var milestone in milestones)
            {
                _lastOrders[milestone.ProjectId] = milestone.Order;
                if (milestone.Name is { } name)
                {
                    _milestones.TryAdd(MilestoneKey(milestone.ProjectId, name), milestone);
                }
            }
        }

        public List<Project> NewProjects { get; } = [];

        public List<Milestone> NewMilestones { get; } = [];

        public List<StatCategory> NewCategories { get; } = [];

        public Project GetOrCreateProject(string name, string color, Guid userId)
        {
            if (_projects.TryGetValue(name, out var existing))
            {
                return existing;
            }

            var created = new Project
            {
                Id = Guid.NewGuid(),
                UserId = userId,
                Name = name,
                Color = CategoryColors.IsValid(color) ? color : CategoryColors.Next(_projects.Count),
            };
            _projects[name] = created;
            NewProjects.Add(created);
            return created;
        }

        public Milestone GetOrCreateMilestone(Guid projectId, string name, Guid userId)
        {
            var key = MilestoneKey(projectId, name);
            if (_milestones.TryGetValue(key, out var existing))
            {
                return existing;
            }

            var order = _lastOrders.GetValueOrDefault(projectId) + 1;
            var created = new Milestone
            {
                Id = Guid.NewGuid(),
                UserId = userId,
                ProjectId = projectId,
                Name = name,
                Order = order,
            };
            _lastOrders[projectId] = order;
            _milestones[key] = created;
            NewMilestones.Add(created);
            return created;
        }

        public StatCategory GetOrCreateCategory(string name, Guid userId)
        {
            if (_categories.TryGetValue(name, out var existing))
            {
                return existing;
            }

            var created = new StatCategory
            {
                Id = Guid.NewGuid(),
                UserId = userId,
                Name = name,
                Color = CategoryColors.Next(_categories.Count),
                Multiplier = 1m,
            };
            _categories[name] = created;
            NewCategories.Add(created);
            return created;
        }

        private static (Guid ProjectId, string Name) MilestoneKey(Guid projectId, string name)
        {
            return (projectId, name.ToUpperInvariant());
        }
    }
}
