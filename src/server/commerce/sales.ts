/** Cash on delivery whose money has not been collected yet. Other payment methods can also be PENDING, so the method is always checked too. */
export const COD_DUE = { paymentMethod: "COD", paymentStatus: "PENDING" } as const;

/** Orders that count as a sale: paid, or placed as cash on delivery. A cancelled or refused COD order has paymentStatus CANCELLED and drops out. */
export const COUNTED_SALE = {
  status: { $nin: ["PENDING", "CANCELLED", "REFUNDED"] },
  $or: [{ paymentStatus: "CAPTURED" }, COD_DUE],
};
