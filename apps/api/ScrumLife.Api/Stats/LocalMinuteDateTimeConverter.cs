using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace ScrumLife.Api.Stats;

/// <summary>
/// Serializes a local "wall clock" <see cref="DateTime"/> (date and time of day, no timezone, no seconds)
/// as "yyyy-MM-ddTHH:mm". Used for stat start/end times, which are not stored or compared in UTC.
/// </summary>
public class LocalMinuteDateTimeConverter : JsonConverter<DateTime>
{
    private const string Format = "yyyy-MM-ddTHH:mm";

    public override DateTime Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
    {
        var text = reader.GetString();
        if (text is null || !DateTime.TryParseExact(
                text,
                Format,
                CultureInfo.InvariantCulture,
                DateTimeStyles.None,
                out var value))
        {
            throw new JsonException($"The value must be in the '{Format}' format.");
        }

        return DateTime.SpecifyKind(value, DateTimeKind.Unspecified);
    }

    public override void Write(Utf8JsonWriter writer, DateTime value, JsonSerializerOptions options)
    {
        writer.WriteStringValue(value.ToString(Format, CultureInfo.InvariantCulture));
    }
}
