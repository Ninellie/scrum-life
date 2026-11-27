using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;

namespace ScrumLife.Api.Common;

[ApiController]
public abstract class ApiControllerBase : ControllerBase
{
    protected ObjectResult ProblemResult(int statusCode, string detail)
    {
        return Problem(detail: detail, statusCode: statusCode);
    }

    protected ObjectResult FieldProblem(string field, string message)
    {
        var problem = new ValidationProblemDetails(new Dictionary<string, string[]> { [field] = [message] })
        {
            Status = StatusCodes.Status400BadRequest,
            Title = "Validation failed.",
            Detail = "One or more fields are invalid.",
        };
        return new ObjectResult(problem) { StatusCode = StatusCodes.Status400BadRequest };
    }

    protected ObjectResult IdentityFailure(IdentityResult result)
    {
        if (result.Errors.Any(e => e.Code == nameof(IdentityErrorDescriber.DuplicateUserName)))
        {
            return ProblemResult(StatusCodes.Status409Conflict, "A user with this name already exists.");
        }

        var errors = new Dictionary<string, List<string>>();
        foreach (var error in result.Errors)
        {
            var key = error.Code.StartsWith("Password", StringComparison.Ordinal) ? "password"
                : error.Code.Contains("UserName", StringComparison.Ordinal) ? "userName"
                : "request";

            if (!errors.TryGetValue(key, out var messages))
            {
                messages = [];
                errors[key] = messages;
            }

            messages.Add(error.Description);
        }

        var problem = new ValidationProblemDetails(errors.ToDictionary(e => e.Key, e => e.Value.ToArray()))
        {
            Status = StatusCodes.Status400BadRequest,
            Title = "Validation failed.",
            Detail = "One or more fields are invalid.",
        };
        return new ObjectResult(problem) { StatusCode = StatusCodes.Status400BadRequest };
    }
}
