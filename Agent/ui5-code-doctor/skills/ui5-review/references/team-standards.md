# Team UI5 standards

Extra rules the UI5 Code Doctor checks on top of SAP's own guidelines. Edit this file to match your team; each rule has an id the report cites as `Team rule: <id>`.

A project can add or override rules with its own `.ui5-code-doctor/team-standards.md` at the repo root.

## Structure
- **TS-01** Every controller extends a shared `BaseController` that provides `getRouter()`, `getModel(name)`, `setModel(model, name)` and `getResourceBundle()`.
- **TS-02** Backend/data access lives in a service module (e.g. `webapp/service/*.js`), not directly in controllers.
- **TS-03** Formatters live in `webapp/model/formatter.js` and are pure functions (no model writes, no backend calls).

## Models and data
- **TS-10** All OData and default models are declared in `manifest.json`; none are created with a hard-coded URL in code.
- **TS-11** JSON models used for lists or value helps that may exceed 100 entries call `setSizeLimit`.
- **TS-12** View state (busy, editable, visible) goes in a separate JSON view model (e.g. `view` or `app`), not in the business data model.

## UI
- **TS-20** The root view sets the compact density class (`sapUiSizeCompact`) or uses `contentDensities` correctly.
- **TS-21** Screens are responsive: no fixed pixel widths on containers; `sap.m.Table` columns use `minScreenWidth`/`demandPopin`.
- **TS-22** All user-visible text comes from i18n; English is the base `i18n.properties`.
- **TS-23** Icon-only buttons have a `tooltip`.

## Errors and messages
- **TS-30** Every async call has a failure path that resets busy state and shows a user-facing message.
- **TS-31** Success → `MessageToast`; errors needing acknowledgement → `MessageBox.error`; never `alert()`.

## Hygiene
- **TS-40** No `console.log` left in committed code (use `sap/base/Log`).
- **TS-41** No `jQuery.sap.*`, no sync loading, no global `sap.*` access without an AMD import.
- **TS-42** Event handlers start with `on`; private helpers start with `_`.
