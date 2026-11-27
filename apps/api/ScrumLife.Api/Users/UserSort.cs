namespace ScrumLife.Api.Users;

public enum UserSortField
{
    CreatedAt,
    UserName,
}

public record UserSort(UserSortField Field, bool Descending)
{
    public const int DefaultLimit = 20;
    public const int MaxLimit = 100;

    public static bool TryParse(string? value, out UserSort sort)
    {
        sort = new UserSort(UserSortField.CreatedAt, false);

        var descending = value?.StartsWith('-') == true;
        var name = descending ? value![1..] : value;

        switch (name)
        {
            case "createdAt":
                sort = new UserSort(UserSortField.CreatedAt, descending);
                return true;
            case "userName":
                sort = new UserSort(UserSortField.UserName, descending);
                return true;
            default:
                return false;
        }
    }
}
