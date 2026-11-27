using System.Text;

namespace ScrumLife.Api.Budget;

public record CsvRecord(int Row, IReadOnlyList<string> Fields);

/// <summary>Minimal RFC 4180 reader: comma-separated, quoted fields, doubled quotes, blank lines skipped.</summary>
public static class CsvRecords
{
    public static IEnumerable<CsvRecord> Read(TextReader reader)
    {
        var fields = new List<string>();
        var field = new StringBuilder();
        var line = 1;
        var recordLine = 1;
        var inQuotes = false;
        var wasQuoted = false;
        var hasContent = false;

        int next;
        while ((next = reader.Read()) != -1)
        {
            var ch = (char)next;

            if (inQuotes)
            {
                if (ch == '"')
                {
                    if (reader.Peek() == '"')
                    {
                        reader.Read();
                        field.Append('"');
                    }
                    else
                    {
                        inQuotes = false;
                    }
                }
                else
                {
                    if (ch == '\n')
                    {
                        line++;
                    }

                    field.Append(ch);
                }

                continue;
            }

            switch (ch)
            {
                case '"' when field.Length == 0 && !wasQuoted:
                    inQuotes = true;
                    wasQuoted = true;
                    hasContent = true;
                    break;
                case '"':
                    throw new FormatException($"Unexpected quote on line {line}.");
                case ',':
                    fields.Add(field.ToString());
                    field.Clear();
                    wasQuoted = false;
                    hasContent = true;
                    break;
                case '\r':
                    break;
                case '\n':
                    if (hasContent || field.Length > 0)
                    {
                        fields.Add(field.ToString());
                        yield return new CsvRecord(recordLine, fields.ToList());
                    }

                    fields.Clear();
                    field.Clear();
                    wasQuoted = false;
                    hasContent = false;
                    line++;
                    recordLine = line;
                    break;
                default:
                    if (wasQuoted)
                    {
                        throw new FormatException($"Unexpected character after a quoted field on line {line}.");
                    }

                    field.Append(ch);
                    hasContent = true;
                    break;
            }
        }

        if (inQuotes)
        {
            throw new FormatException($"Unterminated quoted field starting on line {recordLine}.");
        }

        if (hasContent || field.Length > 0)
        {
            fields.Add(field.ToString());
            yield return new CsvRecord(recordLine, fields.ToList());
        }
    }
}
