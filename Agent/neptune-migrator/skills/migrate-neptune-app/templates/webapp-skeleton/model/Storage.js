sap.ui.define([], function () {
    "use strict";

    // If the source Neptune application had client-side caching enabled on any
    // panel/table model (setCacheType "IndexedDB", setEnableCache "true",
    // setInitLoad "cache"), window.localStorage is the browser-native
    // equivalent used throughout these migrations. Add one KEYS
    // entry per such model and load/save through this helper.
    var CACHE_PREFIX = "__APP_ID_CAMEL__.";

    var Storage = {
        KEYS: {
            // __MODEL_NAME__: CACHE_PREFIX + "__modelName__"
        },

        load: function (sKey, vDefault) {
            try {
                var sValue = window.localStorage.getItem(sKey);
                return sValue ? JSON.parse(sValue) : vDefault;
            } catch (e) {
                return vDefault;
            }
        },

        save: function (sKey, vValue) {
            try {
                window.localStorage.setItem(sKey, JSON.stringify(vValue));
            } catch (e) {
                // storage not available (e.g. private browsing quota) - fail silently,
                // the app keeps working in-memory for the current session only.
            }
        },

        clear: function (sKey) {
            try {
                window.localStorage.removeItem(sKey);
            } catch (e) {
                // ignore
            }
        }
    };

    return Storage;
});
