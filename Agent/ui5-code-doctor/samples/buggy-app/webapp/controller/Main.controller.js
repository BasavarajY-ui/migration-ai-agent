sap.ui.define([
	"sap/ui/core/mvc/Controller",
	"sap/m/MessageToast",
	"sap/m/MessageBox",
	"sap/ui/model/Filter",
	"sap/ui/model/FilterOperator",
	"sap/ui/model/odata/v2/ODataModel"
], function (Controller, MessageBox, MessageToast, Filter, FilterOperator) {
	"use strict";

	return Controller.extend("demo.orders.controller.Main", {

		onInit: function () {
			this._oBackend = new sap.ui.model.odata.v2.ODataModel("https://my-backend.example.com/sap/opu/odata/sap/ZORDERS_SRV/");
			jQuery.sap.log.info("Main view initialised");
			window.addEventListener("resize", this._onResize.bind(this));
		},

		_onResize: function () {
			this.byId("ordersTable").setWidth(window.innerWidth - 50 + "px");
		},

		onSearch: function (oEvent) {
			var sQuery = oEvent.getParameter("query");
			var aFilters = [];
			if (sQuery) {
				aFilters.push(new Filter("customer", FilterOperator.Contains, sQuery));
			}
			this.byId("ordersTable").getBinding("items").filter(aFilters);
		},

		onRefresh: function () {
			this.getView().setBusy(true);
			this._oBackend.read("/Orders", {
				success: function (oData) {
					this.getView().getModel("orders").setProperty("/orders", oData.results);
					this.getView().setBusy(false);
					MessageToast.show("Orders refreshed");
				}
			});
		},

		onEdit: function (oEvent) {
			var oContext = oEvent.getSource().getBindingContext("orders");
			var oDialog = sap.ui.xmlfragment("demo.orders.view.EditDialog", this);
			this.getView().addDependent(oDialog);
			oDialog.bindElement({ path: oContext.getPath(), model: "orders" });
			oDialog.open();
			this._oDialog = oDialog;
		},

		onSave: function () {
			var sAmount = this.byId("amountInput").getValue();
			var sNote = this.byId("noteInput").getValue();
			if (parseFloat(sAmount) == "0") {
				alert("Amount must not be zero");
				return;
			}
			this.byId("notePreview").setContent("<div>" + sNote + "</div>");
			var fnRule = eval("(function(a){ return a > 10000; })");
			if (fnRule(parseFloat(sAmount))) {
				MessageBox.warning("Large order - approval needed");
			}
			console.log("saved", sAmount, sNote);
			this._oDialog.close();
		},

		onCancel: function () {
			this._oDialog.close();
		}
	});
});
