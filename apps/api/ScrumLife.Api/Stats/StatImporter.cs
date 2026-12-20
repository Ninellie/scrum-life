using System.Globalization;
using Microsoft.EntityFrameworkCore;
using ScrumLife.Api.Budget;
using ScrumLife.Api.Common;
using ScrumLife.Api.Data;

namespace ScrumLife.Api.Stats;

public class StatImporter
{
    public const int MaxRows = 10_000;
    public const int MaxErrors = 100;

    private static readonly string[] RequiredColumns = ["startat", "durationminutes"];

    private readonly AppDbContext _db;

    public StatImporter(AppDbContext db)
    {
        _db = db;
    }

    public async Task<StatImportReportDto> ImportAsync(
        Stream stream,
        Guid userId,
        bool dryRun,
        CancellationToken cancellationToken)
    {
        var errors = new List<StatImportErrorDto>();
        var stats = new List<Stat>();
        var newCategories = new List<StatCategory>();

        var categories = await _db.StatCategories
            .Where(c => c.UserId == userId)
            .ToDictionaryAsync(c => c.Name, StringComparer.OrdinalIgnoreCase, cancellationToken);
        var paletteOffset = categories.Count;

        using var reader = new StreamReader(stream, System.Text.Encoding.UTF8);
        var rowCount = 0;

        try
        {
            using var records = CsvRecords.Read(reader).GetEnumerator();
            if (!records.MoveNext())
            {
                errors.Add(new StatImportErrorDto(1, "file", "The file is empty."));
                return Report(errors, 0, 0, false);
            }

            var columns = new Dictionary<string, int>();
            var header = records.Current.Fields;
            for (var i = 0; i < header.Count; i++)
            {
                columns.TryAdd(header[i].Trim().ToLowerInvariant(), i);
            }

            foreach (var column in RequiredColumns.Where(c => !columns.ContainsKey(c)))
            {
                errors.Add(new StatImportErrorDto(1, column, $"The '{column}' column is missing."));
            }

            if (errors.Count > 0)
            {
                return Report(errors, 0, 0, false);
            }

            while (records.MoveNext())
            {
                var record = records.Current;
                rowCount++;
                if (rowCount > MaxRows)
                {
                    errors.Add(new StatImportErrorDto(record.Row, "file", $"The file must not exceed {MaxRows} rows."));
                    break;
                }

                var row = record.Row;
                string Field(string name) =>
                    columns.TryGetValue(name, out var index) && index < record.Fields.Count
                        ? record.Fields[index].Trim()
                        : string.Empty;

                var rowErrors = errors.Count;

                var startAtText = Field("startat");
                var durationText = Field("durationminutes");
                var name = Field("name");
                var description = Field("description");
                var categoryName = Field("category");
                var colorText = Field("color");
                var multiplierText = Field("multiplier");

                if (!DateTime.TryParseExact(
                        startAtText,
                        "yyyy-MM-ddTHH:mm",
                        CultureInfo.InvariantCulture,
                        DateTimeStyles.None,
                        out var startAt)
                    || !StatRules.IsValidStartAt(startAt))
                {
                    errors.Add(new StatImportErrorDto(
                        row,
                        "startAt",
                        "Start must be in the yyyy-MM-ddTHH:mm format on a 15-minute mark."));
                }

                var durationValid = int.TryParse(durationText, NumberStyles.None, CultureInfo.InvariantCulture, out var duration)
                    && StatRules.IsValidDuration(duration);
                if (!durationValid)
                {
                    errors.Add(new StatImportErrorDto(
                        row,
                        "durationMinutes",
                        $"Duration must be an integer between {StatRules.MinDurationMinutes} and " +
                        $"{StatRules.MaxDurationMinutes}, in steps of {StatRules.DurationStepMinutes}."));
                }

                if (name.Length > StatRules.StatNameMaxLength)
                {
                    errors.Add(new StatImportErrorDto(
                        row, "name", $"Name must be at most {StatRules.StatNameMaxLength} characters long."));
                }

                if (description.Length > StatRules.DescriptionMaxLength)
                {
                    errors.Add(new StatImportErrorDto(
                        row,
                        "description",
                        $"Description must be at most {StatRules.DescriptionMaxLength} characters long."));
                }

                if (categoryName.Length > StatRules.CategoryNameMaxLength)
                {
                    errors.Add(new StatImportErrorDto(
                        row,
                        "category",
                        $"Category must be at most {StatRules.CategoryNameMaxLength} characters long."));
                }

                if (errors.Count > rowErrors)
                {
                    if (errors.Count >= MaxErrors)
                    {
                        break;
                    }

                    continue;
                }

                Guid? categoryId = null;
                if (categoryName.Length > 0)
                {
                    if (categories.TryGetValue(categoryName, out var existing))
                    {
                        categoryId = existing.Id;
                    }
                    else
                    {
                        var color = CategoryColors.IsValid(colorText)
                            ? colorText
                            : CategoryColors.Next(paletteOffset++);
                        var multiplier = decimal.TryParse(
                            multiplierText,
                            NumberStyles.AllowDecimalPoint | NumberStyles.AllowLeadingSign,
                            CultureInfo.InvariantCulture,
                            out var parsedMultiplier) && StatRules.IsValidMultiplier(parsedMultiplier)
                            ? parsedMultiplier
                            : 1m;

                        var created = new StatCategory
                        {
                            Id = Guid.NewGuid(),
                            UserId = userId,
                            Name = categoryName,
                            Color = color,
                            Multiplier = multiplier,
                        };
                        categories[categoryName] = created;
                        newCategories.Add(created);
                        categoryId = created.Id;
                    }
                }

                stats.Add(new Stat
                {
                    UserId = userId,
                    Name = StatRules.NormalizeText(name),
                    Description = StatRules.NormalizeText(description),
                    CategoryId = categoryId,
                    StartAt = startAt,
                    DurationMinutes = duration,
                });

                if (errors.Count >= MaxErrors)
                {
                    break;
                }
            }

            if (rowCount == 0)
            {
                errors.Add(new StatImportErrorDto(1, "file", "The file contains no data rows."));
            }
        }
        catch (FormatException exception)
        {
            errors.Add(new StatImportErrorDto(0, "file", exception.Message));
        }

        if (errors.Count > 0)
        {
            return Report(errors, 0, 0, false);
        }

        if (!dryRun)
        {
            _db.StatCategories.AddRange(newCategories);
            _db.Stats.AddRange(stats);
            await _db.SaveChangesAsync(cancellationToken);
        }

        return Report(errors, stats.Count, newCategories.Count, !dryRun);
    }

    private static StatImportReportDto Report(
        List<StatImportErrorDto> errors,
        int imported,
        int categoriesCreated,
        bool committed)
    {
        return new StatImportReportDto(committed, imported, categoriesCreated, errors);
    }
}
