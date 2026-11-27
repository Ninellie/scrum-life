using Microsoft.AspNetCore.Mvc;

namespace ScrumLife.Api.Common;

public static class ModelStateProblemFactory
{
    private const string BodyMessage = "The request body is missing or has an invalid format.";
    private const string ValueMessage = "The value is invalid.";

    public static IActionResult Create(ActionContext context)
    {
        var errors = new Dictionary<string, string[]>();

        foreach (var (key, entry) in context.ModelState)
        {
            if (entry.Errors.Count == 0)
            {
                continue;
            }

            var isBody = string.IsNullOrEmpty(key) || key == "$" || key == "request" || key.StartsWith("$.");
            var field = isBody ? "body" : ToCamelCase(key);
            errors[field] = [isBody ? BodyMessage : ValueMessage];
        }

        var problem = new ValidationProblemDetails(errors)
        {
            Status = StatusCodes.Status400BadRequest,
            Title = "Validation failed.",
            Detail = "One or more fields are invalid.",
        };
        return new BadRequestObjectResult(problem);
    }

    private static string ToCamelCase(string name)
    {
        return char.ToLowerInvariant(name[0]) + name[1..];
    }
}
