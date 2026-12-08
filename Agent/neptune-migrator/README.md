# Neptune Migrator - Neptune DXP → SAPUI5 / Fiori migration agent

A Claude Code plugin that turns a **Neptune DXP application export** into a **standards-compliant SAPUI5 freestyle app** (and, on request, a matching **native SAP MDK mobile app**), with documentation, validation and review built in.

## Why

Many SAP customers are moving Neptune DXP apps to SAP BTP / Fiori. Done by hand, each app means re-reading hundreds of controls and scripts, re-building screens, and re-discovering the same UI5 pitfalls. This agent packages the team's migration method - a playbook built from real migrations, a parser, a validator and a reviewer - so every migration:

- **is faster**: analysis, scaffolding, screens, mock data and docs are generated in one run;
- **looks the same**: one set of Fiori design standards (compact, responsive desktop + phone, house conventions);
- **keeps the business logic**: Neptune scripts are ported verbatim-first; every drop or change is documented;
- **is checked before hand-over**: a static validator plus an independent reviewer agent gate the result.

## What it does

| Command | Purpose | Output |
|---|---|---|
| `/assess-neptune-app <export.xml \| folder>` | Size and plan before migrating (read-only) | Complexity, risks, effort range per app; portfolio table and migration order for a folder |
| `/migrate-neptune-app <export.xml> [with-mdk\|mdk-only]` | Full migration | `output-target/<app>/` SAPUI5 app + 7 docs. The MDK app (`mobile/<app>/` + zip) is built **only** with `with-mdk`, or with `mdk-only` for an already-migrated app |

### Migration pipeline

```
Neptune XML export
   │  1. Parse        neptune-parse.js → control tree, verbatim scripts, AJAX list, migration flags
   │  2. Analyse      neptune-analyst agents in parallel for large apps (one per page/dialog)
   │  3. Build        SAPUI5 app from the starter kit, per the playbook (mock data, i18n, docs)
   │  4. Validate     validate-ui5-app.js (syntax + design lint) + browser pass at desktop/phone width
   │  5. Review       ui5-migration-reviewer agent → fix blockers/majors → READY
   │  6. MDK app      only with `with-mdk` / `mdk-only`: MDK app mirroring the web app's logic → BAS-ready zip
   │  7. Code review  ui5-code-doctor agent (final step, every migration) → confirmed Critical/High fixed, rest listed
   ▼
SAPUI5 web app + docs + report (summary, checks, code review, time taken)
```

### What's inside

```
neptune-migrator/
├── .claude-plugin/plugin.json
├── agents/
│   ├── neptune-analyst.md            # read-only analysis of one slice of a large export
│   └── ui5-migration-reviewer.md     # pre-delivery review against the playbook
└── skills/
    ├── assess-neptune-app/SKILL.md   # /assess-neptune-app
    └── migrate-neptune-app/
        ├── SKILL.md                  # /migrate-neptune-app (the orchestrator)
        ├── references/
        │   ├── MIGRATION-PLAYBOOK.md # Neptune → SAPUI5 standard: mappings, design rules, lessons
        │   └── MDK-APP-PLAYBOOK.md   # SAPUI5 → MDK standard: architecture, platform gotchas
        ├── tools/
        │   ├── neptune-parse.js      # export → screen tree + flags (Node, no dependencies)
        │   └── validate-ui5-app.js   # syntax + playbook lint (Node, no dependencies)
        └── templates/                # webapp skeleton, package.json, ui5.yaml, 7 doc templates
```

## Install

Requires Claude Code (CLI or VS Code extension) and Node.js. Install the `ui5-code-doctor` plugin from the same marketplace as well, because the migration ends with its code review (`/plugin install ui5-code-doctor@ui5-agents`). For the browser check: `@ui5/cli` and Playwright (optional - the agent says when it couldn't run it).

```
/plugin marketplace add <git-url-of-the-ui5-agents-repo>
/plugin install neptune-migrator@ui5-agents
/plugin install ui5-code-doctor@ui5-agents
```

Local try-out without installing: `claude --plugin-dir ./Agent/neptune-migrator`.

## Set up a project (once per repo)

Optional `.neptune-migrator.json` at the repo root:

```json
{
  "namespace": "com.tarento.fiori",
  "inputDir": "input-source",
  "outputDir": "output-target",
  "mobileDir": "mobile",
  "ui5Version": "1.120.50"
}
```

Without it the agent uses these defaults and writes the file for you. Each app gets the id `<namespace>.<app slug without dashes>`; for example, `STORE_TRANSFER_MULTIPLE` becomes `com.tarento.fiori.storetransfermultiple`. Set `namespace` only to use something other than `com.tarento.fiori`.

## Use

```
/assess-neptune-app input-source/                        # size and plan all exports
/migrate-neptune-app input-source/my_app.xml             # web app only (default)
/migrate-neptune-app input-source/my_app.xml with-mdk    # web app + MDK app
/migrate-neptune-app input-source/my_app.xml mdk-only    # MDK app for an already-migrated web app
```

Or just attach the export and say *"migrate this Neptune app"*.

After the run, open the app (`cd output-target/<app> && npm install && npm start`) and ask for tweaks by pointing at what looks wrong.

## Scope and limits

- **Mock data first.** The migrated app runs on local mock data shaped like the original AJAX calls. Wiring the real OData service needs environment details the export doesn't have (service path, destination, `$metadata`); each app's `docs/05-mock-data-to-odata.md` is the checklist for that step.
- **Developer in the loop.** The agent does the bulk of the work; a developer reviews the result, runs it, and accepts it. Expect follow-up tweaks, especially for complex custom scripts.
- **Native-only features** (Cordova scanner, native audio) are replaced with browser equivalents or documented as dropped.
- **Effort estimates** from `/assess-neptune-app` are starting ranges; calibrate them against the team's real migrations.

## Improving it

The playbooks are the agent's memory. When a migration teaches something new, add it to `references/MIGRATION-PLAYBOOK.md` (and, if it can be checked statically, to `tools/validate-ui5-app.js`), bump `version` in `.claude-plugin/plugin.json`, and push - every team member gets it with `/plugin marketplace update ui5-agents`.
