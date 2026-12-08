# Neptune → SAPUI5 Migration Playbook

This is the standard for every Neptune DXP → SAPUI5 freestyle migration done with the `neptune-migrator` plugin. It captures the structure, design conventions, and validation steps established across the first real migrations (referred to below as **reference app A** - a single-screen app, **reference app B** - a 9-screen/14-dialog app, **reference app C** - a tree-table app, and **reference app D** - a single-page scanner/stock-transfer app with 4 dialogs, migrated alongside a SAP Fiori tools setup), so every migration looks, feels, and is built the same way. Update it (in the plugin repo) whenever a migration teaches something worth standardizing further.

**Path conventions in this file:**
- `<skill>` = the `migrate-neptune-app` skill folder of this plugin (it contains `tools/`, `templates/` and `references/`).
- `input-source/`, `output-target/`, `mobile/` = the default project folders; a project can override them and the namespace in `.neptune-migrator.json` at its repo root (see the plugin README). Read them as "the configured input/output/mobile folder".
- `docs/0x-*.md` = the migrated app's own documentation folder (`output-target/<slug>/docs/`).

## Project layout

```
<repo>/                                  <- one repo, many apps
  .neptune-migrator.json                 <- optional settings (namespace, folders, UI5 version)
  input-source/
    <first_app>.xml                      <- one Neptune export per file
    <next_app>.xml
  output-target/
    <app-slug>/                          <- one self-contained SAPUI5 project per app
      package.json, ui5.yaml, webapp/, docs/
  mobile/
    <app-slug>/                          <- matching MDK app (Phase 2, only when requested), same slug
```

Each folder under `output-target/` is a fully independent SAPUI5 freestyle project - its own `package.json`, `ui5.yaml`, `webapp/`, and `docs/`. Nothing is shared between app folders, so any of them can be split into its own git repository or BAS dev space later with zero rework. Name each folder with a short kebab-case slug derived from the Neptune `APPLID` (e.g. `MY_NEPTUNE_APP` → `my-neptune-app`).

## Adding a new app to migrate

1. Put the Neptune export XML into `input-source/<new_app>.xml` (ask for it if it's not already there - it's the ABAP transport / `asx:abap` export of the Neptune Designer application, not a screenshot or a written description).
2. Ask for the migration with the file path, e.g. *"/migrate-neptune-app input-source/<new_app>.xml"*. No other setup is required - the plugin brings its own tools and templates.
3. The migration will:
   - Parse the XML's `IT_CONTENT`/`IT_ATTRIBUTES`/`IT_BINDING`/`IT_EVENT_SCRIPT`/`IT_SCRIPT`/`IT_MODEL`/`IT_LANGUAGE`/`IT_CSS_*` tables into a readable control tree with `node <skill>/tools/neptune-parse.js input-source/<new_app>.xml` (see "Tooling" below) - read its `summary.md` migration flags first.
   - Build a new project under `output-target/<slug>/` starting from `<skill>/templates/webapp-skeleton/` and following every convention in this playbook.
   - Generate local mock data reflecting the fields actually used in that app's scripts/bindings, plus a small seed dataset for any working-list-style table so Save/Delete-type actions can be tested immediately.
   - Write the same seven-document doc set under `output-target/<slug>/docs/` (see "Documentation set" below).
   - Validate with `node <skill>/tools/validate-ui5-app.js output-target/<slug>` (zero errors), then run the app locally with `ui5 serve`, exercising the main user flows with a scripted browser check before calling it done.
   - Have the `ui5-migration-reviewer` agent (bundled with this plugin) review the result against this playbook before presenting it.
4. Review the result: run it, look at it, ask for alignment/design/data tweaks by pointing at what looks wrong - the fixes below are exactly the kind of thing that gets applied again.

## Tooling

Saved scripts, so each migration stops re-writing them from scratch. Both are dependency-free Node scripts; run them from the project's repo root.

| Script | When | What it does |
|---|---|---|
| `<skill>/tools/neptune-parse.js <export.xml> [outDir]` | Step 1 of every migration | Writes `input-source/.analysis/<app>/`: every `IT_*` table as JSON, `screen-tree.txt` (indented control tree with attributes, bindings, models and **verbatim** event scripts), `scripts/*.js` (each global script verbatim), and `summary.md` - control counts, the `UI5_F` decision, pages/dialogs with their `screen-tree.txt` line ranges (for splitting analysis across `neptune-analyst` agents), every AJAX action, and "migration flags" (legacy tables, DISABLED controls, `debugger;`-only scripts, IndexedDB cache attributes, Cordova APIs, `setTimeout`, global `z.*`) each pointing at the rule in this playbook that handles it. |
| `<skill>/tools/validate-ui5-app.js <app folder>` | After building, and after every fix | JSON/JS/XML syntax, plus a lint of the "never do this" rules in this playbook: compact density on the root view, `showHeader="false"`/`showNavButton` with `customHeader`, `sapUiResponsiveMargin` on a Panel, regex literals in expression bindings, bound `class`/`style`, `visible="{HAS_CHILDREN}"`, unprefixed bindings in named-model row templates, wide tables without `demandPopin`, missing i18n keys (views and `getText`) and unused ones, event handlers named in XML but missing from every controller, leftover `debugger`, controllers reading mock JSON directly, real OData data sources during migration, and the seven-document doc set. It also flags:<br>• docs that still hold template tokens, hint comments or "filled in later" stubs;<br>• `package.json` scripts that open missing files, use missing configs or call tools that aren't installed;<br>• a UI5 version that differs between `index.html` and the `ui5*.yaml` files, or an `x.y.0` pin;<br>• a single-language i18n bundle without `supportedLocales`.<br>Exit code 1 on any error. |

When a new bug is found during a migration, add it to this playbook **and**, if it can be detected statically, as a rule in `<skill>/tools/validate-ui5-app.js` - that's what keeps it from coming back.

The validator is not a substitute for the browser pass: stale hidden pages in the DOM, off-screen overflow, blank cells and missing back buttons only show up rendered.

## Design standards (apply to every app)

These are not proposals to re-decide per app - they are the baseline every migration should already have applied by the time it's presented for review.

### Content density

The root view (`view/App.view.xml`) carries `class="sapUiSizeCompact"`, so every control in the app - both views, and every dialog fragment - renders at the compact SAP Fiori density. `manifest.json` still declares both `compact` and `cozy` under `sap.ui5.contentDensities` for shell/launchpad flexibility, but the class on the root view is what actually forces compact rendering standalone.

### Responsive by default (desktop *and* mobile)

Every migrated app is used on both desktop and mobile devices - this is a standing requirement, not a per-app decision. Build every screen responsively from the start rather than fixing it up later:

- Prefer `sap.m` controls, which are responsive by design, over `sap.ui.table`/legacy `sap.ui.commons` controls where a reasonable `sap.m` equivalent exists.
- On `sap.m.Table`, give columns `demandPopin`/`minScreenWidth` so lower-priority columns collapse into the row instead of forcing horizontal scrolling on a phone-width screen; avoid fixed pixel column widths that don't shrink.
- Use `sap.ui.layout.Grid`/`ResponsiveGridLayout` with `L`/`M`/`S` (and `XL` where useful) spans for any multi-field filter/form area, not a fixed-width `HBox`.
- Avoid fixed pixel widths on containers/buttons that should instead flex or wrap (`FlexBox`/`VBox`/`HBox` with `wrap="Wrap"`, percentage or `rem`-based sizing).
- When a page uses a control with no small-screen story at all (e.g. a wide `sap.ui.table.TreeTable`), say so explicitly in that app's `06-assumptions-limitations-todos.md` rather than silently shipping a desktop-only screen - don't assume every legacy grid-like control degrades gracefully just because it renders without erroring. See "Flattening a TreeTable into a responsive list" below for the concrete pattern used the first time this came up.
- **Verify, don't assume**: when testing a migration (see "Validation, every time" below), check at least one desktop-width and one phone-width viewport for each substantially different screen layout, not just one viewport for the whole app.

### Layout alignment

`sap.f.DynamicPage` (used whenever the source has Neptune's `UI5_DYNPA`/`DYNPTI`/`DYNPHE`/`DYNPTC` pattern - see below) gives its title, header, and content sections one consistent left inset by default. Watch for - and fix - controls that quietly add a *second* padding/margin layer on top of that:

- **Never wrap header filter fields in a `sap.m.Panel`** purely for layout - it adds its own padding on top of `DynamicPageHeader`'s, and if the panel's expand/collapse isn't actually used, it adds nothing but misalignment. Put the filter `layout:Grid` directly inside `f:DynamicPageHeader`.
- **`layout:Grid`'s own column-gutter mechanism shifts the first column right** (it adds a margin to every column, including the first, for even inter-column gutters). Counter it with a small CSS class such as `.xxxFilterGrid { margin-left: -1rem; }` on the grid so its first column's content lines back up with the title/table inset. (Do not also apply `sapUiNoMargin` to the same element - that class sets `margin: 0 !important` and will cancel this override.)
- **`sap.m.Toolbar` (e.g. a table's `headerToolbar`) carries its own default horizontal padding** that won't match the table's own column-header inset. Zero it with a class like `.xxxFlushToolbar { padding-left: 0 !important; padding-right: 0 !important; }` (`!important` is required to beat the more specific built-in `sapMTB.sapMTBNewFlex.sapMTBStandard` rule).
- After any layout change, **measure, don't eyeball**: get each key element's `getBoundingClientRect().left` (title/avatar, first header field's label, the table's first column header, the toolbar's search field) via a quick script and confirm they match, the same way this was diagnosed for reference app A. A screenshot alone can hide a several-pixel mismatch that a user will still notice.
- One structural inconsistency is normal and does **not** need chasing: in a `sap.m.Table` with `mode="Delete"`, data rows sit ~1rem further right than the column headers, because of the per-row delete-icon column. That is standard framework behavior in any Fiori app using that mode, not a defect.

### Section differentiation - don't let multiple tables/tables-plus-forms blend together

When a single page has more than one independent table (or a mix of forms and tables) stacked vertically in its `content`, give each one a visibly distinct "card" boundary - otherwise they read as one continuous, confusing list with no indication that (for example) the third row belongs to a different table than the second. Wrap each section in its own `sap.m.Panel`, and move that table's own title/action-button toolbar into the Panel's `headerToolbar` (instead of the table's) so there is exactly one header bar per visual card, not two stacked on top of each other. This is a different situation from the "never wrap header filter fields in a Panel" rule above - that rule is specifically about a `DynamicPageHeader` filter row, which already has its own consistent inset from the framework; a page's main `content` area has no such built-in differentiation between stacked sections, so a Panel earns its keep there. This was needed once (reference app C's "Choose additional info" screen, which stacks 3 tables) after a design review found the un-wrapped tables looked like one undifferentiated block.

**Give the whole page one consistent inset with `sapUiResponsiveContentPadding` on the `Page` itself - never `sapUiResponsiveMargin` repeated on each section.** `sapUiResponsiveMargin` (and similar all-sides *margin* utility classes) adds margin on top of a control's existing width rather than shrinking the control to fit inside it - safe on a control that sizes to its own content (a card inside a `FlexBox`/`Grid`), but not on a `Panel` dropped directly into a `Page`'s `content`, which already renders at 100% of the available width. Adding all-sides margin to that pushes the Panel's right edge past the viewport by exactly the margin amount, silently taking with it anything anchored to that right edge - a header toolbar's trailing action button, a `mode="Delete"` table's row-delete icons - which disappear off-screen with **no error, no scrollbar hint in a screenshot, and no visible sign anything is wrong** unless you actually try to click the thing that's missing or measure `document.documentElement.scrollWidth > window.innerWidth`.

This shipped twice in a row on the same screen, in two different broken ways, before landing on the fix that actually works - a cautionary tale for this specific pattern:
1. First, `sapUiResponsiveMargin` on each Panel: caused the off-screen overflow described above.
2. Then, "just remove the horizontal margin, keep `sapUiMediumMarginTop`": fixed the overflow, but also **removed the left/right inset those Panels needed** to look like insetcards matching the rest of the page (which got its inset from an unrelated `class="sapUiSmallMargin"` on a `Grid` earlier in the same page) - so the tables went flush-edge-to-edge while the forms above stayed inset, a visible, inconsistent regression that only showed up once someone looked at the *whole* page again, not just the specific bug that had just been fixed.
3. The actual fix: `class="sapUiResponsiveContentPadding"` on the `Page` control itself, once, giving every section (Grid and Panels alike) the same consistent responsive inset via **padding**, not margin. Padding is included inside an element's own box and structurally cannot push it past its container's edge, so this is not merely "a fix that happened to work this time" - it is not a pattern that this margin-overflow bug can recur under. Remove any redundant per-section margin/padding classes once the page-level padding is in place, so the inset is defined in exactly one place.

The lesson underneath both failed attempts: **when a fix narrows to "make this one broken thing not broken," check what the fix removes, not just what it adds** - round 2 of this bug was caused by a fix that was locally correct (no more overflow) but didn't check whether it silently undid something else the same code was doing (the visual inset).

### Screen/control mapping

| If the Neptune source has... | Use... |
|---|---|
| `UI5_DYNPA` / `UI5_DYNPTI` / `UI5_DYNPHE` / `UI5_DYNPTC` (`position` = `setHeading`/`addAction`/`addSnappedContent`/`addExpandedContent`) | `sap.f.DynamicPage` / `DynamicPageTitle` / `DynamicPageHeader`, with `f:heading`/`f:actions`/`f:content` mapped 1:1 |
| A page title split across two adjacent controls (e.g. a title text field and a separate "(count)" field) | **One** `Title` control with the count folded into the same text via an expression binding, e.g. `text="{= ${i18n>pageTitle} + ' ' + ${viewModel>/countText} }"` - two same-level `Title` controls side by side reads as duplicated/misaligned, not as one heading. |
| `UM5_TABLE` with delete capability | `sap.m.Table` with `mode="Delete"` and a `delete` handler - this is a real, standard Fiori pattern, keep it as-is (don't invent a different deletion UX) |
| `UI5_TABLE` / `UI5_TRETAB` (`sap.ui.table.Table`/`TreeTable`) | Flatten into a plain array and render with a responsive `sap.m.Table` (`demandPopin` columns) - see "Flattening a TreeTable into a responsive list" below. Never a straight 1:1 lift, per the responsive-by-default standard. |
| Fields/controls flagged `DISABLED` in `IT_CONTENT` that duplicate a non-disabled control's purpose | Drop them - they were never rendered/active in the source either. Document each drop in that app's `docs/06-assumptions-limitations-todos.md`. |
| An event script that is literally `debugger;` or otherwise clearly a development leftover | Drop it, and note it in the same doc. |
| Client-side "IndexedDB cache" (`setCacheType`/`setEnableCache`/`setInitLoad` Neptune attributes) | `window.localStorage` via a small `model/Storage.js` helper (copy from `<skill>/templates/webapp-skeleton/model/Storage.js`) |
| A Neptune "AJAX" resource / `RESOURCES > Ajax` action | One `Promise`-returning function on a dedicated `localService/<AppName>MockDataService.js`, named after the Neptune event (e.g. `INITIALIZE` → `initialize()`) - see "Mock data layer" below |
| Cordova/native-only integration (barcode scanner SDKs, `Media`/native audio, etc.) | Do not port. Replace with the nearest browser-native equivalent if one exists and is low-risk (e.g. `navigator.vibrate()` for haptics), otherwise drop and document why in `06-assumptions-limitations-todos.md`. |

### Mock data layer

- One JSON file per master-data concept under `webapp/localService/mockdata/` (e.g. `articles.json`, `reasons.json`), with field names taken **verbatim** from what the Neptune scripts actually read/write - never invented or guessed at a different naming convention.
- One `MockDataService.js` module per app, exposing one `Promise`-returning function per original Neptune AJAX action, each resolving with the exact shape a future OData call would need to produce. Controllers only ever call these functions, never the JSON files directly - that is what makes swapping in real OData later a change inside this one file instead of a rewrite (see the app's own `docs/05-mock-data-to-odata.md`).
- If the app has a working-list-style table (anything the user builds up interactively, like a scanned-articles list, a shopping cart, a multi-step form's line items), add a small `seed<Something>.json` file with a handful of realistic rows, and load it **only when nothing is cached yet** (first run) so Save/Delete/edit-style actions can be exercised immediately without manual data entry first. Document this clearly as a testing convenience with an easy removal path once a real backend exists (see `<skill>/templates/docs/04-mock-data-model.md` for the wording pattern to reuse).
- Never invent a production OData service URL or `$metadata` - only local/mock data, clearly separated so it can be swapped later (see `docs/05-mock-data-to-odata.md`).

### Documentation set

Every app's `docs/` folder gets the same seven files, in the same order, following the templates in `<skill>/templates/docs/`:

1. `01-migration-overview.md` - what the source app does, migration approach summary
2. `02-architecture.md` - project layout, models, routing, controller responsibilities, the layout-alignment notes above
3. `03-screen-mapping.md` - a field-by-field Neptune → UI5 mapping table, including a "removed / not ported" section with reasons
4. `04-mock-data-model.md` - every mock JSON file's shape and where each field came from in the source scripts
5. `05-mock-data-to-odata.md` - how to swap the mock service for a real OData model later
6. `06-assumptions-limitations-todos.md` - every dropped/adapted/normalized thing, with reasoning, plus open TODOs
7. `07-testing.md` - how to run it locally, what was verified, suggested next testing investment

### Validation, every time

Before calling a migration done:
- Every `.json` file parses (`node -e "JSON.parse(...)"`).
- Every controller/model/service `.js` file passes `node --check`.
- Every view/fragment `.xml` file is well-formed (watch out for binding syntax like `{model>path}` containing a literal `>` when hand-rolling an XML checker - it is not a tag terminator).
- `ui5 serve` from inside the app's own folder actually serves every referenced resource (200, not 404) - restart the server after adding *new* files (some UI5 Tooling versions snapshot the directory listing at startup and won't see files created after that).
- A scripted browser pass (Playwright, headless Chrome via `channel: 'chrome'` to skip downloading a browser) exercises the main flows end-to-end and reports zero uncaught JS exceptions - this is what actually caught the CDN version 404, the stale directory-listing 404s, and the layout misalignment during reference app A's migration, not just "it looks fine in a screenshot."
- On every page, check `document.documentElement.scrollWidth <= window.innerWidth` at the viewport widths being tested. An all-sides margin utility class (`sapUiResponsiveMargin`) on a control that already fills its container silently pushes content past the right edge of the viewport with no visible sign in a normal (non-fullPage) screenshot and no console error - see "Section differentiation" above for exactly this bug and what it did (an add button and every row's delete icon rendered, present in the DOM, just off-screen).

## Multi-page apps (learned migrating reference app B, a 9-screen/14-dialog app)

reference app A was a single screen. Reference app B was 569 controls across 9 pages, 14 dialogs, and ~24 global scripts - big enough to need a few additions to the standards above.

### `sap.m.Page` vs. `sap.f.DynamicPage` - check the `UI5_F` flag first

Don't default to `sap.f.DynamicPage` for every page. Check the source's `APPLICATION` record: if `UI5_F` is blank (not `"X"`), the app never used `sap.f`, and its Neptune `UI5_PAGE` controls map to plain `sap.m.Page` (with a `customHeader`/`footer` `Bar`, exactly matching the source's own header/footer `Bar` children) - not DynamicPage. Using DynamicPage where the source didn't need it just imports the alignment problems documented above for no benefit.

### `showHeader="false"` on `sap.m.Page` also hides `customHeader` - don't set it

A `sap.m.Page` with a `customHeader` aggregation still needs `showHeader` left at its default (`true`) for that custom header to render at all; setting `showHeader="false"` (e.g. out of a mistaken belief that it only suppresses the *default* title bar) silently hides the custom header bar too, with no error - the page just renders with no title. This was shipped on all 9 pages of the second migration before a screenshot caught it. Never write `showHeader="false"` on a `sap.m.Page` that also declares a `customHeader`.

### `showNavButton`/`navButtonPress` on `sap.m.Page` are also ignored once `customHeader` is set

The same family of bug as above, in the opposite direction: `showNavButton="true"` and `navButtonPress` only add a back button to `sap.m.Page`'s own **standard** header - they do nothing once a `customHeader` is provided instead (which nearly every migrated page does, for a centered title/footer-matching bar). The page renders fine, with no error, just with no way back. This shipped once (reference app C's "Choose additional info" screen) and was only caught by a user trying to navigate back, not by any scripted test - the migration's own test suite always navigated forward, selected a dialog action, and navigated back via `router.navTo()` directly, never by actually finding and clicking a back button on screen. Add "does every page with a back-eligible route have a visibly clickable way back" to what a scripted test checks, not just "does `navTo` work when called directly."

**Before building a `customHeader` at all, ask whether the page needs one.** The fix that was actually shipped was not "add a back button inside the customHeader" - it was **removing the `customHeader` entirely** and using `Page`'s own `title`/`showNavButton`/`navButtonPress` properties, because this particular page had no other header content to justify a custom bar (the source's own header-bar Save button was disabled and never migrated). A hand-built `customHeader` Bar is easy to get subtly wrong (this one shipped with a visibly misaligned back button and an off-center title before being simplified away) and the framework's own standard header is guaranteed correct. Only reach for `customHeader` when the page genuinely needs header content beyond a title and a back button (e.g. a header-right action button, a search field in the header) - default to the plain `title`/`showNavButton` properties otherwise.

### No regex literals inside UI5 expression bindings

`sap.ui.base.ExpressionParser`'s mini-JS grammar does **not** support regex literals (`/^0+/`). Something like `text="{= ${path}.replace(/^0+/, '') }"` fails at runtime with `SyntaxError: Unexpected /` and the whole view fails to render (caught by a scripted browser test, not by XML/JS syntax checks, which don't catch this). Any formatting logic that needs a real regex, string method chain, or other non-trivial JS belongs in a named `formatter.js` function (`{parts:[...], formatter:'.formatter.xxx'}`), never inline in an expression binding - expression bindings are for simple ternaries/booleans/arithmetic only.

### One shared `AppState` singleton for cross-page data + business rules

Neptune's global `z.*` script and its page-scoped-but-globally-reachable named models (any page's controller could read/write `modeltabItemList`, call `z.sortItemList()`, etc., regardless of which page was currently visible) have no direct equivalent in standard SAPUI5 MVC, where a controller should only touch its own view's models. For any app bigger than one screen, create one plain singleton module (e.g. `model/AppState.js`) that:
- holds every JSONModel that more than one page needs (each page's controller still does its own `this.setModel(AppState.getModel("x"), "x")` in `onInit`, so bindings stay normal and per-view);
- holds every *pure* business-rule function ported from the global script (sorting/classification, quantity reconciliation, lookup helpers) - anything that doesn't need to touch a specific UI control.
Anything that *also* needs to open a dialog or manipulate a control belongs on a shared `BaseController` instead (see the next point), not in `AppState`, so `AppState` stays UI-agnostic and easy to unit-test later.

### A fat shared `BaseController` for flows used from more than one page

When the same button/flow appears on several pages (an "exit this workflow" back button on four different footers, the same confirmation dialog opened from two different triggers), write it once on `BaseController.js` and let every page controller inherit it, rather than duplicating the handler and re-loading the same fragment pattern per controller. Two near-identical source dialogs that differ only in label text (e.g. a "confirm overdelivery" dialog reached from both a numeric keypad and a barcode scanner, each with slightly different old/new-value wording) are a good candidate to consolidate into one fragment with one shared handler, rather than porting both separately - document the consolidation in `06-assumptions-limitations-todos.md`.

### Debounced saves need a flush-on-navigate-away

If a source control saves its value on a debounce timer (e.g. a numeric keypad that only persists 1 second after the last keystroke, to avoid saving on every digit), check whether the source had any "flush before leaving" safeguard. If it didn't, treat that as a latent bug worth fixing during migration, not a behavior to reproduce: add an explicit flush (cancel the pending timer, apply the value immediately) in whatever "back"/"exit" handler can navigate away before the debounce fires, and document it as a deliberate improvement. This exact bug was caught only by a scripted test that clicked a keypad digit and then immediately navigated back - a screenshot taken right after the digit press would not have caught it.

### Analyzing a large export: parallelize with read-only sub-agents

For an export too large to read end-to-end in one sitting (500+ controls), take the page/dialog line ranges from the parser's `summary.md` (see "Tooling"), and dispatch one `neptune-analyst` agent (bundled with this plugin) per range (one page, or one logical group of small pages/dialogs/scripts) with an explicit instruction to reproduce every `EVENT_SCRIPT`/`SCRIPT` body **verbatim**, not summarized - the verbatim JavaScript is what actually gets ported, so a paraphrased summary is not good enough to build from. Cross-check that every line of the tree file got assigned to some agent's range (a gap here means a screen gets silently skipped - this happened once and was only caught by grepping for line-number ranges after the fact).

### Testing gotcha: `sap.m.routing.Router`'s `NavContainer` keeps old pages in the DOM

Once a route has been visited, its view instance stays in the DOM (just hidden) so back-navigation is instant - this means a generic CSS-class Playwright selector (`.sapMLIB`, `.sapMTitle`, etc.) can match a *stale, hidden* element from a previously-visited page instead of the current one, giving a false pass or fail that has nothing to do with the app. Scope test selectors to a specific control `id` fragment (`'[id*="tabOrders"] .sapMLIB'`) once more than one page is in play, not just a generic class name.

### Browser-test gotchas (learned in reference app D's scripted pass)

- **Use `[id$="--<controlId>"]`, not `[id*="<controlId>"]`.** A Select with a `valueStateText` renders a hidden accessibility element whose id also contains the control id. `id*=` can match that element first, so `innerText` returns the value-state text instead of the selected item. For the shown value, read `[id$="--selX-label"]`.
- **An empty `sap.m.Table` still renders one `tr.sapMLIB`, the no-data row** (it carries `sapMListTblRow`, not a dedicated "no data" class). Filter it by its `noDataText`, or the "list cleared" checks fail on an empty list.
- **Popped-in cells live in the next `tr.sapMListTblSubRow`.** Row helpers must append that sibling's text (and must not select sub-rows as rows), or phone-width checks see "blank" stock figures that are actually rendered.
- **A MessageToast lasts about 4.5 s including its fade.** Wait about 4.6 s between toast assertions, or the next check reads the previous toast.
- **Clear localStorage-backed state per run** (a fresh browser context does this), or "seed on first run" checks pass or fail depending on the previous run.

### Testing gotcha: click the visible `sap.m.CheckBox` wrapper, not its hidden native input

`sap.m.CheckBox` renders a hidden native `<input type="checkbox">` (for accessibility) underneath a visible `.sapMCb` wrapper that does the actual rendering and event handling. Driving the hidden input directly (`inputHandle.click()` via Playwright/JS) silently toggles the DOM checkbox's own state without reliably firing the control's `select` event, so a test can click "successfully" (no error, no timeout) while the app's handler never runs. Click the `.sapMCb` element itself.

## Legacy tree/grid controls (learned migrating reference app C)

### Flattening a TreeTable into a responsive list

When a source screen is built on `sap.ui.table.TreeTable` (or `sap.ui.table.Table`), don't port it 1:1 even though it "just works" in a straight lift - it has no small-screen story and violates the "Responsive by default" standard above. Instead:

1. Flatten the nested source tree (rows with a `children` array) into one plain array, once, with `LEVEL`, `PARENT_ID`/`ID`, `HAS_CHILDREN`, and `EXPANDED` fields added to each row - this replaces TreeTable's row-index addressing (`getContextByIndex`, `expand(i)`, `isExpanded(i)`) with plain parent/child lookups over the array.
2. Keep two models: the full flattened array, and a "currently visible" subset recomputed (filter by "every ancestor is expanded") after every expand/collapse/selection change. Bind the page's `sap.m.Table` to the visible subset only - the view never manages tree state itself.
3. Re-implement the source's group-header rollups (sums/rollup text shown on a collapsed parent row) by walking each group's descendants once at load time, not per-render - the visual result is identical to what the source computed against its currently-rendered TreeTable rows, just computed at a more convenient point.
4. Give the primary column a per-level indent and an expand/collapse icon button next to the label; put every other column behind `demandPopin`/`minScreenWidth` exactly as for any other responsive table.
   - **Implement the indent with a real bound property, not a bound `class`.** A small spacer control (e.g. an empty `HBox`) with `width="{path:'LEVEL', formatter:'.formatter.indentWidth'}"` works reliably; a `class="{= 'myIndent' + ${LEVEL} }"` attribute bound to a per-level CSS rule does **not** - see "Bound `class`/`style` attributes silently don't work in a named-model row template" below.
   - **Never hide the expand button with `visible="{HAS_CHILDREN}"`** - a `visible="false"` control occupies zero layout width, so leaf rows (which have no children, and so no button) silently lose that width while every ancestor row keeps it, making descendants render to the *left* of their own parent and inverting the whole hierarchy. Always render the button and instead disable it (`enabled="{HAS_CHILDREN}"`) with a formatter that returns an empty icon string for leaf rows, so it reserves the same width on every row regardless of level. This exact bug shipped once (reference app C) and was only caught by a human looking at an expanded screenshot, not by any automated check - the row count, bindings, and screenshot diff all "worked," it just looked wrong.
5. If the source cascades selection down a subtree via a checkbox column (checking a parent row selects every descendant), port that as a recursive set-then-recompute pass over the flat array: set the state on every descendant, then walk the whole tree bottom-up once to recompute each parent's "any descendant selected" flag - don't try to reproduce the source's row-index-range arithmetic, it doesn't carry over to a flat-array model and isn't needed.

This fully replaces the TreeTable with no loss of tree behavior (expand/collapse, cascading selection, group rollups) while making the screen work correctly on a phone-width viewport.

### Named-model row templates: prefix *every* cell binding, not just the aggregation

When a table/list's `items` aggregation binds to a **named** model (`items="{rows>/}"`), every property binding inside that row template must *also* carry the `rows>` prefix explicitly (`text="{rows>SOME_FIELD}"`) - a bare, unprefixed binding (`text="{SOME_FIELD}"`) does **not** inherit the row's named-model context and instead resolves against the app's default (unnamed) model, silently rendering blank if there is no such model. This applies to every binding form: plain property bindings, `formatter`/`parts` bindings, and expression bindings (`{= ${rows>FIELD} + ... }`). It produces no console error and no XML validation failure - a whole table can render the correct *number* of rows (proving the aggregation binding itself is fine) with every cell blank, which is exactly the kind of thing only an actual rendered screenshot catches, not a static check. When in doubt, prefix everything inside a named-model row template, the same way reference app B's list view does consistently.

### Bound `class`/`style` attributes silently don't work in a named-model row template - use a real property instead

`class="{= ...}"` and `style="{= ...}"` are commonly used (and documented) ways to conditionally style a control from a binding. **They do not reliably work inside a row template bound to a named aggregation model** (`items="{rows>/}"`) - a binding like `class="{= 'myClass' + ${rows>LEVEL} }"` silently never gets applied at all. This is easy to miss because it fails exactly like the gotcha above: no console error, no XML error, and every *real* control property in the same row template (checked side by side: `selected`, `enabled`, `icon`, every `text` binding) resolves the named model correctly - only the special `class`/`style` pseudo-attributes don't. The only way to actually confirm this is to inspect the rendered DOM (`element.className`, or a `getBoundingClientRect()` measurement) - a screenshot alone can look plausible enough to miss a subtle version of this bug, the way reference app C's tree-indent bug was initially "fixed" this way and still didn't work.

Use a genuinely bindable **property** instead, on whichever control actually needs to vary per row:
- **Conditional sizing/spacing** (e.g. a per-level indent): a real `width`/`height` property bound with a `formatter`, on a dedicated spacer control if nothing else needs to change size.
- **Conditional background/full-row styling** (e.g. a selected-row tint): `customData` with `writeToDom="true"` (a real, bindable `value` property that gets written to the rendered DOM node as a `data-*` HTML attribute) plus a plain CSS attribute selector (`tr[data-selected="true"] { background: ...; }`) instead of a bound class. **The bound value must already be a string** - a raw boolean/number binding logs a `[FUTURE FATAL] ... value is not a string` console error on every row; wrap it in a small formatter (`bValue ? "true" : "false"`) first.
- **Conditional visual state that has a real UI5 property for it** (e.g. `sap.m.ColumnListItem#highlight`, `sap.m.ObjectStatus#state`): prefer that over any styling workaround when one exists and the built-in look is acceptable.

## House design conventions (what every migrated app here already looks like)

Taken from the three apps migrated so far - match these so a new app is indistinguishable from the existing ones:

- **Namespace** `<namespace>.<slug without dashes>` in `manifest.json`/`Component.js`/`controllerName`. The namespace defaults to `com.tarento.fiori`, unless `.neptune-migrator.json` sets another one. Don't ask the user for it. Example: `STORE_TRANSFER_MULTIPLE` → `com.tarento.fiori.storetransfermultiple`.
- **Folders**: `controller/BaseController.js` (every page controller extends it), `fragment/*.fragment.xml` loaded lazily through a shared `loadDialog` helper, `model/formatter.js` + `model/models.js`; multi-page apps add `model/AppState.js`; hardware stand-ins (vibrate, camera scan stub) go in `model/Device.js`.
- **Pages**: `sap.m.Page backgroundDesign="Solid"` with `title` + `titleAlignment="Center"` (the default `Auto` does not centre) and `showNavButton` where back is possible; footer is a `Bar` with actions in `contentRight`. Only use `customHeader` when the header needs more than a title and a back button.
- **Title weight**: `.sapMPageHeader .sapMTitle { font-weight: 700; }` for `sap.m.Page`. Use `.sapFDynamicPageTitle .sapMTitle { font-weight: 700; }` for `sap.f.DynamicPage`. Either way, scope it to the page header: a bare `.sapMTitle` rule also bolds Panel section titles.
- **Messages**: one shared `MessageStrip` per page bound to an `app` model created in `Component.js` (`app>/messageStrip/{visible,type,text}`, `class="sapUiTinyMargin"`, `close="onMessageStripClose"`), driven by `showMessage`/`clearMessage` on `BaseController`; `MessageToast` for quick validation nudges; `MessageBox` for anything the user must see before a navigation (see below).
- **Busy state**: `showBusy`/`hideBusy` on `BaseController` wrapping `sap.ui.core.BusyIndicator`. Hide it when the async call resolves or rejects, never right after firing it.
- **i18n**: keys namespaced per page (`overview.*`, `process.*`, `common.*`), starting with `appTitle`/`appDescription`. Base `i18n.properties` is English even when the source's default language isn't - translate, don't copy, and leave other languages (`i18n_de`, `i18n_fr`, ...) as a TODO.
- **Formatters**: referenced as `.formatter.xxx` with `parts`; reuse existing ones (`removeLeadingZero`, `countryDisplay`, `boolToDomString`) before writing new ones.
- **CSS**: one short, app-specific class prefix (e.g. `abc*`, `xyz*`) so app styles never collide in a launchpad; semantic SAP colour tokens such as `sapPositiveColor` are **not** available as CSS custom properties - use WCAG-AA hex values; overriding compact-density sizes needs `!important` (and, for icons, the `.sapUiSizeCompact` ancestor in the selector); `sap.m.Button` has no `height` property. Only carry `.xxxFilterGrid`/`.xxxFlushToolbar` when the app actually uses `DynamicPage`.
- **Routing**: set `viewLevel` on every target so slide transitions go the right way.
- **UI5 version**: pin the CDN to the configured `ui5Version` (default 1.120.50, `minUI5Version` 1.120.0) and keep `index.html` and `ui5.yaml` in sync.

## Lessons consolidated from the per-app docs

Each of these was hit and solved in one app and recorded only in that app's `docs/`; they apply to every app.

### Forms, selects and value helps

- **`sap.m.Select` with `forceSelection` fakes a value**: the first item looks selected but its key is never written to the model, so required-field validation fails with no visible cause. Give a real default key, or add a blank `{CODE:"", TEXT:""}` entry and seed the key as `""`. (app C)
- **`JSONModel.setSizeLimit(1000)` on every value-help model** - list bindings stop at 100 rows by default even when the model holds all of them (239 countries loaded, 100 shown). (app C)
- **Reset form models on every route match** (`getRoute(...).attachPatternMatched`), not only in `onInit` or after Save - the router caches views, so the previous record's data leaks into the next one. (app C)
- **Clear the page-level error strip from each field's change handler** once the field is valid, or the banner stays after the field's `valueState` has already cleared. (app C)
- **Add-row dialogs validate required fields** so blank rows can't be saved; **delete rows by object identity**, not by matching a field value (duplicates delete the wrong row). (app C)
- **Keep the source's order of validation checks**, so the same message appears first for the same input. (app A)

### Tables

- **Give every `sap.m.Table` column an explicit `width` except one flexible column** - full auto-layout produced large, uneven gaps between header and data. (app C)

### Messages and navigation

- **Success-then-navigate uses `MessageBox.success` with `navTo` in its `onClose`** - a `MessageStrip` set just before `navTo` is cleared by the target page's `clearMessage()` before anyone sees it. (app C)

### Being faithful to the source (and when not to be)

- **Neptune-only event parameters don't exist in UI5** - e.g. `previousSelectedItem` on a Select `change`; track the previous key yourself. (app A)
- **A working feature that is merely `visible="false"`** in the source (e.g. Settings buttons): unhide it. **An abandoned, hidden half-feature**: drop it. **A dialog with no content in the export**: don't invent content - document it. (app B)
- **Bugs in the source** (e.g. `'CIF   '` padding in a comparison, an event script pointing at a stale control id): fix them and document the fix. When a control's declared `press` handler and its `EVENT_SCRIPT` body disagree, follow the declared handler. Don't reproduce dead guards. (app C)
- **Boilerplate copied from another Neptune app** that references controls not present in this app: drop it and document it. (app C)
- **Integrations with companion Neptune apps** (e.g. `Companion.exists()`): stub the check as `false` everywhere and list it in `06-assumptions-limitations-todos.md`. (app B)
- **Barcode scanning in the browser**: the Cordova scanner is not ported; `sap.ndc.BarcodeScannerButton` is the optional camera fallback, behind the `Device.js` stub. (app B, app A)

### Responsive tables: let secondary columns pop in on phones (app D)

- When the first column is text-heavy (description plus id/EAN), a fixed-width secondary column (stock figures, for example) squeezes it on a 390px phone until every id wraps over three lines. Give that column `demandPopin="true"`, `minScreenWidth="Tablet"` and `popinDisplay="Inline"`. On phones it then renders as a "Stock: …" line under the row, and desktop is unchanged. Check it on the phone screenshot, not just with `scrollWidth`: there is no overflow either way, it just reads badly.

### Single-page scanner apps (learned migrating reference app D, a 1-page/4-dialog stock-transfer app)

- **Keyboard-wedge first.** Store scanners (Zebra DataWedge, Urovo) can type into the focused field and send Enter. Keep the scan `SearchField`'s `search` event as the one entry point (`_processScan(value)`), and route the optional `sap.ndc.BarcodeScannerButton` (phones and tablets only, via `Device.js`) into the same function. Add `sap.ndc` to the manifest libs, the bootstrap libs and the yaml framework libs.
- **Neptune keypad dialogs** (`S5KeyPad`-style global objects that call `setValue` on controls) become a small `keypad` JSONModel plus `onKeyPad*` handlers. Read the digit from the pressed button's text, so one handler serves all ten digit buttons. If the source dialog had no Cancel/Close, add one: on touch devices there is no Escape key to leave the dialog.
- **Port pure rules to `model/<App>Rules.js`** (stock per location, quantity checks, search matching) even for a single page. They are UI-free, so they can be unit-tested, and the MDK Rules mirror them 1:1.
- **A send+receive AJAX model** (`tabArticles` both sent and received) means the backend's response replaces the list. Port that faithfully: on an Error message, adopt `response.articles`. Document it in 06.

### Coexisting with SAP Fiori tools (app D)

The SAP Fiori tools "add Fiori tools / migrate project" step can run in the app folder, triggered from VS Code by the user or another session, even mid-migration. It rewrites `package.json`, `manifest.json`, `ui5.yaml` and `index.html`, and adds `ui5-local.yaml`, `webapp/test/flpSandbox.html` and `node_modules/`. If that happens, stop and ask the user whether to keep it. If they keep it, align it:
- **One UI5 version everywhere.** The generator pins `1.120.0`, which doesn't exist on the CDN. Set the configured version in `ui5.yaml` (`fiori-tools-proxy` → `ui5.version`), in `ui5-local.yaml` (`framework.version`) and in `index.html`.
- **Keep `index.html` CDN-pinned and standalone.** The generator's `resources/sap-ui-core.js` only works behind the proxy. The CDN one works under `fiori run` and under any static server.
- **Prune what the app doesn't use:** extra `framework.libraries` (`sap.ui.comp`, `sap.ui.generic.app`, `sap.ui.table`, `themelib_sap_bluecrystal`, duplicate theme libs), the same libraries in `flpSandbox.html`'s `data-sap-ui-libs`, and dead scripts (`*_old`, `start-variants-management` without `preview.html`, `lint` without eslint).
- **Fix generator leftovers.** `flpSandbox.html` can carry the raw `__APP_TITLE__` token.
- **`ui5-local.yaml` takes the place of the playbook's `ui5-local-preview.yaml`.** It is destination-free, and `npm run start-local` uses it. Say so in `07-testing.md`.

### Running locally

- **Declare a single-language i18n bundle.** With only `i18n.properties`, UI5 requests `i18n_en_US.properties` and `i18n_en.properties` and logs 404s on every load. Add `"supportedLocales": [""], "fallbackLocale": ""` to both `sap.app.i18n` and the `i18n` model settings (the template already has this). Remove it when real translations are added. (app D)
- **`Component-preload.js` 404 on a dev server is expected.** The bundle only exists after `ui5 build`. Accept it in the browser pass and note it in 07; every other 404 is a bug. (app D)
- **Keep a destination-free `ui5-local-preview.yaml` and a `start-local` script that uses it.** With `destination: <backend-destination>` in the yaml, `ui5 serve` fails at startup ("Unable to determine target from configuration") or hangs. (app C, app A)
- **No XML linter available?** The validator above covers well-formedness; .NET `[xml](Get-Content f)` in PowerShell is a quick second opinion. (app C)

### Later step: swapping mock data for real OData

These belong to the separate backend-wiring step (`05-mock-data-to-odata.md`), never to the migration itself, but they were learned the hard way:

- **The OData service module never builds its own `ODataModel`**: `init(this.getOwnerComponent().getModel("mainService"))` with the model declared in `manifest.json`, module in `model/` (not `localService/`). Wait for `metadataLoaded`/`metadataFailed` with a 15s timeout - a hard-coded URL breaks inside the Fiori Launchpad, and queued calls hang forever if metadata never loads. (app A, app C)
- **Backends that silently stop at 100 rows** (no `__next`, `sap:pageable="false"`): request `$top=1000` and keep paging with `$skip` while a page returns exactly 100. (app C)
- **Map field-naming conventions explicitly at the service boundary** - they can differ per call (PascalCase vs `ALL_CAPS_` vs `ALLCAPS`), and `Edm.Decimal` travels as a string. (app A)
- **Once live, name JSON models after their OData entity sets** (e.g. `header` → `HeaderSet`). (app C)
- **After going live, update `07-testing.md`** - mock-era test results left in place read as current. (app C)

## How the source XML was analyzed

Neptune exports this format as one large, human-*unfriendly* `asx:abap` XML: a set of flat `IT_*` tables (`IT_CONTENT` = control tree, `IT_ATTRIBUTES` = control properties, `IT_BINDING` = data bindings, `IT_EVENT_SCRIPT`/`IT_SCRIPT` = client-side JS, `IT_MODEL` = AJAX/model wiring, `IT_LANGUAGE`/`IT_CSS_*` = translations/styles). For reference app A this was parsed with a small custom Node script (no external XML library needed - the format has no CDATA, only standard entity escaping) into per-table JSON, then rendered into one indented, human-readable "screen tree" text file (control hierarchy with each field's non-empty attributes, bindings, and event scripts inlined) for analysis. That same approach - parse once into JSON, then render a condensed tree - is the fastest way to actually read one of these exports and should be reused rather than trying to read the raw XML directly. It is now saved as `<skill>/tools/neptune-parse.js` (see "Tooling"); extend that script rather than writing a new parser.
