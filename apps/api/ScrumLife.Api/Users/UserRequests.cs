using FluentValidation;
using Microsoft.AspNetCore.Mvc;
using ScrumLife.Api.Common;

namespace ScrumLife.Api.Users;

public record CreateUserRequest(string UserName, string Password, string ConfirmPassword, string Role);

public record UpdateUserRequest(string UserName, string Role);

public record ResetPasswordRequest(string NewPassword, string ConfirmPassword);

public class ListUsersQuery
{
    /// <summary>Opaque cursor from the previous page's nextCursor.</summary>
    [FromQuery(Name = "cursor")]
    public string? Cursor { get; set; }

    /// <summary>Page size. Default 20, maximum 100.</summary>
    [FromQuery(Name = "limit")]
    public int Limit { get; set; } = UserSort.DefaultLimit;

    /// <summary>Sort field: createdAt or userName. Prefix with '-' for descending order.</summary>
    [FromQuery(Name = "sort")]
    public string Sort { get; set; } = "createdAt";

    /// <summary>Case-insensitive substring match on the user name.</summary>
    [FromQuery(Name = "filter[userName]")]
    public string? FilterUserName { get; set; }

    /// <summary>Exact role name: Admin or User.</summary>
    [FromQuery(Name = "filter[role]")]
    public string? FilterRole { get; set; }
}

public class CreateUserRequestValidator : AbstractValidator<CreateUserRequest>
{
    public CreateUserRequestValidator()
    {
        RuleFor(r => r.UserName).ValidUserName();
        RuleFor(r => r.Password).ValidPassword();
        RuleFor(r => r.ConfirmPassword)
            .Equal(r => r.Password).WithMessage("Password confirmation does not match the password.");
        RuleFor(r => r.Role).ValidRole();
    }
}

public class UpdateUserRequestValidator : AbstractValidator<UpdateUserRequest>
{
    public UpdateUserRequestValidator()
    {
        RuleFor(r => r.UserName).ValidUserName();
        RuleFor(r => r.Role).ValidRole();
    }
}

public class ResetPasswordRequestValidator : AbstractValidator<ResetPasswordRequest>
{
    public ResetPasswordRequestValidator()
    {
        RuleFor(r => r.NewPassword).ValidPassword();
        RuleFor(r => r.ConfirmPassword)
            .Equal(r => r.NewPassword).WithMessage("Password confirmation does not match the password.");
    }
}

public class ListUsersQueryValidator : AbstractValidator<ListUsersQuery>
{
    public ListUsersQueryValidator()
    {
        RuleFor(q => q.Limit)
            .InclusiveBetween(1, UserSort.MaxLimit)
            .WithMessage($"Limit must be between 1 and {UserSort.MaxLimit}.");
        RuleFor(q => q.Sort)
            .Must(sort => UserSort.TryParse(sort, out _))
            .WithMessage("Sort must be one of: createdAt, -createdAt, userName, -userName.");
        RuleFor(q => q.FilterRole)
            .Must(role => role is null || Roles.All.Contains(role))
            .WithMessage($"Role filter must be one of: {string.Join(", ", Roles.All)}.");
        RuleFor(q => q.Cursor)
            .Must(cursor => string.IsNullOrEmpty(cursor) || CursorCodec.Decode(cursor) is not null)
            .WithMessage("The cursor is invalid.");
    }
}
