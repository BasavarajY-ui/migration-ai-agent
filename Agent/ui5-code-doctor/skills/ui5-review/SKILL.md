---
name: ui5-review
description: Review SAPUI5/Fiori code with the UI5 Code Doctor agent and, after the developer approves, apply the selected fixes. Use when the user runs /ui5-review or asks to review, audit, health-check or find bugs in a UI5/Fiori file, app, or the files changed on a branch.
argument-hint: <file|folder|changed> [quick|full|security|perf|odata|a11y|upgrade <version>]
---

# /ui5-review

Arguments: `$ARGUMENTS`

## 1. Resolve the target and mode

- First argument = target:
  - a file or folder path → review that.
  - `changed` → run `git diff --name-only <base>...HEAD` (base = `main`, else `master`, else ask) plus `git diff --name-only` for uncommitted work; keep only `*.js`, `*.ts`, `*.xml`, `*.json`, `*.properties` under a `webapp/` folder. Nothing left → say so and stop.
  - missing → if the current folder (or one subfolder) contains `webapp/manifest.json`, use that app; otherwise ask which file or app to review.
- Second argument = mode (`quick`, `full`, `security`, `perf`, `odata`, `a11y`, `upgrade <version>`); default `full`.

## 2. Gather inputs for the agent

- **Team standards**: this skill's `references/team-standards.md` (absolute path from this skill's base directory). Also note whether the target repo has `.ui5-code-doctor/team-standards.md`.
- **Linter (optional, recommended)**: if the app's `node_modules/.bin` contains `ui5lint`, run `npx --no-install ui5lint` in the app folder and capture the output. If it isn't installed, don't install it - mention in the final message that adding `@ui5/linter` as a devDependency improves accuracy.

## 3. Run the review

Launch the `ui5-code-doctor` agent (shown as `ui5-code-doctor:ui5-code-doctor` when installed as a plugin) with a prompt containing: the target (absolute paths; for `changed`, the file list plus the app root for context), the mode, the team-standards path(s), and the linter output if any.

Show the agent's report to the user as-is (it is the deliverable). Don't add findings of your own to it.

## 4. Apply fixes - only after approval

End with: *"Reply with the finding numbers to apply (e.g. `apply 1 3 5`, or `apply all safe`). Nothing is changed until you do."*

When the user approves:
1. Apply only the approved findings, using Edit with the agent's corrected snippets, adapted to the exact current code. Keep each change minimal; don't refactor around it.
2. Skip any finding marked "safe to auto-apply: no" unless the user explicitly named it; explain what manual decision it needs.
3. After editing, re-check: re-run `ui5lint` if available, and if the workspace has its own validator (e.g. `tools/validate-ui5-app.js`), run it.
4. Report per finding: applied / skipped (why) / needs manual work, and list the files changed.

Never commit or push.
