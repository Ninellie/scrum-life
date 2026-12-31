using System.Text.Json.Serialization;
using FluentValidation;
using ScrumLife.Api.Common;

namespace ScrumLife.Api.Stats;

public record StatCategoryRequest(string Name, string Color, decimal Multiplier);

public class StatCategoryRequestValidator : AbstractValidator<StatCategoryRequest>
{
    public StatCategoryRequestValidator()
    {
        RuleFor(r => r.Name).ValidCategoryName();
        RuleFor(r => r.Color).Must(CategoryColors.IsValid).WithMessage("Color must be in the #rrggbb format.");
        RuleFor(r => r.Multiplier)
            .Must(StatRules.IsValidMultiplier)
            .WithMessage(
                $"Multiplier must be between {StatRules.MinMultiplier:0} and {StatRules.MaxMultiplier:0} " +
                "with at most 2 decimal places.");
    }
}

public record StatRequest(
    string? Name,
    string? Description,
    Guid? CategoryId,
    [property: JsonConverter(typeof(LocalMinuteDateTimeConverter))] DateTime StartAt,
    int DurationMinutes,
    Guid? TaskId = null);

public class StatRequestValidator : AbstractValidator<StatRequest>
{
    public StatRequestValidator()
    {
        RuleFor(r => r.Name).ValidStatName();
        RuleFor(r => r.Description).ValidDescription();
        RuleFor(r => r.StartAt)
            .Must(StatRules.IsValidStartAt)
            .WithMessage("Start time must fall on a 15-minute mark (:00, :15, :30, :45).");
        RuleFor(r => r.DurationMinutes)
            .Must(StatRules.IsValidDuration)
            .WithMessage(
                $"Duration must be between {StatRules.MinDurationMinutes} and {StatRules.MaxDurationMinutes} " +
                $"minutes, in steps of {StatRules.DurationStepMinutes}.");
    }
}

public record DeleteAllStatsRequest(string Confirmation);

public class DeleteAllStatsRequestValidator : AbstractValidator<DeleteAllStatsRequest>
{
    public DeleteAllStatsRequestValidator()
    {
        RuleFor(r => r.Confirmation)
            .Equal(StatRules.DeleteAllConfirmation)
            .WithMessage($"Confirmation must be exactly '{StatRules.DeleteAllConfirmation}'.");
    }
}
