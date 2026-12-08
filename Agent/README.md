# UI5 Agents

A small Claude Code plugin marketplace for SAPUI5/Fiori work. It contains two plugins:

| Plugin | What it does |
|---|---|
| [`neptune-migrator`](neptune-migrator/) | Assesses Neptune DXP exports and migrates them into a responsive SAPUI5 freestyle app (and, only when asked, a native SAP MDK app), with mock data, docs, validation, an independent review and a final UI5 Code Doctor code review. Uses the namespace `com.tarento.fiori` by default. Install `ui5-code-doctor` too, because the migration ends with its review. See [its README](neptune-migrator/README.md). |
| [`ui5-code-doctor`](ui5-code-doctor/) | Reviews SAPUI5/Fiori code for bugs, binding/OData issues, performance, security, accessibility, deprecated APIs and SAP best practice. Proposes fixes with code snippets and applies them only after you approve. |

## Folder layout

```
Agent/
├── .claude-plugin/marketplace.json        # makes this folder an installable marketplace
├── README.md                              # this file
├── neptune-migrator/                      # migration plugin (see its own README)
└── ui5-code-doctor/                       # code-review plugin
    ├── .claude-plugin/plugin.json         # plugin name + version
    ├── agents/ui5-code-doctor.md          # the reviewer agent (read-only)
    ├── skills/ui5-review/
    │   ├── SKILL.md                       # /ui5-review command: review → approve → apply fixes
    │   └── references/team-standards.md   # team rules (edit these)
    └── samples/
        ├── buggy-app/                     # small UI5 app with planted bugs
        └── EXPECTED-FINDINGS.md           # answer key for scoring the agent
```

## Install

Requires Claude Code (CLI or the VS Code extension).

**Try it without installing** (from the folder that contains `Agent/`):

```
claude --plugin-dir ./Agent/ui5-code-doctor
```

**Install it** (in a Claude Code session):

```
/plugin marketplace add ./Agent
/plugin install neptune-migrator@ui5-agents
/plugin install ui5-code-doctor@ui5-agents
```

**Share with the team:** push `Agent/` to its own git repo, then each developer runs:

```
/plugin marketplace add <git-url-of-that-repo>
/plugin install neptune-migrator@ui5-agents
/plugin install ui5-code-doctor@ui5-agents
```

To ship an update, bump `version` in the plugin's `.claude-plugin/plugin.json` and push. Developers then run both commands below and restart Claude Code (or reload the VS Code window):

```
/plugin marketplace update ui5-agents
/plugin update neptune-migrator@ui5-agents
```

The marketplace update only refreshes the listing; `plugin update` refreshes the installed copy.

## Use

```
/ui5-review webapp/controller/Detail.controller.js          # one file
/ui5-review path/to/app                                     # whole app (full review)
/ui5-review path/to/app quick                               # Critical + High only
/ui5-review path/to/app security                            # focus: security | perf | odata | a11y
/ui5-review path/to/app upgrade 1.136                       # what breaks moving to a newer UI5
/ui5-review changed                                         # only files changed on this branch
```

Or just ask: *"Use ui5-code-doctor to review this controller."*

**Flow:**
1. You get a report: each finding has a severity, Confirmed/Potential, file:line, root cause, original and corrected code.
2. You reply `apply 1 3 5` (or `apply all safe`).
3. The fixes are applied as diffs you can see, and the checks are re-run.

Nothing is changed before step 2, and nothing is committed.

**Better accuracy:** add SAP's linter to the app (`npm i -D @ui5/linter`); `/ui5-review` runs it automatically when it's installed.

## Customize

- **Team rules:** edit `ui5-code-doctor/skills/ui5-review/references/team-standards.md`. Each rule has an id (`TS-xx`) that findings cite.
- **Per-project rules:** add `.ui5-code-doctor/team-standards.md` at the root of an app repo; it adds to or overrides the team rules for that repo.
- **Checks:** the checklist lives in `ui5-code-doctor/agents/ui5-code-doctor.md`.

## Measure it (POC)

Run `/ui5-review Agent/ui5-code-doctor/samples/buggy-app` and score the report against `samples/EXPECTED-FINDINGS.md`:
- **Recall:** planted issues found ÷ 26 (target ≥ 80 %).
- **False positives:** findings that are wrong (target ≤ 2).

Then repeat on 2-3 real apps the team has already reviewed and compare with what the humans found.

## Limits

- Static review only: it reads code; it doesn't run the app or call the backend. Data/backend-dependent issues are marked **Potential**.
- It can be wrong. A developer checks each finding before approving it.
- It doesn't judge business rules it can't see.
