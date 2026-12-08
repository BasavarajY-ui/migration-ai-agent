sap.ui.define([
    "sap/ui/core/mvc/Controller"
], function (Controller) {
    "use strict";

    return Controller.extend("__APP_ID_DOTTED__.controller.BaseController", {

        /**
         * Convenience method for accessing the router.
         * @returns {sap.ui.core.routing.Router} the router for this component
         */
        getRouter: function () {
            return this.getOwnerComponent().getRouter();
        },

        /**
         * Convenience method for getting the resource bundle text.
         * @param {string} sKey the i18n key
         * @param {array} [aArgs] placeholder values
         * @returns {string} the translated text
         */
        getText: function (sKey, aArgs) {
            var oBundle = this.getOwnerComponent().getModel("i18n").getResourceBundle();
            return oBundle.getText(sKey, aArgs);
        },

        /**
         * Convenience method for getting the view model by name.
         * @param {string} [sName] the model name
         * @returns {sap.ui.model.Model} the model instance
         */
        getModel: function (sName) {
            return this.getView().getModel(sName);
        },

        /**
         * Convenience method for setting the view model.
         * @param {sap.ui.model.Model} oModel the model instance
         * @param {string} [sName] the model name
         * @returns {sap.ui.core.mvc.Controller} the view instance
         */
        setModel: function (oModel, sName) {
            return this.getView().setModel(oModel, sName);
        }
    });
});
