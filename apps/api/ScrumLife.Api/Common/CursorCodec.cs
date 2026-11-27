using System.Text;
using System.Text.Json;

namespace ScrumLife.Api.Common;

public record CursorValue(string SortValue, string Key);

public static class CursorCodec
{
    public static string Encode(CursorValue cursor)
    {
        var json = JsonSerializer.SerializeToUtf8Bytes(cursor);
        return Convert.ToBase64String(json)
            .Replace('+', '-')
            .Replace('/', '_')
            .TrimEnd('=');
    }

    public static CursorValue? Decode(string? encoded)
    {
        if (string.IsNullOrEmpty(encoded))
        {
            return null;
        }

        try
        {
            var base64 = encoded.Replace('-', '+').Replace('_', '/');
            base64 = base64.PadRight(base64.Length + (4 - base64.Length % 4) % 4, '=');
            var json = Encoding.UTF8.GetString(Convert.FromBase64String(base64));
            var cursor = JsonSerializer.Deserialize<CursorValue>(json);
            return cursor is { SortValue: not null, Key: not null } ? cursor : null;
        }
        catch (Exception exception) when (exception is FormatException or JsonException)
        {
            return null;
        }
    }
}
