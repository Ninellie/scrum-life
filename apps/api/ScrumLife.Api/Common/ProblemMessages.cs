namespace ScrumLife.Api.Common;

public static class ProblemMessages
{
    public static string TitleFor(int? status)
    {
        return status switch
        {
            StatusCodes.Status400BadRequest => "Bad request.",
            StatusCodes.Status401Unauthorized => "Unauthorized.",
            StatusCodes.Status403Forbidden => "Forbidden.",
            StatusCodes.Status404NotFound => "Not found.",
            StatusCodes.Status409Conflict => "Conflict.",
            StatusCodes.Status423Locked => "Locked.",
            StatusCodes.Status429TooManyRequests => "Too many requests.",
            _ => "Unexpected error.",
        };
    }

    public static string DetailFor(int? status)
    {
        return status switch
        {
            StatusCodes.Status400BadRequest => "The request is invalid.",
            StatusCodes.Status401Unauthorized => "Authentication is required.",
            StatusCodes.Status403Forbidden => "You do not have permission to perform this action.",
            StatusCodes.Status404NotFound => "The requested resource was not found.",
            StatusCodes.Status405MethodNotAllowed => "The HTTP method is not allowed for this resource.",
            StatusCodes.Status415UnsupportedMediaType => "The request content type is not supported.",
            StatusCodes.Status429TooManyRequests => "Too many requests. Try again later.",
            _ => "An unexpected error occurred. Try again later.",
        };
    }
}
