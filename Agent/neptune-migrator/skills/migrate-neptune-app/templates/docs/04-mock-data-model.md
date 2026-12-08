# __APP_TITLE__ - Mock data model

All data in this app comes from `webapp/localService/`. Controllers only call `<AppName>MockDataService.js`; nothing reads the JSON files directly.

## Files
| File | Concept | Rows | Used by (service function) |
|---|---|---|---|

## Field origin
Field names are copied verbatim from the Neptune scripts - do not rename them.

| File.field | Type | Source (script / binding where it is read or written) |
|---|---|---|

## Edge cases included on purpose
<!-- e.g. a zero-stock row, a not-found key, a duplicate description pair - so validation paths can be tested. -->

## Seed data (testing convenience)
`mockdata/seed<Something>.json` pre-fills the working list **only on first run** (when nothing is cached yet), so Save/Delete/edit can be tried immediately without manual entry.
To remove it once a real backend exists: delete the seed file and the `load seed if cache empty` block in `<where>`. Nothing else depends on it.
