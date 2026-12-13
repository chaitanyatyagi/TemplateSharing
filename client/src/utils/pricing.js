// Single source of truth for order pricing on the client. The server recomputes
// the same way and is authoritative for the amount actually charged.
//
// Rules:
//   - GST: 18% of the paid subtotal (free ₹0 items contribute nothing).
//   - Platform fee: ₹3 per PAID item unit (free items incur no fee).
//   - A cart with only free items stays ₹0 and skips payment entirely.
export const GST_RATE = 0.18;
export const PLATFORM_FEE_PER_ITEM = 3;

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

export function computeOrderTotals(items = []) {
  let subtotal = 0;
  let paidUnits = 0;
  for (const it of items) {
    const price = Number(it.price) || 0;
    const qty = Number(it.quantity) > 0 ? Number(it.quantity) : 1;
    if (price > 0) {
      subtotal += price * qty;
      paidUnits += qty;
    }
  }
  subtotal = round2(subtotal);
  const gst = round2(subtotal * GST_RATE);
  const platformFee = paidUnits * PLATFORM_FEE_PER_ITEM;
  const total = round2(subtotal + gst + platformFee);
  return { subtotal, gst, platformFee, total, paidUnits };
}
