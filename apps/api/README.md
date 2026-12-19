Stack

- [asp.net](http://asp.net) 10
- EF Core
- postgres as a database
- swagger



API

- Pagination: cursor-based (keyset) only. Offset/limit and page numbers are not used.
- List responses always have the same shape: `{ items: [...], nextCursor, hasMore }`. `nextCursor` is an opaque string.
- List query parameters: `cursor`, `limit`, `sort`, `filter[...]` in the query string. `limit` has a server-side maximum.
- Errors: never return stack traces or internal error details to the client. Always return a clear, human-readable error message in English. Log the internal details on the server.
- Validation errors: `400` with `ProblemDetails`, field-level messages in English.

Auth

- ASP.NET Core Identity on Postgres (EF Core), username and password with password confirmation only. No external providers.
- Cookie authentication (`HttpOnly`, `SameSite=Lax`). No tokens in `localStorage`. HTTPS is not used, so the cookie has no `Secure` flag.
- The web app and the API share one origin (nginx proxies `/api`), so CORS is not configured.
- Rate limiting (`AddRateLimiter`) on login and registration.
- Every user-owned entity has a `UserId`. A global EF Core query filter restricts all queries to the current user.

Access control

- Two Identity roles: `Admin` and `User`. Registration always creates a `User`. The first `Admin` is seeded from configuration.
- Every endpoint requires authentication by default (fallback authorization policy). Anonymous endpoints (login, registration) opt out explicitly.
- `User` sees and modifies only entities that belong to them. This is enforced by the global query filter on `UserId`, which is bypassed when the current user is an `Admin`. Access to someone else's entity returns `404`.
- The `users` table and its endpoints are available to `Admin` only (`[Authorize(Roles = "Admin")]`).
- `Admin` has access to everything.
- Authorization is checked on the backend only. The frontend may hide UI by role for convenience.

Deletion

- There is no single rule for soft delete versus hard delete. It is decided per entity.
- By default prefer cascade hard delete. Avoid an `isDeleted` flag where possible.

Validation

- All input is validated on the backend. Frontend checks are only for convenience.
- FluentValidation: one validator class per input DTO.
- Uniqueness is additionally enforced by unique database indexes.

Technical fields

- Every table has the mandatory technical fields `created_at`, `updated_at`, `created_by` and `updated_by`.
- `created_by` and `updated_by` hold the id of the user who performed the action.

Time

- The backend always works with time in UTC only: it stores, compares and returns it in UTC. Conversion to a local time zone is the client's responsibility.
- Exception: a stat's (event's) `startAt`/`endAt` are local "wall clock" date-times with no timezone attached, stored as `timestamp without time zone` and serialized as `yyyy-MM-ddTHH:mm`. They are never converted or compared against UTC. Audit fields on stats and stat categories stay in UTC like everywhere else.
