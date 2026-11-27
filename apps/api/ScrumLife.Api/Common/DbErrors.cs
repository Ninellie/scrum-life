using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace ScrumLife.Api.Common;

public static class DbErrors
{
    public static bool IsUniqueViolation(DbUpdateException exception)
    {
        return exception.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation };
    }

    public static bool IsForeignKeyViolation(DbUpdateException exception)
    {
        return exception.InnerException is PostgresException { SqlState: PostgresErrorCodes.ForeignKeyViolation };
    }
}
