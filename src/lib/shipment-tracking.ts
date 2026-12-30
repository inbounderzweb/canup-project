// Client-safe shipment constants (no server imports). Shipments are updated by staff in the admin; no courier is connected.

/** Everything `Order.shipments[].status` may hold. */
export const SHIPMENT_STATUS = [
  "PENDING", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERY_ATTEMPT_FAILED", "DELIVERED", "RETURNED",
] as const;

/** Shipment status that goes with an order status set by staff. */
export const SHIPMENT_STATUS_FOR_ORDER: Readonly<Record<string, (typeof SHIPMENT_STATUS)[number]>> = {
  OUT_FOR_DELIVERY: "OUT_FOR_DELIVERY", DELIVERED: "DELIVERED", DELIVERY_FAILED: "DELIVERY_ATTEMPT_FAILED", RETURNED: "RETURNED",
};

/** Recorded, and shown to the customer, when staff name nobody else: the store delivers the order itself. */
export const OWN_DELIVERY = "Canup delivery";
