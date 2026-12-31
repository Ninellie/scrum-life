using System.Text.Json.Serialization;

namespace ScrumLife.Api.Stats;

public record StatCategoryDto(Guid Id, string Name, string Color, decimal Multiplier, int UsageCount);

public record StatDto(
    Guid Id,
    string? Name,
    string? Description,
    Guid? CategoryId,
    [property: JsonConverter(typeof(LocalMinuteDateTimeConverter))] DateTime StartAt,
    [property: JsonConverter(typeof(LocalMinuteDateTimeConverter))] DateTime EndAt,
    int DurationMinutes,
    decimal Points,
    Guid? TaskId);

public record StatDaySummaryDto(DateOnly Date, decimal UsefulPoints, decimal RealPoints, int Minutes);

public record StatCategorySummaryDto(Guid? CategoryId, int Minutes, decimal Points);

public record StatCategoryDaySummaryDto(
    DateOnly Date,
    Guid? CategoryId,
    decimal UsefulPoints,
    decimal RealPoints,
    int Minutes);

public record StatsSummaryDto(
    IReadOnlyList<StatDaySummaryDto> Days,
    IReadOnlyList<StatCategorySummaryDto> Categories,
    IReadOnlyList<StatCategoryDaySummaryDto> CategoryDays,
    int TotalMinutes);

public record StatImportErrorDto(int Row, string Field, string Message);

public record StatImportReportDto(
    bool Committed,
    int Imported,
    int CategoriesCreated,
    IReadOnlyList<StatImportErrorDto> Errors);

public record DeleteAllStatsResultDto(int Deleted);

public record StatsCountDto(int Count);
