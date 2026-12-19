namespace ScrumLife.Api.Stats;

public record StatDaySegment(DateOnly Date, int Minutes);

public static class StatDaySplitter
{
    /// <summary>Splits a stat's duration into the calendar days (local wall-clock) that it crosses.</summary>
    public static IEnumerable<StatDaySegment> Split(DateTime startAt, int durationMinutes)
    {
        var endAt = startAt.AddMinutes(durationMinutes);
        var cursor = startAt;

        while (cursor < endAt)
        {
            var dayStart = cursor.Date;
            var nextDay = dayStart.AddDays(1);
            var segmentEnd = nextDay < endAt ? nextDay : endAt;
            var minutes = (int)(segmentEnd - cursor).TotalMinutes;

            if (minutes > 0)
            {
                yield return new StatDaySegment(DateOnly.FromDateTime(dayStart), minutes);
            }

            cursor = segmentEnd;
        }
    }

    /// <summary>Same as <see cref="Split"/> but only the minutes that fall within [from, to], if given.</summary>
    public static IEnumerable<StatDaySegment> SplitWithinRange(
        DateTime startAt,
        int durationMinutes,
        DateOnly? from,
        DateOnly? to)
    {
        foreach (var segment in Split(startAt, durationMinutes))
        {
            if (from is { } fromDate && segment.Date < fromDate)
            {
                continue;
            }

            if (to is { } toDate && segment.Date > toDate)
            {
                continue;
            }

            yield return segment;
        }
    }
}
