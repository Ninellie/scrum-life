using FluentValidation;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ScrumLife.Api.Common;
using ScrumLife.Api.Data;

namespace ScrumLife.Api.Settings;

public record UserSettingsDto(int SprintLengthWeeks);

public record UpdateUserSettingsRequest(int SprintLengthWeeks);

public class UpdateUserSettingsRequestValidator : AbstractValidator<UpdateUserSettingsRequest>
{
    public UpdateUserSettingsRequestValidator()
    {
        RuleFor(r => r.SprintLengthWeeks)
            .InclusiveBetween(1, UserSettings.MaxSprintLengthWeeks)
            .WithMessage($"Sprint length must be between 1 and {UserSettings.MaxSprintLengthWeeks} weeks.");
    }
}

[Route("api/users/me/settings")]
[Produces("application/json")]
[ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
public class SettingsController : ApiControllerBase
{
    private readonly AppDbContext _db;
    private readonly ICurrentUser _currentUser;

    public SettingsController(AppDbContext db, ICurrentUser currentUser)
    {
        _db = db;
        _currentUser = currentUser;
    }

    /// <summary>Returns the current user's settings. Defaults are used until the settings are saved.</summary>
    [HttpGet]
    [ProducesResponseType<UserSettingsDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Get(CancellationToken cancellationToken)
    {
        var userId = _currentUser.UserId!.Value;
        var settings = await _db.Settings.AsNoTracking()
            .FirstOrDefaultAsync(s => s.UserId == userId, cancellationToken);

        return Ok(new UserSettingsDto(settings?.SprintLengthWeeks ?? UserSettings.DefaultSprintLengthWeeks));
    }

    /// <summary>Updates the current user's settings.</summary>
    [HttpPut]
    [ProducesResponseType<UserSettingsDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Update(UpdateUserSettingsRequest request, CancellationToken cancellationToken)
    {
        var userId = _currentUser.UserId!.Value;
        var settings = await _db.Settings.FirstOrDefaultAsync(s => s.UserId == userId, cancellationToken);
        if (settings is null)
        {
            settings = new UserSettings { UserId = userId };
            _db.Settings.Add(settings);
        }

        settings.SprintLengthWeeks = request.SprintLengthWeeks;
        await _db.SaveChangesAsync(cancellationToken);
        return Ok(new UserSettingsDto(settings.SprintLengthWeeks));
    }
}
