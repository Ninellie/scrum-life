using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ScrumLife.Api.Common;
using ScrumLife.Api.Data;

namespace ScrumLife.Api.Users;

[Route("api/users")]
[Authorize(Roles = Roles.Admin)]
[Produces("application/json")]
[ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
[ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
public class UsersController : ApiControllerBase
{
    private readonly AppDbContext _db;
    private readonly UserManager<AppUser> _userManager;

    public UsersController(AppDbContext db, UserManager<AppUser> userManager)
    {
        _db = db;
        _userManager = userManager;
    }

    /// <summary>Returns a page of users using cursor pagination.</summary>
    [HttpGet]
    [ProducesResponseType<CursorPage<UserDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> List([FromQuery] ListUsersQuery query, CancellationToken cancellationToken)
    {
        UserSort.TryParse(query.Sort, out var sort);

        var users = _db.Users.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(query.FilterUserName))
        {
            var pattern = $"%{EscapeLikePattern(query.FilterUserName.Trim())}%";
            users = users.Where(u => EF.Functions.ILike(u.UserName!, pattern));
        }

        if (!string.IsNullOrEmpty(query.FilterRole))
        {
            var roleName = query.FilterRole;
            users = users.Where(u => _db.UserRoles.Any(ur =>
                ur.UserId == u.Id && _db.Roles.Any(r => r.Id == ur.RoleId && r.Name == roleName)));
        }

        var cursor = CursorCodec.Decode(query.Cursor);
        if (cursor is not null)
        {
            users = users.ApplyCursor(sort, cursor);
        }

        var rows = await users
            .ApplySort(sort)
            .Take(query.Limit + 1)
            .ToListAsync(cancellationToken);

        var hasMore = rows.Count > query.Limit;
        var page = rows.Take(query.Limit).ToList();

        var roles = await LoadRolesAsync(page.Select(u => u.Id).ToList(), cancellationToken);
        var items = page
            .Select(u => new UserDto(u.Id, u.UserName!, roles.GetValueOrDefault(u.Id, Roles.User), u.CreatedAt))
            .ToList();

        var nextCursor = hasMore ? CursorCodec.Encode(page[^1].ToCursor(sort)) : null;
        return Ok(new CursorPage<UserDto>(items, nextCursor, hasMore));
    }

    /// <summary>Returns a user by id.</summary>
    [HttpGet("{id:guid}")]
    [ProducesResponseType<UserDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Get(Guid id)
    {
        var user = await _userManager.FindByIdAsync(id.ToString());
        if (user is null)
        {
            return UserNotFound();
        }

        return Ok(await ToDtoAsync(user));
    }

    /// <summary>Creates a user with the given role.</summary>
    [HttpPost]
    [ProducesResponseType<UserDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Create(CreateUserRequest request)
    {
        await using var transaction = await _db.Database.BeginTransactionAsync();

        var user = new AppUser { UserName = request.UserName };
        var createResult = await _userManager.CreateAsync(user, request.Password);
        if (!createResult.Succeeded)
        {
            return IdentityFailure(createResult);
        }

        var roleResult = await _userManager.AddToRoleAsync(user, request.Role);
        if (!roleResult.Succeeded)
        {
            return IdentityFailure(roleResult);
        }

        await transaction.CommitAsync();
        var dto = new UserDto(user.Id, user.UserName!, request.Role, user.CreatedAt);
        return CreatedAtAction(nameof(Get), new { id = user.Id }, dto);
    }

    /// <summary>Updates the user name and role of a user.</summary>
    [HttpPut("{id:guid}")]
    [ProducesResponseType<UserDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Update(Guid id, UpdateUserRequest request)
    {
        var user = await _userManager.FindByIdAsync(id.ToString());
        if (user is null)
        {
            return UserNotFound();
        }

        var currentRoles = await _userManager.GetRolesAsync(user);
        var roleChanged = !currentRoles.Contains(request.Role) || currentRoles.Count != 1;
        if (roleChanged && IsCurrentUser(id))
        {
            return ProblemResult(StatusCodes.Status409Conflict, "You cannot change your own role.");
        }

        await using var transaction = await _db.Database.BeginTransactionAsync();

        user.UserName = request.UserName;
        var updateResult = await _userManager.UpdateAsync(user);
        if (!updateResult.Succeeded)
        {
            return IdentityFailure(updateResult);
        }

        if (roleChanged)
        {
            var removeResult = await _userManager.RemoveFromRolesAsync(user, currentRoles);
            if (!removeResult.Succeeded)
            {
                return IdentityFailure(removeResult);
            }

            var addResult = await _userManager.AddToRoleAsync(user, request.Role);
            if (!addResult.Succeeded)
            {
                return IdentityFailure(addResult);
            }
        }

        await transaction.CommitAsync();
        return Ok(new UserDto(user.Id, user.UserName!, request.Role, user.CreatedAt));
    }

    /// <summary>Sets a new password for a user and signs the user out everywhere.</summary>
    [HttpPut("{id:guid}/password")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ResetPassword(Guid id, ResetPasswordRequest request)
    {
        var user = await _userManager.FindByIdAsync(id.ToString());
        if (user is null)
        {
            return UserNotFound();
        }

        var token = await _userManager.GeneratePasswordResetTokenAsync(user);
        var result = await _userManager.ResetPasswordAsync(user, token, request.NewPassword);
        return result.Succeeded ? NoContent() : IdentityFailure(result);
    }

    /// <summary>Deletes a user.</summary>
    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Delete(Guid id)
    {
        if (IsCurrentUser(id))
        {
            return ProblemResult(StatusCodes.Status409Conflict, "You cannot delete your own account.");
        }

        var user = await _userManager.FindByIdAsync(id.ToString());
        if (user is null)
        {
            return UserNotFound();
        }

        var result = await _userManager.DeleteAsync(user);
        return result.Succeeded ? NoContent() : IdentityFailure(result);
    }

    private bool IsCurrentUser(Guid id)
    {
        return _userManager.GetUserId(User) == id.ToString();
    }

    private ObjectResult UserNotFound()
    {
        return ProblemResult(StatusCodes.Status404NotFound, "The user was not found.");
    }

    private async Task<UserDto> ToDtoAsync(AppUser user)
    {
        var roles = await _userManager.GetRolesAsync(user);
        return new UserDto(user.Id, user.UserName!, roles.FirstOrDefault() ?? Roles.User, user.CreatedAt);
    }

    private async Task<Dictionary<Guid, string>> LoadRolesAsync(
        List<Guid> userIds,
        CancellationToken cancellationToken)
    {
        var pairs = await (
            from userRole in _db.UserRoles
            join role in _db.Roles on userRole.RoleId equals role.Id
            where userIds.Contains(userRole.UserId)
            select new { userRole.UserId, role.Name })
            .ToListAsync(cancellationToken);

        return pairs.ToDictionary(p => p.UserId, p => p.Name!);
    }

    private static string EscapeLikePattern(string value)
    {
        return value.Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_");
    }
}
