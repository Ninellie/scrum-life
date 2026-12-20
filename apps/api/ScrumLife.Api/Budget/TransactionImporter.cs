using System.Globalization;
using System.Text;
using Microsoft.EntityFrameworkCore;
using ScrumLife.Api.Common;
using ScrumLife.Api.Data;

namespace ScrumLife.Api.Budget;

public class TransactionImporter
{
    public const int MaxRows = 10_000;
    public const int MaxErrors = 100;

    private static readonly string[] RequiredColumns = ["date", "amount", "category"];

    private readonly AppDbContext _db;

    public TransactionImporter(AppDbContext db)
    {
        _db = db;
    }

    public async Task<ImportReportDto> ImportAsync(
        Stream stream,
        Guid userId,
        bool dryRun,
        CancellationToken cancellationToken)
    {
        var errors = new List<ImportErrorDto>();
        var transactions = new List<Transaction>();
        var newCategories = new List<Category>();
        var newPlaces = new List<Place>();

        var categories = await _db.Categories
            .Where(c => c.UserId == userId)
            .ToDictionaryAsync(c => c.Name, StringComparer.OrdinalIgnoreCase, cancellationToken);
        var places = await _db.Places
            .Where(p => p.UserId == userId)
            .ToDictionaryAsync(p => p.Name, StringComparer.OrdinalIgnoreCase, cancellationToken);

        using var reader = new StreamReader(stream, Encoding.UTF8);
        var rowCount = 0;

        try
        {
            using var records = CsvRecords.Read(reader).GetEnumerator();
            if (!records.MoveNext())
            {
                errors.Add(new ImportErrorDto(1, "file", "The file is empty."));
                return Report(errors, 0, 0, 0, false);
            }

            var columns = new Dictionary<string, int>();
            var header = records.Current.Fields;
            for (var i = 0; i < header.Count; i++)
            {
                columns.TryAdd(header[i].Trim().ToLowerInvariant(), i);
            }

            foreach (var column in RequiredColumns.Where(c => !columns.ContainsKey(c)))
            {
                errors.Add(new ImportErrorDto(1, column, $"The '{column}' column is missing."));
            }

            if (errors.Count > 0)
            {
                return Report(errors, 0, 0, 0, false);
            }
            while (records.MoveNext())
            {
                var record = records.Current;
                rowCount++;
                if (rowCount > MaxRows)
                {
                    errors.Add(new ImportErrorDto(record.Row, "file", $"The file must not exceed {MaxRows} rows."));
                    break;
                }

                var row = record.Row;
                string Field(string name) => columns.TryGetValue(name, out var index) && index < record.Fields.Count ? record.Fields[index].Trim() : string.Empty;

                var rowErrors = errors.Count;

                var dateText = Field("date");
                var amountText = Field("amount");
                var categoryName = Field("category");
                var placeName = Field("place");
                var note = Field("note");
                var transactionName = Field("name");
                var colorText = Field("color");

                if (!DateOnly.TryParseExact(dateText, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var date))
                {
                    errors.Add(new ImportErrorDto(row, "date", "Date must be in the yyyy-MM-dd format."));
                }

                var amountValid = decimal.TryParse(
                        amountText,
                        NumberStyles.AllowDecimalPoint,
                        CultureInfo.InvariantCulture,
                        out var amount)
                    && BudgetRules.IsValidAmount(amount);
                if (!amountValid)
                {
                    errors.Add(new ImportErrorDto(
                        row,
                        "amount",
                        "Amount must be a positive number with a dot as the decimal separator, at most 2 decimal places."));
                }

                CategoryType? declaredType = null;
                var typeText = Field("type");
                if (typeText.Length > 0)
                {
                    if (typeText.Equals("income", StringComparison.OrdinalIgnoreCase))
                    {
                        declaredType = CategoryType.Income;
                    }
                    else if (typeText.Equals("expense", StringComparison.OrdinalIgnoreCase))
                    {
                        declaredType = CategoryType.Expense;
                    }
                    else
                    {
                        errors.Add(new ImportErrorDto(row, "type", "Type must be one of: income, expense."));
                    }
                }

                if (categoryName.Length is 0 or > BudgetRules.NameMaxLength)
                {
                    errors.Add(new ImportErrorDto(
                        row,
                        "category",
                        $"Category is required and must be at most {BudgetRules.NameMaxLength} characters long."));
                }

                if (placeName.Length > BudgetRules.NameMaxLength)
                {
                    errors.Add(new ImportErrorDto(
                        row,
                        "place",
                        $"Place must be at most {BudgetRules.NameMaxLength} characters long."));
                }

                if (transactionName.Length > BudgetRules.TransactionNameMaxLength)
                {
                    errors.Add(new ImportErrorDto(
                        row,
                        "name",
                        $"Name must be at most {BudgetRules.TransactionNameMaxLength} characters long."));
                }

                if (note.Length > BudgetRules.NoteMaxLength)
                {
                    errors.Add(new ImportErrorDto(
                        row,
                        "note",
                        $"Note must be at most {BudgetRules.NoteMaxLength} characters long."));
                }

                if (errors.Count == rowErrors)
                {
                    if (!categories.TryGetValue(categoryName, out var category))
                    {
                        if (declaredType is null)
                        {
                            errors.Add(new ImportErrorDto(row, "type", "Type is required for a new category."));
                        }
                        else
                        {
                            category = new Category
                            {
                                Id = Guid.NewGuid(),
                                UserId = userId,
                                Name = categoryName,
                                Type = declaredType.Value,
                                Color = CategoryColors.IsValid(colorText) ? colorText : CategoryColors.Next(categories.Count),
                            };
                            categories[categoryName] = category;
                            newCategories.Add(category);
                        }
                    }
                    else if (declaredType is not null && category.Type != declaredType)
                    {
                        errors.Add(new ImportErrorDto(
                            row,
                            "type",
                            $"The category is an {category.Type.ToString().ToLowerInvariant()} category."));
                    }

                    if (errors.Count > rowErrors)
                    {
                        if (errors.Count >= MaxErrors)
                        {
                            break;
                        }

                        continue;
                    }

                    Place? place = null;
                    if (placeName.Length > 0 && !places.TryGetValue(placeName, out place))
                    {
                        place = new Place { Id = Guid.NewGuid(), UserId = userId, Name = placeName };
                        places[placeName] = place;
                        newPlaces.Add(place);
                    }

                    if (errors.Count == rowErrors)
                    {
                        transactions.Add(new Transaction
                        {
                            UserId = userId,
                            Date = date,
                            Amount = amount,
                            Name = BudgetRules.NormalizeText(transactionName),
                            CategoryId = category!.Id,
                            PlaceId = place?.Id,
                            Note = BudgetRules.NormalizeText(note),
                        });
                    }
                }

                if (errors.Count >= MaxErrors)
                {
                    break;
                }
            }

            if (rowCount == 0)
            {
                errors.Add(new ImportErrorDto(1, "file", "The file contains no data rows."));
            }
        }
        catch (FormatException exception)
        {
            errors.Add(new ImportErrorDto(
                0,
                "file",
                exception.Message));
        }

        if (errors.Count > 0)
        {
            return Report(errors, 0, 0, 0, false);
        }

        if (!dryRun)
        {
            _db.Categories.AddRange(newCategories);
            _db.Places.AddRange(newPlaces);
            _db.Transactions.AddRange(transactions);
            await _db.SaveChangesAsync(cancellationToken);
        }

        return Report(errors, transactions.Count, newCategories.Count, newPlaces.Count, !dryRun);
    }

    private static ImportReportDto Report(
        List<ImportErrorDto> errors,
        int imported,
        int categoriesCreated,
        int placesCreated,
        bool committed)
    {
        return new ImportReportDto(committed, imported, categoriesCreated, placesCreated, errors);
    }
}
