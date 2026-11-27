---
name: git-guidelines
description: Controls commit style and the scope of Git commands accessible to the agent. It is activated when working with Git, such as when creating commits or branches.
user-invocable: true
---

# Commits

## Subject and body

* NEVER include commit details in the subject.
* ALWAYS keep the subject short.
* ALWAYS include commit details and explanations in the body.
* ALWAYS leave the body empty if the commit is small.
* ALWAYS use only English language for commits

## Subject prefix

A commit message ALWAYS begins with a prefix and a short description.

- [Add] new functionality or assets
- [Update] changes to existing behavior or content; not a completely new feature
- [Refactor] code structure changed, behavior remains the same
- [Remove] files or functionality removed
- [Fix] bug fix

## What to include

By default, include all currently modified files in the branch in the commit.
Do not split commits into multiple parts, and do not filter the files to include only those relevant to the request—unless the user has explicitly asked for this.

## No secrets in commits

Before committing, check whether any secrets (such as `.env` files, credentials, etc.) are included.
If any secrets are found among the files slated for the commit, you must stop and abort the commit process.
Inform the user as follows: "The commit contains secrets. It cannot be committed in this state."

# Permissions for using Git commands

NEVER perform a `git commit` unless the user has explicitly requested it.
NEVER execute `git push`, `git pull`, `git fetch`, `git merge`, `git rebase`, `git cherry-pick`, or any other commands that read from/write to a remote repository or rewrite history—even if the user has explicitly requested it.
NEVER attempt to modify an existing commit on your own.

