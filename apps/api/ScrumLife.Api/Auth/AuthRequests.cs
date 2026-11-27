using FluentValidation;
using ScrumLife.Api.Common;

namespace ScrumLife.Api.Auth;

public record RegisterRequest(string UserName, string Password, string ConfirmPassword);

public record LoginRequest(string UserName, string Password);

public class RegisterRequestValidator : AbstractValidator<RegisterRequest>
{
    public RegisterRequestValidator()
    {
        RuleFor(r => r.UserName).ValidUserName();
        RuleFor(r => r.Password).ValidPassword();
        RuleFor(r => r.ConfirmPassword)
            .Equal(r => r.Password).WithMessage("Password confirmation does not match the password.");
    }
}

public class LoginRequestValidator : AbstractValidator<LoginRequest>
{
    public LoginRequestValidator()
    {
        RuleFor(r => r.UserName).NotEmpty().WithMessage("User name is required.");
        RuleFor(r => r.Password).NotEmpty().WithMessage("Password is required.");
    }
}
