namespace ScrumLife.Api.Users;

public record UserDto(Guid Id, string UserName, string Role, DateTimeOffset CreatedAt);
