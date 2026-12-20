using System.Globalization;
using System.Text;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ScrumLife.Api.Common;
using ScrumLife.Api.Data;

namespace ScrumLife.Api.Budget;

[Route("api/transactions")]
[Produces("application/json")]
[ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
public class TransactionsController : ApiControllerBase
{
    private const long MaxImportBytes = 5 * 1024 * 1024;

    private readonly AppDbContext _db;
    private readonly ICurrentUser _currentUser;
    private readonly TransactionImporter _importer;

    public TransactionsController(AppDbContext db, ICurrentUser currentUser, TransactionImporter importer)
    {
        _db = db;
        _currentUser = currentUser;
        _importer = importer;
    }

    /// <summary>Returns a page of the current user's transactions using cursor pagination.</summary>
    [HttpGet]
    [ProducesResponseType<CursorPage<TransactionDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> List([FromQuery] ListTransactionsQuery query, CancellationToken cancellationToken)
    {
        var userId = _currentUser.UserId!.Value;
        var descending = query.Sort == "-date";
        var transactions = _db.Transactions.AsNoTracking()
            .Where(t => t.UserId == userId)
            .ApplyFilters(query.From, query.To, query.Type, query.CategoryIds, query.PlaceIds);

        var cursor = CursorCodec.Decode(query.Cursor);
        if (cursor is not null)
        {
            var cursorDate = DateOnly.ParseExact(cursor.SortValue, "yyyy-MM-dd");
            var cursorId = Guid.Parse(cursor.Key);
            transactions = descending
                ? transactions.Where(t => t.Date < cursorDate || (t.Date == cursorDate && t.Id.CompareTo(cursorId) < 0))
                : transactions.Where(t => t.Date > cursorDate || (t.Date == cursorDate && t.Id.CompareTo(cursorId) > 0));
        }

        var ordered = descending
            ? transactions.OrderByDescending(t => t.Date).ThenByDescending(t => t.Id)
            : transactions.OrderBy(t => t.Date).ThenBy(t => t.Id);

        var rows = await ordered
            .Take(query.Limit + 1)
            .Select(t => new TransactionDto(t.Id, t.Date, t.Amount, t.Name, t.Category.Type, t.CategoryId, t.PlaceId, t.Note))
            .ToListAsync(cancellationToken);
        var hasMore = rows.Count > query.Limit;
        var page = rows.Take(query.Limit).ToList();

        var nextCursor = hasMore
            ? CursorCodec.Encode(new CursorValue(ListTransactionsQuery.FormatDate(page[^1].Date), page[^1].Id.ToString()))
            : null;
        return Ok(new CursorPage<TransactionDto>(page, nextCursor, hasMore));
    }

    /// <summary>Returns a transaction by id.</summary>
    [HttpGet("{id:guid}")]
    [ProducesResponseType<TransactionDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Get(Guid id, CancellationToken cancellationToken)
    {
        var transaction = await _db.Transactions.AsNoTracking()
            .Include(t => t.Category)
            .FirstOrDefaultAsync(t => t.Id == id, cancellationToken);
        return transaction is null ? TransactionNotFound() : Ok(ToDto(transaction, transaction.Category));
    }

    /// <summary>Creates a transaction. The type (income or expense) comes from its category.</summary>
    [HttpPost]
    [ProducesResponseType<TransactionDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Create(TransactionRequest request, CancellationToken cancellationToken)
    {
        var userId = _currentUser.UserId!.Value;
        var (category, failure) = await ResolveReferencesAsync(userId, request, cancellationToken);
        if (failure is not null)
        {
            return failure;
        }

        var transaction = new Transaction
        {
            UserId = userId,
            Date = request.Date,
            Amount = request.Amount,
            Name = BudgetRules.NormalizeText(request.Name),
            CategoryId = request.CategoryId,
            PlaceId = request.PlaceId,
            Note = BudgetRules.NormalizeText(request.Note),
        };
        _db.Transactions.Add(transaction);
        await _db.SaveChangesAsync(cancellationToken);

        return CreatedAtAction(nameof(Get), new { id = transaction.Id }, ToDto(transaction, category!));
    }

    /// <summary>Updates a transaction.</summary>
    [HttpPut("{id:guid}")]
    [ProducesResponseType<TransactionDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Update(Guid id, TransactionRequest request, CancellationToken cancellationToken)
    {
        var transaction = await _db.Transactions.FirstOrDefaultAsync(t => t.Id == id, cancellationToken);
        if (transaction is null)
        {
            return TransactionNotFound();
        }

        var (category, failure) = await ResolveReferencesAsync(transaction.UserId, request, cancellationToken);
        if (failure is not null)
        {
            return failure;
        }

        transaction.Date = request.Date;
        transaction.Amount = request.Amount;
        transaction.Name = BudgetRules.NormalizeText(request.Name);
        transaction.CategoryId = request.CategoryId;
        transaction.PlaceId = request.PlaceId;
        transaction.Note = BudgetRules.NormalizeText(request.Note);
        await _db.SaveChangesAsync(cancellationToken);

        return Ok(ToDto(transaction, category!));
    }

    /// <summary>Deletes a transaction.</summary>
    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        var transaction = await _db.Transactions.FirstOrDefaultAsync(t => t.Id == id, cancellationToken);
        if (transaction is null)
        {
            return TransactionNotFound();
        }

        _db.Transactions.Remove(transaction);
        await _db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    /// <summary>
    /// Imports transactions from a CSV file (UTF-8, comma-separated, header row required).
    /// Columns: date (yyyy-MM-dd), amount (positive), category, name (optional, short title), type (income or expense, required only
    /// for a new category), place (optional), note (optional), color (#rrggbb, used only for a new category). The type of a transaction comes from its
    /// category. Missing categories and places are created.
    /// With dryRun=true nothing is saved and the report shows what would happen.
    /// Nothing is saved if the report contains errors.
    /// </summary>
    [HttpPost("import")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(MaxImportBytes)]
    [ProducesResponseType<ImportReportDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Import(IFormFile? file, [FromQuery] bool dryRun, CancellationToken cancellationToken)
    {
        if (file is null || file.Length == 0)
        {
            return FieldProblem("file", "A non-empty CSV file is required.");
        }

        if (file.Length > MaxImportBytes)
        {
            return FieldProblem("file", "The file must not exceed 5 MB.");
        }

        try
        {
            await using var stream = file.OpenReadStream();
            var report = await _importer.ImportAsync(stream, _currentUser.UserId!.Value, dryRun, cancellationToken);
            return Ok(report);
        }
        catch (DbUpdateException exception) when (DbErrors.IsUniqueViolation(exception))
        {
            return ProblemResult(
                StatusCodes.Status409Conflict,
                "A category or place with the same name was created concurrently. Try again.");
        }
    }

    /// <summary>Returns the total number of the current user's transactions, regardless of filters.</summary>
    [HttpGet("count")]
    [ProducesResponseType<TransactionsCountDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Count(CancellationToken cancellationToken)
    {
        var userId = _currentUser.UserId!.Value;
        var count = await _db.Transactions.AsNoTracking().CountAsync(t => t.UserId == userId, cancellationToken);
        return Ok(new TransactionsCountDto(count));
    }

    /// <summary>
    /// Exports transactions as CSV in the import format, either filtered or all of the user's transactions.
    /// </summary>
    [HttpGet("export")]
    [Produces("text/csv")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Export([FromQuery] TransactionsExportQuery query, CancellationToken cancellationToken)
    {
        var userId = _currentUser.UserId!.Value;
        var transactions = _db.Transactions.AsNoTracking().Include(t => t.Category).Where(t => t.UserId == userId);

        if (query.Scope == "filtered")
        {
            transactions = transactions.ApplyFilters(query.From, query.To, query.Type, query.CategoryIds, query.PlaceIds);
        }

        var rows = await transactions.OrderBy(t => t.Date).ThenBy(t => t.Id).ToListAsync(cancellationToken);
        var placeNames = await _db.Places.AsNoTracking()
            .Where(p => p.UserId == userId)
            .ToDictionaryAsync(p => p.Id, p => p.Name, cancellationToken);

        var csv = new StringBuilder();
        csv.AppendLine("date,amount,category,name,type,place,note,color");
        foreach (var transaction in rows)
        {
            var placeName = transaction.PlaceId is { } placeId ? placeNames.GetValueOrDefault(placeId) : null;
            csv.AppendLine(string.Join(
                ",",
                CsvWriter.Field(transaction.Date.ToString("yyyy-MM-dd")),
                CsvWriter.Field(transaction.Amount.ToString(CultureInfo.InvariantCulture)),
                CsvWriter.Field(transaction.Category.Name),
                CsvWriter.Field(transaction.Name ?? string.Empty),
                CsvWriter.Field(transaction.Category.Type.ToString().ToLowerInvariant()),
                CsvWriter.Field(placeName ?? string.Empty),
                CsvWriter.Field(transaction.Note ?? string.Empty),
                CsvWriter.Field(transaction.Category.Color)));
        }

        return File(Encoding.UTF8.GetBytes(csv.ToString()), "text/csv", "transactions.csv");
    }

    /// <summary>
    /// Deletes all of the current user's transactions together with their categories and places.
    /// Requires an exact confirmation phrase.
    /// </summary>
    [HttpPost("delete-all")]
    [ProducesResponseType<DeleteAllTransactionsResultDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> DeleteAll(DeleteAllTransactionsRequest request, CancellationToken cancellationToken)
    {
        var userId = _currentUser.UserId!.Value;
        await using var dbTransaction = await _db.Database.BeginTransactionAsync(cancellationToken);
        var deleted = await _db.Transactions.IgnoreQueryFilters()
            .Where(t => t.UserId == userId)
            .ExecuteDeleteAsync(cancellationToken);
        await _db.Categories.IgnoreQueryFilters()
            .Where(c => c.UserId == userId)
            .ExecuteDeleteAsync(cancellationToken);
        await _db.Places.IgnoreQueryFilters()
            .Where(p => p.UserId == userId)
            .ExecuteDeleteAsync(cancellationToken);
        await dbTransaction.CommitAsync(cancellationToken);

        return Ok(new DeleteAllTransactionsResultDto(deleted));
    }
    private async Task<(Category? Category, ObjectResult? Failure)> ResolveReferencesAsync(
        Guid userId,
        TransactionRequest request,
        CancellationToken cancellationToken)
    {
        var category = await _db.Categories.AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == request.CategoryId && c.UserId == userId, cancellationToken);
        if (category is null)
        {
            return (null, FieldProblem("categoryId", "The category was not found."));
        }

        if (request.PlaceId is { } placeId
            && !await _db.Places.AnyAsync(p => p.Id == placeId && p.UserId == userId, cancellationToken))
        {
            return (null, FieldProblem("placeId", "The place was not found."));
        }

        return (category, null);
    }

    private ObjectResult TransactionNotFound()
    {
        return ProblemResult(StatusCodes.Status404NotFound, "The transaction was not found.");
    }

    private static TransactionDto ToDto(Transaction transaction, Category category)
    {
        return new TransactionDto(
            transaction.Id,
            transaction.Date,
            transaction.Amount,
            transaction.Name,
            category.Type,
            transaction.CategoryId,
            transaction.PlaceId,
            transaction.Note);
    }
}
