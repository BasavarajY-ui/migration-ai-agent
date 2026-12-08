# __APP_TITLE__ - Architecture

## Project layout
```
webapp/
  Component.js, manifest.json, index.html
  controller/   BaseController.js + one controller per view
  view/         App.view.xml (root, sapUiSizeCompact) + one view per screen
  fragment/     dialogs, loaded lazily via BaseController
  model/        models.js, formatter.js, [AppState.js], [Storage.js], [Device.js]
  localService/ <AppName>MockDataService.js + mockdata/*.json
  i18n/         i18n.properties (English base)
  css/style.css (app prefix: __CSS_PREFIX__)
```

## Models
| Model | Type | Scope | Holds | Source equivalent |
|---|---|---|---|---|

## Routing
| Route | Pattern | Target view | viewLevel |
|---|---|---|---|

## Controller responsibilities
<!-- One line per controller: what it owns, which service functions it calls. Shared flows on BaseController; pure business rules in AppState. -->

## Layout notes
<!-- Page type per screen (sap.m.Page vs DynamicPage and why), page-level sapUiResponsiveContentPadding, any alignment fixes applied. -->
