sap.ui.define([
    "./BaseController"
], function (BaseController) {
    "use strict";

    return BaseController.extend("__APP_ID_DOTTED__.controller.App", {
        onInit: function () {
            // Root shell controller intentionally left minimal - all application
            // logic lives in the main screen's own view/controller.
        }
    });
});
