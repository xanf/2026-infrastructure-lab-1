/**
 * Изоморфный расчёт стоимости заказа.
 * Используется и в браузере (живой предпросмотр в OrderSummary), и на сервере (purchaseTickets).
 *
 * subtotalCents = sum(item.quantity * tier.priceCents)
 * discountCents = totalQuantity >= 4 ? round(subtotal * 10%) : 0
 * totalCents    = subtotalCents - discountCents
 */
export const GROUP_DISCOUNT_MIN_QUANTITY = 4;
export const GROUP_DISCOUNT_RATE = 0.1;

export interface OrderTotals {
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
}

export function calcOrderTotal(
  items: { tierId: string; quantity: number }[],
  tiers: { id: string; priceCents: number }[],
): OrderTotals {
  const priceByTier = new Map(tiers.map((t) => [t.id, t.priceCents]));

  let subtotalCents = 0;
  let totalQuantity = 0;
  for (const item of items) {
    const price = priceByTier.get(item.tierId);
    if (price === undefined) {
      throw new Error(`calcOrderTotal: unknown tier "${item.tierId}"`);
    }
    subtotalCents += item.quantity * price;
    totalQuantity += item.quantity;
  }

  const discountCents =
    totalQuantity >= GROUP_DISCOUNT_MIN_QUANTITY ? Math.round(subtotalCents * GROUP_DISCOUNT_RATE) : 0;

  return { subtotalCents, discountCents, totalCents: subtotalCents - discountCents };
}
