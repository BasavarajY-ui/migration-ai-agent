# Answer key - samples/buggy-app

Bugs planted on purpose to measure the UI5 Code Doctor. Keep this file **outside** `buggy-app/` so the agent doesn't read it during a review.

Score a run: count how many of these the report finds (recall) and how many of its findings are wrong (false positives). Target for the POC: ≥ 80 % found, ≤ 2 false positives.

| # | File | Planted issue | Expected severity |
|---|---|---|---|
| 1 | controller/Main.controller.js | `sap.ui.define` params swapped: `MessageBox, MessageToast` vs import order `MessageToast, MessageBox` → `MessageToast.show` calls MessageBox | Critical/High |
| 2 | controller/Main.controller.js | ODataModel imported but not in factory params; created via global `sap.ui.model.odata.v2.ODataModel` | Medium |
| 3 | controller/Main.controller.js | OData model created in code with hard-coded backend host instead of manifest `dataSources` | High |
| 4 | controller/Main.controller.js | `onRefresh` success callback is a plain `function` → `this` is undefined (crash) | Critical/High |
| 5 | controller/Main.controller.js | `onRefresh` has no `error` handler → busy indicator never reset on failure | High |
| 6 | controller/Main.controller.js | `onDelete` referenced in view but not implemented in controller | High |
| 7 | controller/Main.controller.js | `sap.ui.xmlfragment` deprecated; dialog created on every row press → duplicate-id error on second edit | High |
| 8 | controller/Main.controller.js | `this.byId("amountInput")` / `noteInput` - fragment loaded without view id prefix, so `byId` returns undefined | Critical/High |
| 9 | controller/Main.controller.js | `parseFloat(sAmount) == "0"` loose equality / localized-number parsing | Low/Medium |
| 10 | controller/Main.controller.js | `alert()` instead of `MessageBox` | Medium |
| 11 | controller/Main.controller.js | `core:HTML` `setContent` with unsanitized user note → XSS | Critical |
| 12 | controller/Main.controller.js | `eval` | High/Critical |
| 13 | controller/Main.controller.js | `console.log` left in | Low |
| 14 | controller/Main.controller.js | `jQuery.sap.log` deprecated → `sap/base/Log` | Medium |
| 15 | controller/Main.controller.js | `window` resize listener never removed (no `onExit`) → leak; also fixed-pixel width manipulation | Medium |
| 16 | view/Main.view.xml | Table `items="{/orders}"` missing `orders>` model prefix → table empty | Critical/High |
| 17 | Component.js | 250 orders in JSONModel without `setSizeLimit` → only 100 rows shown | Medium/High |
| 18 | manifest.json | `rootView` missing `"async": true`; no `IAsyncContentCreation` | Medium |
| 19 | index.html | bootstrap missing `data-sap-ui-async="true"` | Medium |
| 20 | view/Main.view.xml | hard-coded texts (column headers, "Delete") not in i18n | Low |
| 21 | view/Main.view.xml | icon-only refresh button without `tooltip` | Low |
| 22 | view/Main.view.xml | SearchField fixed `width="400px"`; table without `minScreenWidth`/`demandPopin` (not responsive) | Low/Medium |
| 23 | view/Main.view.xml | no `sapUiSizeCompact` / no `contentDensities` in manifest | Low |
| 24 | manifest.json | `_version` 1.12.0 is old for UI5 1.120 | Low |
| 25 | view/EditDialog.fragment.xml | Labels not linked to inputs (`labelFor`) | Low |
| 26 | Component.js | no router / no BaseController (team rules TS-01) | Low |
