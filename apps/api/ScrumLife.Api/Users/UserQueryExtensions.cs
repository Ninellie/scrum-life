using System.Globalization;
using Microsoft.EntityFrameworkCore;
using ScrumLife.Api.Common;
using ScrumLife.Api.Data;

namespace ScrumLife.Api.Users;

public static class UserQueryExtensions
{
    public static IQueryable<AppUser> ApplySort(this IQueryable<AppUser> users, UserSort sort)
    {
        return (sort.Field, sort.Descending) switch
        {
            (UserSortField.CreatedAt, false) => users.OrderBy(u => u.CreatedAt).ThenBy(u => u.NormalizedUserName),
            (UserSortField.CreatedAt, true) => users.OrderByDescending(u => u.CreatedAt).ThenByDescending(u => u.NormalizedUserName),
            (UserSortField.UserName, false) => users.OrderBy(u => u.NormalizedUserName),
            _ => users.OrderByDescending(u => u.NormalizedUserName),
        };
    }

    public static IQueryable<AppUser> ApplyCursor(this IQueryable<AppUser> users, UserSort sort, CursorValue cursor)
    {
        var key = cursor.Key;

        if (sort.Field == UserSortField.UserName)
        {
            return sort.Descending
                ? users.Where(u => string.Compare(u.NormalizedUserName, key) < 0)
                : users.Where(u => string.Compare(u.NormalizedUserName, key) > 0);
        }

        var createdAt = DateTimeOffset.Parse(cursor.SortValue, CultureInfo.InvariantCulture);
        return sort.Descending
            ? users.Where(u => u.CreatedAt < createdAt
                || (u.CreatedAt == createdAt && string.Compare(u.NormalizedUserName, key) < 0))
            : users.Where(u => u.CreatedAt > createdAt
                || (u.CreatedAt == createdAt && string.Compare(u.NormalizedUserName, key) > 0));
    }

    public static CursorValue ToCursor(this AppUser user, UserSort sort)
    {
        var sortValue = sort.Field == UserSortField.UserName
            ? user.NormalizedUserName!
            : user.CreatedAt.ToString("O", CultureInfo.InvariantCulture);
        return new CursorValue(sortValue, user.NormalizedUserName!);
    }
}
