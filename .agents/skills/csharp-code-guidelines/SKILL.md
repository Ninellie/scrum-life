---
name: local-docker-build
description: When writing or editing C#
user-invocable: false
---

- Follow the [Google C# Style Guide](https://google.github.io/styleguide/csharpguide.html) for anything not covered by more specific rules.
- Always write the `public` keyword explicitly, even where it could be omitted.
- Use comments sparingly. Prefer self-documenting names; comment only when intent cannot be expressed through naming.
- Do not use the `sealed` modifier. Never use it.
- Put opening braces `{` on their own line, except for lambdas and short constructors.
- Always use braces `{}` for loops, conditionals, and other control flow, except a short single-line `return` (e.g. `if (!isValid) return;`).
- Avoid deep nesting. Prefer inverted conditions with early `continue` or `return` so the main logic stays at one indentation level.