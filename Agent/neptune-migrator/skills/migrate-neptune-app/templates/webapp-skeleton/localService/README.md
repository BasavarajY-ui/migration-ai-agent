# localService/

This is where the app-specific mock data layer goes - there is no generic template for it because its shape is entirely driven by what the Neptune source actually reads/writes. Build here:

- `<AppName>MockDataService.js` - one `Promise`-returning function per original Neptune AJAX action (see `references/MIGRATION-PLAYBOOK.md` → "Mock data layer"). Start from `MockDataService.template.js` in this folder (module shape, `sap.ui.require.toUrl(...)` + `fetch(...)` loading, simulated latency): rename it to `<AppName>MockDataService.js`, replace the example functions with one per Neptune AJAX action, then delete the template.
- `mockdata/*.json` - one file per master-data concept, field names taken verbatim from the source scripts.
- `mockdata/seed<Something>.json` (only if the app has a working-list-style table) - a handful of realistic rows, loaded once on first run so Save/Delete-style actions can be tested immediately.

Delete this file once real content exists here.
