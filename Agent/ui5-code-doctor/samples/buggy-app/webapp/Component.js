sap.ui.define([
	"sap/ui/core/UIComponent",
	"sap/ui/model/json/JSONModel"
], function (UIComponent, JSONModel) {
	"use strict";

	return UIComponent.extend("demo.orders.Component", {
		metadata: {
			manifest: "json"
		},

		init: function () {
			UIComponent.prototype.init.apply(this, arguments);

			var aOrders = [];
			for (var i = 1; i <= 250; i++) {
				aOrders.push({
					id: i,
					customer: "Customer " + i,
					amount: (i * 13.5).toFixed(2),
					status: i % 3 === 0 ? "OPEN" : "CLOSED",
					note: ""
				});
			}
			this.setModel(new JSONModel({ orders: aOrders }), "orders");
		}
	});
});
