namespace ScrumLife.Api.Common;

public record CursorPage<T>(IReadOnlyList<T> Items, string? NextCursor, bool HasMore);
