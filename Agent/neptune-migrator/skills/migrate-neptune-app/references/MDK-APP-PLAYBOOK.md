# SAP MDK Native App Playbook

This is the standard for building a native SAP Mobile Development Kit (MDK) app that mirrors one of the migrated Fiori apps under `output-target/` (the first one was built to mirror reference app A, a single-screen stock-movement app). It captures the architecture, standing conventions, and every hard-won platform gotcha found while building that first MDK app, so the next one looks, feels, and is built the same way, and doesn't re-hit the same bugs. Read this before starting a new MDK app; update it (in the plugin repo) if a new one teaches something worth standardizing further.

This is **Phase 2** of the `migrate-neptune-app` skill (Neptune XML → web app → MDK app). It runs **only when the user explicitly asks for an MDK app**: `with-mdk` right after Phase 1, or `mdk-only` / "add an MDK app for the existing my-neptune-app app" for an app that's already migrated. A plain migration request builds the web app only.

## Naming convention

Name the MDK app's project folder `mobile/<app_slug>/`, using the **exact same `<app_slug>`** as the web app's own `output-target/<app_slug>/` folder - the two should be trivially pairable by name.

## What MDK actually is

An MDK app has no compiled binary of its own. A generic native MDK client (iOS/Android, distributed via SAP Mobile Services) downloads a bundle of JSON metadata from Mobile Services and interprets it at runtime. Development is almost entirely: write JSON files describing screens and behavior, plus JavaScript "Rules" for anything needing real logic (validation, branching, orchestrating several backend calls). There is nothing to compile - every change is re-packaged into a zip and re-imported into BAS (SAP Business Application Studio) for redeploy and on-device testing.

## Project structure

| Folder | File type | What it's for |
|---|---|---|
| `Pages/` | `.page` | A screen: its Controls and its ActionBar (top toolbar) |
| `Actions/` | `.action` | A reusable, mostly-static "verb" - navigate, call OData, show a toast, open the scanner, show a confirm dialog |
| `Rules/` | `.js` | Real JavaScript - used whenever branching/validation/orchestration is needed |
| `Services/` | `.service` | Points at a backend OData service (Mobile Services destination + path suffix) |
| `Globals/` | `.global` | Simple named constant values reusable across metadata |
| `i18n/` | `.properties` | One base file plus one `i18n_<lang>.properties` per supported language |
| `Application.app` | - | Root manifest: app name, `MainPage`, lifecycle hooks (`OnLaunch`/`OnWillUpdate`/`OnDidUpdate`/`OnUserSwitch`), styles, localization file |

Every interactive element's `OnPress` points to either an **Action** file path (fixed, static behavior) or a **Rule** file path (needs branching/validation/live data). A Rule's `context` argument is the SDK: `getAppClientData()` (app-session-scoped shared state), `getPageProxy().getControl(name)` (read/write a control on the current page), `executeAction(pathOrObject)` (run an Action, returns a Promise), `localizeText(key, [params])`.

## The standing principle: mirror the real Fiori app

Before inventing any UX or business-rule behavior in the MDK app, check the corresponding migrated Fiori app's own controller/service code (`output-target/<app-slug>/webapp/controller/*.controller.js`, `webapp/model/*Service.js`) for how it actually handles that exact case - validation thresholds, message wording, field names, not-found/error handling, success-message format. Port that logic rather than guessing at an independent design. This was the single most-used debugging technique across the first MDK app: several real bugs (an add-item "not found" bug, a create-document decimal-format issue, the save-success message wording) were only found by re-reading the reference app's own implementation.

## Backend integration

1. A `.service` file declares the destination + path suffix (`PathSuffix`, not the deprecated `ServiceUrl` field).
2. An `.action` file (`Action.Type.ODataService.Read`/`CallFunction`/`CreateEntity`) points at that service plus an entity set or function import, with static/blank default parameters.
3. To call it with live data, call it from a **Rule**, overriding parameters at call time: `context.executeAction({"Name": "...", "Properties": {...}})`.
4. **Read the result from the resolved Promise value directly** (`.then(function(result) { ... result.data ... })`), not from a follow-up `context.getActionResult(name)` call in the same Rule - that came back `undefined` for both `CallFunction` and `CreateEntity` actions in practice, even though the call itself succeeded. `getActionResult(name)` *is* reliable when a **different** Rule reads it via that Action's own `OnSuccess` chain (e.g. a barcode scanner's result).
5. **The `executeAction({Name, Properties})` override merges onto the target action file's own root-level keys** - to override a nested value, mirror the action file's real JSON structure exactly. The confusing case: if the action file's own entity-data key is itself literally called `"Properties"` (true for `CreateEntity`), the override needs **double nesting** (`"Properties": {"Properties": {...}}`) - a bare object at the outer level doesn't match any real root key and is silently a no-op. This was found the hard way: a generated document id kept coming back null because the override never actually reached the entity.
6. **Deep-insert child entities**: check `$metadata` before setting a nested navigation-property field explicitly. A field marked `Nullable="false"` **and** `sap:creatable="false"`, linked to the parent via a `ReferentialConstraint`, must be left unset on the client - the backend propagates it automatically from the parent. MDK enforces `creatable="false"` strictly (the real web app's SAPUI5 `ODataModel` doesn't, so its own code may set the field anyway without erroring - don't copy that part).
7. **Edm.Decimal fields need a properly-scaled string**, matching `$metadata`'s `Precision`/`Scale` (e.g. `Number(v).toFixed(3)` for `Scale="3"`), not a plain integer string - mirror whatever helper the real web app's own OData service module uses for this (e.g. its own `_toDecimalString`).
8. **No client-configurable request timeout exists** for any OData action (checked the `RequestOptions` schema directly - nothing there). A genuinely hung backend/network call can spin the busy indicator indefinitely with no automatic fallback. There is no verified-safe MDK-side mitigation found yet; treat slow/hanging calls as a backend or Cloud Connector/network investigation, not a client code fix.

## Debugging without a device console

MDK gives no visible console on-device. When something isn't behaving as expected (a call reports "not found" that shouldn't, a save silently fails), the fastest path is a **temporary** `Action.Type.Message` dialog (a `GenericMessageBox.action`-style reusable action) dumping the exact payload sent and the raw response/error, shown via `context.executeAction({"Name": ".../GenericMessageBox.action", "Properties": {"Message": ...}})`. Remove it once the real fix lands - never ship it. Two things that trip this up:
- `JSON.stringify(someRealErrorObject)` alone prints `"{}"` because `message`/`stack` aren't enumerable properties - pull them out explicitly (`oError.name`, `oError.message`, or `JSON.stringify(oError, Object.getOwnPropertyNames(oError))`).
- A resolved-but-empty response and a genuinely failed/rejected call look identical from the outside (both end up showing "not found"/generic failure) unless the debug dump also shows which branch (`.then` vs `.catch`) actually fired.

## Confirmed platform gotchas

- **`Section.Type.FormCell` inside a `SectionedTable` crashes/hangs the app** on the client version used for this project (blank screen, unresponsive, requires force-close) - conclusively isolated via bisection across multiple app registrations on both iOS and Android. **Use `Control.Type.FormCellContainer` instead** - a distinct, separate "Form Cell Page" top-level construct (`{"Controls": [{"_Type": "Control.Type.FormCellContainer", "Sections": [{"Controls": [...FormCell.SimpleProperty...]}]}]}`) - for any real text/number input field. `Section.Type.ButtonTable`/`Section.Type.ObjectTable` are unaffected and safe to use freely.
- **Controls inside a `FormCellContainer` need nested lookup**: `context.getPageProxy().getControl('FormCellContainer0').getControl('fieldName')`, not the flat `getControl(name)` that works for `SectionedTable`-hosted controls.
- **`ActionBar.Caption`/`Subhead` and `PopoverMenu.Title` are plain `string`-typed properties with no confirmed Rule-file-path binding support** - unlike `ButtonTable.Type.Button.Title` and `SectionCommon.Type.Header.Caption`, which are proven (throughout this project) to support a Rule file path and re-evaluate on `.redraw()`. A dynamic value assigned to one of the unsupported properties is silently never rendered - no error, just blank/unchanged. To show a dynamic value in one of these contexts, use the `executeAction({Name, Properties})` override to inject a **literal, already-computed string** at call time instead of relying on a declarative binding.
- **`getAppClientData()` is app-session-scoped** (survives page navigation and even an in-place metadata update) - **`getClientData()` is page-scoped** (destroyed with that page instance). Explicitly reset any client data intended to be "fresh per session" in the `OnLaunch`/`OnDidUpdate`/`OnUserSwitch` hooks (see Multi-user below), or it silently carries over.
- **The current authenticated user's identity** is read via `context.evaluateTargetPath('#Application/#ClientData/UserId')` - only reliably resolvable **after** the app's own `Action.Type.ODataService.Initialize` action has succeeded, not before. (This exact target path is corroborated by multiple SAP Community threads, not an official schema doc - treat it as reasonably solid but verify on a fresh client version if odd behavior appears.)
- **Barcode scans can carry an extra leading zero** that the backend's exact-match lookup doesn't expect (a short/EAN-8-style code zero-padded by the scanner's symbology). Safe fix: retry the lookup once with leading zeros stripped, **only as a fallback after the raw value already came back "not found"** - never pre-emptively strip, since a full EAN-13 can legitimately start with a real `0`.
- **MDK has no live "type-to-filter" search field.** Its native filtering mechanisms (`Action.Type.Filter`, `FilterFeedbackBar`/`FastFilters`) are built around a modal page of predefined filter/sort *options*, not free-text search-as-you-type. If a screen genuinely needs a text search, the only proven-safe text-input mechanism is the same `FormCellContainer` + explicit button pattern used for manual article entry - not a live per-keystroke filter.
- **Swipe-to-delete on an `ObjectTable` row**: `ObjectCell.Type.ContextMenu` with an `Items` array (`Mode: "Deletion"`, `OnSwipe`, `Image`, `Text`) and `TrailingItems`/`LeadingItems` naming which items show. The swiped row's own bound data is read in the `OnSwipe` Rule via `context.getPageProxy().getActionBinding()`.

## Multi-user / shared-device mode

- `Application.app` wires `OnLaunch`, `OnWillUpdate` (confirm-before-apply dialog), `OnDidUpdate`, and `OnUserSwitch` - the last three exist specifically to make sure app-session data (`getAppClientData()`) gets reset at the right moments: after an in-place metadata update, and when a different user logs in on a shared device.
- `clientAPI.isAppInMultiUserMode()` gates whether a Logout menu item should even be visible - it's only meaningful once the device has actually been onboarded with multi-user mode enabled.
- `Action.Type.Logout` should use `SkipReset: true` in a multi-user scenario - this is SAP's own recommended setting (preserves credentials for fast passcode re-entry rather than a full app wipe on handoff).
- **An already-onboarded installation does not pick up multi-user mode automatically** from a cockpit setting or a metadata redeploy - the device needs an explicit **Reset** and then **re-onboard** before multi-user capability activates. This is a device/onboarding-level requirement, not something fixable from app metadata.
- If traceability matters (e.g. "who posted this document"), show the current user on demand (e.g. in a menu popover's title, via the `executeAction` override pattern above) plus a one-time "Welcome, `<user>`" toast right after the user identity resolves - don't rely on a permanent header element unless it's confirmed to actually re-render (see the `ActionBar.Subhead` gotcha above).

## i18n discipline

- One base `i18n.properties` plus one `i18n_<lang>.properties` per supported language, using the **ISO 639-1 two-letter lowercase code** (confirmed against SAP's own MDK i18n documentation, e.g. `i18n_de.properties` - not a region variant such as `de_DE`).
- Every key must exist in every file with the same name. After any i18n edit, verify with a quick diff of sorted key lists, e.g.:
  ```bash
  diff <(grep -o '^[a-zA-Z0-9_]*=' i18n.properties | sort) <(grep -o '^[a-zA-Z0-9_]*=' i18n_en.properties | sort)
  ```
- The client falls back to a `DefaultAppLanguage` (from `BrandedSettings.json`, `"en"` if unspecified) if the device's language has no matching `i18n_<code>.properties` file - so an unmatched language degrades safely rather than breaking.

## Workflow

1. Edit metadata/Rules locally in the project repo (not directly in BAS) - keeps a single source of truth and makes cleanup/diffing possible.
2. Rebuild the deployment zip after every change, **excluding the `.build/` folder** (it is machine-generated and safe to ignore). Use Windows' bundled `tar`, which writes forward-slash entry paths:
   ```powershell
   Push-Location <appFolder>
   & "$env:SystemRoot\System32\tar.exe" -a -c -f <appFolder>.zip @((Get-ChildItem -Force | Where-Object { $_.Name -ne ".build" }).Name)
   Pop-Location
   ```
   On macOS/Linux, run `cd <appFolder> && zip -r ../<app>.zip . -x '.build/*'`.
   **Don't use `Compress-Archive` on Windows PowerShell 5.1.** It writes entry names with backslashes (`Rules\Main.js`). BAS runs on Linux, and there those can extract as flat files literally named `Rules\Main.js`. (Learned on reference app D.) After packaging, verify that no entry name contains `\`: open the zip with `[System.IO.Compression.ZipFile]::OpenRead(...)` and check `.Entries.FullName`.
3. Re-import into BAS and redeploy for on-device testing.
4. **BAS's import is additive, not a mirror** - extracting a newer zip on top of an existing BAS project folder does not delete files that were removed from the newer zip. For a guaranteed-clean state (e.g. after removing several test/debug files), delete the whole project folder in BAS first and re-extract fresh, rather than assume incremental import removes orphans.
5. Remove any temporary debug code (see "Debugging without a device console" above) as soon as the real issue is confirmed fixed - don't ship it.
6. Periodically sweep for orphaned files: any Rule/Action not referenced by any `.page`/`.action`/`.app` file is dead weight from an earlier iteration and should be deleted.

## Internal / mock-data variant

Sometimes an MDK app is needed for internal use - a demo, a Mobile Services onboarding
test, or handing something to internal testers - before or without the real OData
backend being wired up. For this, build a **separate, self-contained copy** of the app
rather than adding a runtime mock/real toggle to the real one:

1. Copy the whole app folder into `Internal/<app_slug>/` (excluding `.build/`).
2. Delete the `.service` file and every `.action` file that calls
   `Action.Type.ODataService.*` (`CallFunction`/`CreateEntity`/`Read`/`Initialize`).
3. In each Rule that called one of those actions, inline the same local mock dataset
   and do the lookup/computation in plain JS instead, keeping the Rule's own return
   contract (field names/shape) identical to what the real call used to hand back - the
   rest of the app (validation, navigation, UI binding) shouldn't need to change at all.
   MDK Rule files don't share modules across each other (no cross-file `import` is used
   anywhere in this codebase), so duplicate the small dataset per Rule that needs it
   rather than guessing at untested module-sharing behavior.
4. For any **page-level** data-bound table (a `Section.Type.ObjectTable`/`ButtonTable`
   whose `Target` is `{EntitySet, Service}`), don't try to fake a static OData source -
   redirect `Target` to a Rule file path that returns a plain array instead. This is a
   real, already-proven pattern in the first MDK app (`Main.page`'s scanned-articles
   table targets `GetScannedItems.js` directly), not a workaround.
5. Drop the app's `OnLaunch` service-initialize step (and anything depending on it,
   e.g. a live user-id lookup) - there's no session to establish. Reset session-state
   client data exactly as before.
6. Give the mock/internal build its own `MobileService.AppId` (e.g. suffix `.internal`)
   and clear `.project.json`'s destination lists, so it can be registered as a separate
   app in Mobile Services alongside a real-backend build without clashing.
7. **Reuse the project's already-documented mock data** for that app if it exists,
   rather than inventing new sample values - check the paired web app's own
   `docs/04-mock-data-model.md` (its historical pre-OData mock layer is usually
   documented there even after being superseded by the real service) and mirror its
   field names/edge cases (a zero-stock row, a multi-value field, a similar-description
   pair) so the two apps' mock behavior stays consistent.
8. Rebuild the deployment zip (see "Workflow" above) and add a short `README.md` in the
   new folder listing exactly what was removed/replaced and how to wire a real backend
   in later.

## Checking an MDK app without a device (learned on reference app D)

There is no local MDK runtime, but most mistakes can still be caught before BAS:
- **Generate the JSON metadata** (`.page`, `.action`, `.app`, `.global`, `.project.json`) from a small Node script with `JSON.stringify`, rather than hand-typing it, so a missing comma can't break deployment.
- **Reference check.** Every `/<AppName>/...` path in the metadata and Rules must resolve to a file. Every Rule, Action and Page must be referenced somewhere (no orphans).
- **i18n check.** The `$(L,key)` and `localizeText("key")` keys used must equal the keys defined, and each `i18n_<lang>.properties` must have the same keys as the base file.
- **Rule harness.** Copy each Rule to `<name>.mjs` in a scratch folder, run `node --check`, then import it into a harness. The harness provides a fake `context` with `getAppClientData()`, `localizeText(key, args)`, `executeAction(nameOrObject)` (log it and resolve), `getActionResult(name)`, and `getPageProxy()` with `getControl(name)`, `getControl('FormCellContainer0').getControl(field)` and `getActionBinding()`. Drive the same flows as the web app's browser pass: every message branch and guard. Reset the fake page state between flows; a leftover fake form container makes the Main page look like a form page.
- **Report it honestly.** Say "static and harness checks only - not run on the MDK client".

Patterns used in app D that worked in the harness. They still need on-device confirmation:
- **One Rule for two entry points.** For example, `ProcessScan.js` is used by the barcode `OnSuccess` and by a manual-entry page's button. It detects the page by `getPageProxy().getControl("FormCellContainer0")` being present.
- **`FormCell.ListPicker.getValue()` returns an array of `{ReturnValue, DisplayValue}`.** Read `value[0].ReturnValue`, and fall back to a plain string.
- **Manual-entry pages close on success**, so the user sees the updated list (Main redraws in `OnReturning`). They stay open on a toast-only outcome, so the user can retry.

## How this was built the first time

The first MDK app was built by taking an already-migrated Fiori web app (reference app A) as the functional reference, then rebuilding its screens as native MDK Pages/Actions/Rules one feature at a time - selection lists, scan-or-manual item entry, quantity confirmation with stock-sufficiency checks, refresh, save (deep-insert create), delete (both all and per-row) - checking the reference app's own controller/service code whenever a business rule or message wording was ambiguous, and validating each real backend integration point against `$metadata.xml` rather than guessing at field types/nullability/constraints.
