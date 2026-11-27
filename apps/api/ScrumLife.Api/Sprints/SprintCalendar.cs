namespace ScrumLife.Api.Sprints;

public static class SprintCalendar
{
    public static DateOnly MondayOfWeek(DateOnly date)
    {
        var daysSinceMonday = ((int)date.DayOfWeek + 6) % 7;
        return date.AddDays(-daysSinceMonday);
    }

    public static DateOnly NextStart(DateOnly? lastEndDate, DateOnly today)
    {
        return lastEndDate is null ? MondayOfWeek(today) : lastEndDate.Value.AddDays(1);
    }

    public static DateOnly EndFor(DateOnly startDate, int lengthWeeks)
    {
        return startDate.AddDays(lengthWeeks * 7 - 1);
    }
}
