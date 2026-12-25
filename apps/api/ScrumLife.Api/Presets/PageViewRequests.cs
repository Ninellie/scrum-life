using System.Text.Json;
using FluentValidation;

namespace ScrumLife.Api.Presets;

public static class PageViewRules
{
    public const int NameMaxLength = 64;
    public const string DefaultName = "Основной";
}

public record PageViewDto(Guid Id, string Name, IReadOnlyList<ChartPresetDto> Charts, JsonElement Filters);

public record PageViewsDto(Guid ActiveViewId, IReadOnlyList<PageViewDto> Views);

public record SetActiveViewRequest(Guid ViewId);

public record CreatePageViewRequest(string Name, IReadOnlyList<ChartPresetDto>? Charts, JsonElement Filters);

public record UpdatePageViewRequest(string Name, IReadOnlyList<ChartPresetDto>? Charts, JsonElement Filters);

public class SetActiveViewRequestValidator : AbstractValidator<SetActiveViewRequest>
{
    public SetActiveViewRequestValidator()
    {
        RuleFor(r => r.ViewId)
            .NotEqual(Guid.Empty)
            .WithMessage("View id is required.");
    }
}

public class CreatePageViewRequestValidator : AbstractValidator<CreatePageViewRequest>
{
    public CreatePageViewRequestValidator()
    {
        RuleFor(r => r.Name)
            .Must(name => !string.IsNullOrWhiteSpace(name))
            .WithMessage("Name is required.")
            .Must(name => name is null || name.Trim().Length <= PageViewRules.NameMaxLength)
            .WithMessage($"Name must be at most {PageViewRules.NameMaxLength} characters long.");
    }
}

public class UpdatePageViewRequestValidator : AbstractValidator<UpdatePageViewRequest>
{
    public UpdatePageViewRequestValidator()
    {
        RuleFor(r => r.Name)
            .Must(name => !string.IsNullOrWhiteSpace(name))
            .WithMessage("Name is required.")
            .Must(name => name is null || name.Trim().Length <= PageViewRules.NameMaxLength)
            .WithMessage($"Name must be at most {PageViewRules.NameMaxLength} characters long.");
    }
}
