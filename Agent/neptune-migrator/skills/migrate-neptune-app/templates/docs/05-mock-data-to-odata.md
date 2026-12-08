# __APP_TITLE__ - Swapping mock data for real OData

This is a separate, later step - not part of the migration. It needs environment details the Neptune export doesn't contain.

## What you need first
- OData service path and version (V2/V4), and its `$metadata`
- BTP destination name (and Cloud Connector setup, if on-premise)
- Entity sets / function imports that replace each Neptune AJAX action (table below)

## Mapping
| Mock service function | OData operation (entity set / function import) | Field-name mapping notes |
|---|---|---|

## Steps
1. Declare the service in `manifest.json` `sap.app.dataSources` + a named model (e.g. `mainService`) - never a hard-coded URL in code.
2. Add `model/<AppName>ODataService.js` with the **same function names and return shapes** as the mock service; `init(this.getOwnerComponent().getModel("mainService"))`; wait for `metadataLoaded`/`metadataFailed` with a timeout.
3. Map field naming at the service boundary (PascalCase vs ALL_CAPS; `Edm.Decimal` travels as a string).
4. Handle backends that stop at 100 rows (`$top`/`$skip` paging).
5. Switch controllers from the mock service to the OData service (one import per controller).
6. Configure `ui5.yaml` / `xs-app.json` routes for the destination; keep a destination-free `ui5-local-preview.yaml` for offline runs.
7. Update `07-testing.md` - mock-era results no longer apply.
