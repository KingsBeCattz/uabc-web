# Agent Instructions — UABC App

These instructions apply to any coding agent working on this repository. The settings in this directory describe shared preferences; each agent must use its own supported configuration to apply them.

## Git Identity

- GitHub username: **diaaney**.
- Use Diane's Git identity for commits and other Git operations. Never use an agent or service account as the author.
- Before pushing, confirm that the remote and configured user correspond to diaaney.

## Conventional Commits

All commits must follow the format:

```
<type>(<scope>): <short description>
```

Use a lowercase type and a short lowercase scope that names the part of the project being changed. Write the description in English and lowercase. Do not use emojis in commit messages.

Common types: `feat` for compatible features, `fix` for bug fixes, `docs` for documentation, `style` for formatting or visual refinements, `refactor` for internal code changes, `test` for tests, `chore` for maintenance, `perf` for performance, `ci` for automation, and `revert` for reversions.

### Examples

```
feat(feed): show recent updates
fix(auth): handle expired tokens
docs(readme): explain local setup
```

## General Git Rules

- Never add an agent, model, or service as a co-author unless Diane explicitly asks.
- Never push without explicit confirmation from Diane. Wait for her to say "pushea" or equivalent before running `git push`.
- Every user prompt that requests changes must result in at least one commit before the task is considered complete.
- Make separate commits for distinct changes or logical units of work within the same prompt; there is no limit on the number of commits per prompt.
- Create these commits without waiting for confirmation.
- Never use `--no-verify` to skip hooks.
- Never force push to `main` or `master`.
- Create new commits instead of amending already published commits.
- Prefer staging specific files over `git add -A`.

## Semantic Versioning

- UABC.app uses `MAJOR.MINOR.PATCH` (SemVer). The current version is declared in `web/package.json`; keep `web/package-lock.json` in sync. The version shown in the app must come from that package version, never from a second hard-coded value.
- Bump the version in every commit. Choose the highest applicable change: `MAJOR` for incompatible changes, `MINOR` for backward-compatible features, and `PATCH` for compatible fixes, visual refinements, documentation, and maintenance. Reset lower numbers to zero when bumping a higher number. Apply these rules while the major version is `0` as well.
- When a prompt produces more than one commit, bump the version separately in each commit. A user-requested version takes precedence; this adoption starts at `0.1.1` and does not rewrite earlier commits.
- Include the version change in the same commit as the work it describes. Do not create a version-only commit or tag unless Diane asks for one.

## Crediting issue reporters

When Diane asks to credit a user for a fix, put the credit in the fix commit body so the app's recent updates can show it without a follow-up commit. Look up the user's current handle and ID before committing, then add these two trailers after a blank line:

```
Reported-by: @handle
Reporter-User-Id: user-uuid
```

Do not use `Co-authored-by` for issue reports. If a fix was already pushed, make a new commit as required; never amend a published commit.
Use `Changelog: skip` in a commit body for internal release plumbing that should not appear in the app's recent updates.

## Shared Preferences

- Preserve local accounts and sessions across prompts and server restarts. Clear local test accounts only when Diane explicitly requests it. Never remove the shared demo account or accounts from a remote database. If the target account is ambiguous, identify it before deleting.

- Use high reasoning effort when the agent supports an effort setting.
- Use the latest update channel when the agent supports update channels.
- Use the optional capabilities listed in `settings.json` only when they are available in the current agent's environment.

## Interface design

- For layout, spacing, sizing, or visual polish, read `.agents/skills/unslop/SKILL.md` and its `references/tokens.md` before editing the interface.
- Preserve the product's existing visual decisions and apply the spacing guidance to the requested scope.
- Source: [unslop by Damir Sokolovsky](https://github.com/heydamir/unslop), CC BY 4.0.
