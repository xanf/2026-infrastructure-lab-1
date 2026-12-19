import { and, eq, inArray, sql } from 'drizzle-orm';
import { randomId, type DbClient } from '@ticketbox/db';
import { calcOrderTotal, type OrderItemInput, type PurchaseResult } from '@ticketbox/shared';
import type { RiskShieldClient } from './riskShieldClient';

export type { PurchaseResult } from '@ticketbox/shared';

/**
 * Покупка билетов.
 *
 * 1. Событие должно существовать и быть в продаже.
 * 2. Все тарифы должны существовать и принадлежать событию.
 * 3. Внутри одной транзакции с блокировкой строк тарифов: занятые места (confirmed + pending_review)
 *    плюс запрошенные не должны превышать capacity — иначе sold_out.
 * 4. Итог считается calcOrderTotal.
 * 5. Проверка RiskShield: flagged → заказ записывается как rejected и возвращается risk_check_failed;
 *    manualReviewRequired → pending_review (места бронируются); иначе → confirmed.
 */
export async function purchaseTickets(
  db: DbClient,
  riskShieldClient: RiskShieldClient,
  userId: string,
  eventId: string,
  items: OrderItemInput[],
): Promise<PurchaseResult> {
  const { events, ticketTiers, orders, orderItems } = db.schema;

  const [event] = await db.orm.select().from(events).where(eq(events.id, eventId));
  if (!event || event.status !== 'on_sale') {
    return { status: 'rejected', reason: 'event_not_on_sale' };
  }

  const requested = mergeItems(items);
  if (requested.length === 0) {
    return { status: 'rejected', reason: 'unknown_tier' };
  }
  const tierIds = requested.map((item) => item.tierId);
  const tiers = await db.orm.select().from(ticketTiers).where(inArray(ticketTiers.id, tierIds));
  if (tiers.length !== tierIds.length || tiers.some((tier) => tier.eventId !== eventId)) {
    return { status: 'rejected', reason: 'unknown_tier' };
  }

  const totals = calcOrderTotal(requested, tiers);
  const totalQuantity = requested.reduce((sum, item) => sum + item.quantity, 0);
  const priceByTier = new Map(tiers.map((tier) => [tier.id, tier.priceCents]));

  return db.transaction(async (tx) => {
    const lockQuery = tx.orm
      .select({ id: ticketTiers.id, capacity: ticketTiers.capacity })
      .from(ticketTiers)
      .where(inArray(ticketTiers.id, tierIds))
      .orderBy(ticketTiers.id);
    const lockedTiers = await (tx.mode === 'postgres' ? lockQuery.for('update') : lockQuery);
    const capacityByTier = new Map(lockedTiers.map((tier) => [tier.id, tier.capacity]));

    const reserved = await tx.orm
      .select({
        tierId: orderItems.tierId,
        quantity: sql<number>`cast(coalesce(sum(${orderItems.quantity}), 0) as integer)`,
      })
      .from(orderItems)
      .innerJoin(orders, eq(orders.id, orderItems.orderId))
      .where(and(inArray(orderItems.tierId, tierIds), inArray(orders.status, ['confirmed', 'pending_review'])))
      .groupBy(orderItems.tierId);
    const reservedByTier = new Map(reserved.map((row) => [row.tierId, Number(row.quantity)]));

    for (const item of requested) {
      const capacity = capacityByTier.get(item.tierId) ?? 0;
      const alreadyReserved = reservedByTier.get(item.tierId) ?? 0;
      if (alreadyReserved + item.quantity > capacity) {
        return { status: 'rejected', reason: 'sold_out' };
      }
    }

    const risk = await riskShieldClient.check({ userId, eventId, totalCents: totals.totalCents, itemCount: totalQuantity });

    const orderId = randomId('ord');
    const status = risk.flagged ? 'rejected' : risk.manualReviewRequired ? 'pending_review' : 'confirmed';

    await tx.orm.insert(orders).values({ id: orderId, userId, eventId, status, riskScore: risk.riskScore });
    await tx.orm.insert(orderItems).values(
      requested.map((item) => ({
        id: randomId('oi'),
        orderId,
        tierId: item.tierId,
        quantity: item.quantity,
        unitPriceCents: priceByTier.get(item.tierId)!,
      })),
    );

    if (status === 'rejected') return { status: 'rejected', reason: 'risk_check_failed' };
    if (status === 'pending_review') return { status: 'pending_review', orderId };
    return { status: 'confirmed', orderId, totalCents: totals.totalCents };
  });
}

/** Схлопывает повторяющиеся тарифы и отбрасывает позиции с нулевым количеством. */
function mergeItems(items: OrderItemInput[]): OrderItemInput[] {
  const byTier = new Map<string, number>();
  for (const item of items) {
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) continue;
    byTier.set(item.tierId, (byTier.get(item.tierId) ?? 0) + item.quantity);
  }
  return [...byTier].map(([tierId, quantity]) => ({ tierId, quantity }));
}
