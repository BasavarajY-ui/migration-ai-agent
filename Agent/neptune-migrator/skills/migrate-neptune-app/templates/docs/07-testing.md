# __APP_TITLE__ - Testing

## Run locally
```bash
npm install
npm start            # ui5 serve, opens index.html
```

## Static validation
`node <neptune-migrator>/skills/migrate-neptune-app/tools/validate-ui5-app.js .` → result: <n> errors, <n> warnings (list accepted warnings and why).

## Scripted browser pass
| Flow | Desktop (1440px) | Phone (390px) | Notes |
|---|---|---|---|

Checked on every page: zero uncaught exceptions · `scrollWidth <= innerWidth` · a visible way back on every non-start page.

## Reviewer verdict
`ui5-migration-reviewer`: READY / NOT READY (<n> blockers, <n> majors) - date.

## Code review (UI5 Code Doctor)
`ui5-code-doctor` (mode full) - date: <c> Critical, <h> High, <m> Medium, <l> Low (<x> confirmed, <y> potential).

| # | Severity | Confirmed/Potential | File:line | Issue | Status (fixed / open / by design - why) |
|---|---|---|---|---|---|

## Not yet tested
<!-- e.g. real backend, on-device scanning, launchpad integration. -->

## Suggested next testing investment
<!-- e.g. OPA5 journeys for the main flow, QUnit for AppState business rules. -->
