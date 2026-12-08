# __APP_TITLE__ - Migration overview

## What the source app does
<!-- 3-6 sentences: who uses it, on which device, the main business flow, from the Neptune export (APPLID, DEVCLASS). -->

## Source
- Neptune application: `__NEPTUNE_APPLID__`
- Export file: `input-source/__SOURCE_FILE__`
- Size: <controls> controls, <pages> pages, <dialogs> dialogs, <n> AJAX actions, <n> global scripts

## Migration approach
- Target: SAPUI5 freestyle app, UI5 __UI5_VERSION__, `sap.m` (+ `sap.f` only if the source used `UI5_F`).
- Data: local mock data layer only (`localService/`); real OData is a later step (see 05).
- Standards applied: compact density, responsive by default, house conventions (see the migration playbook).

## Result at a glance
| Area | Status |
|---|---|
| Screens migrated | x / y |
| Dialogs migrated | x / y |
| AJAX actions → mock service functions | x / y |
| Dropped / adapted items | see 06 |

## Where to look next
02 architecture · 03 screen mapping · 04 mock data · 05 OData swap · 06 assumptions · 07 testing
