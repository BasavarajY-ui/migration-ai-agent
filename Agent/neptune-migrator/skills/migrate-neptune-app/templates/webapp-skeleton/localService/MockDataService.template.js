sap.ui.define([], function () {
    "use strict";

    /*
     * Mock data layer - one Promise-returning function per original Neptune AJAX action,
     * named after the Neptune event (e.g. INITIALIZE -> initialize()).
     *
     * Rules (see references/MIGRATION-PLAYBOOK.md -> "Mock data layer"):
     * - Controllers call ONLY these functions, never the JSON files directly.
     * - Field names are copied verbatim from the Neptune scripts/bindings.
     * - Each function resolves with the exact shape a future OData call must produce,
     *   so swapping in a real backend later only changes this file
     *   (see docs/05-mock-data-to-odata.md).
     *
     * Rename this file to <AppName>MockDataService.js and replace the examples below.
     */

    var MODULE_ROOT = "__APP_ID_SLASHED__/localService/mockdata/";
    var LATENCY_MS = 300; // simulated backend round-trip, keeps busy indicators honest
    var _mCache = {};

    function _load(sFile) {
        if (!_mCache[sFile]) {
            _mCache[sFile] = fetch(sap.ui.require.toUrl(MODULE_ROOT + sFile))
                .then(function (oResponse) {
                    if (!oResponse.ok) {
                        throw new Error("Mock file not found: " + sFile);
                    }
                    return oResponse.json();
                });
        }
        // hand out a copy so callers can't mutate the cached master data
        return _mCache[sFile].then(function (vData) {
            return JSON.parse(JSON.stringify(vData));
        });
    }

    function _delay(vValue) {
        return new Promise(function (resolve) {
            setTimeout(function () { resolve(vValue); }, LATENCY_MS);
        });
    }

    return {
        /**
         * Example: Neptune AJAX action INITIALIZE.
         * @returns {Promise<{items: object[]}>}
         */
        initialize: function () {
            return _load("items.json").then(function (aItems) {
                return _delay({ items: aItems });
            });
        },

        /**
         * Example: Neptune AJAX action GET_ITEM - lookup by key, rejects when not found
         * (mirror the source script's own not-found handling and message).
         * @param {string} sKey the item key exactly as the source sends it
         * @returns {Promise<object>}
         */
        getItem: function (sKey) {
            return _load("items.json").then(function (aItems) {
                var oItem = aItems.find(function (o) { return o.KEY === sKey; });
                return oItem ? _delay(oItem) : Promise.reject(new Error("NOT_FOUND"));
            });
        }
    };
});
