sap.ui.define([
    "sap/ui/core/UIComponent",
    "sap/ui/Device",
    "__APP_ID_SLASHED__/model/models"
], function (UIComponent, Device, models) {
    "use strict";

    return UIComponent.extend("__APP_ID_DOTTED__.Component", {
        metadata: {
            manifest: "json"
        },

        init: function () {
            // call the base component's init function
            UIComponent.prototype.init.apply(this, arguments);

            // set the device model
            this.setModel(models.createDeviceModel(), "device");

            // enable routing
            this.getRouter().initialize();
        }
    });
});
