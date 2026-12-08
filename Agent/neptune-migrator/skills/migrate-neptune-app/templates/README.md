# Starter kit for a migrated app

Not runnable by itself: copy it into `output-target/<app-slug>/` and fill it in. Read `../references/MIGRATION-PLAYBOOK.md` first - it explains why each file looks the way it does.

## Copy steps (from the project repo root; `<skill>` = this skill's folder)

```bash
mkdir -p output-target/<app-slug>
cp -r <skill>/templates/webapp-skeleton output-target/<app-slug>/webapp
cp    <skill>/templates/package.json <skill>/templates/ui5.yaml <skill>/templates/.gitignore output-target/<app-slug>/
cp -r <skill>/templates/docs output-target/<app-slug>/docs
```

Then replace every token below across the copied folder.

## Tokens

| Token | Meaning | Example |
|---|---|---|
| `__APP_ID_DOTTED__` | `<namespace>.<slug without dashes>` - `sap.app.id`, view/controller names | `com.tarento.fiori.goodsissue` |
| `__APP_ID_SLASHED__` | same, slash form - inside `sap.ui.define` dependency arrays | `com/tarento/fiori/goodsissue` |
| `__APP_ID_CAMEL__` | camelCase id - root component id and `localStorage` prefix | `goodsIssue` |
| `__APP_TITLE__` | app title (English) | `Goods Issue` |
| `__APP_DESCRIPTION__` | one-line description | `Post goods issues for scanned items` |
| `__APP_ICON__` | `sap-icon://` name without prefix | `shipping-status` |
| `__ACH_COMPONENT__` | the Neptune `DEVCLASS` | `ZMYAPP` |
| `__KEYWORD_1__`, `__KEYWORD_2__` | search keywords | `goods`, `issue` |
| `__MAIN_ROUTE_NAME__` | route/target name of the start screen | `items` |
| `__MainScreen__` | start view file name without `.view.xml` | `Items` |
| `__CSS_PREFIX__` | 2-4 letter app CSS prefix | `gi` |
| `__MODEL_NAME__`, `__modelName__` | `model/Storage.js` KEYS entries, one per cached model | - |
| `__NEPTUNE_APPLID__`, `__SOURCE_FILE__`, `__UI5_VERSION__` | used in `docs/` | - |

`<namespace>` and the UI5 version come from the project's `.neptune-migrator.json`. The defaults are namespace `com.tarento.fiori` and UI5 1.120.50; never ask the user for the namespace. If you change the UI5 version, update **every** place it appears: `index.html`, `ui5.yaml`, and `ui5-local.yaml` if Fiori tools added one (the validator checks that they match), and check the patch really exists at https://ui5.sap.com/version.json.

## What's already done
- `view/App.view.xml` carries `class="sapUiSizeCompact"` - leave it.
- `controller/BaseController.js` - shared helpers; extend it with `showBusy`/`hideBusy`, `showMessage`/`clearMessage`, `loadDialog` per the playbook's house conventions.
- `model/Storage.js` - `localStorage` helper for Neptune IndexedDB-cached models.
- `localService/MockDataService.template.js` - the mock-service pattern; rename and fill.
- `css/style.css` - the two DynamicPage alignment classes; delete them if the app doesn't use `sap.f.DynamicPage`.
- `docs/` - the seven-document set with headings and tables to fill.

## What you build per app
Views/controllers per screen, fragments, the mock service + `mockdata/*.json`, `i18n.properties`, and the filled-in docs.
