import { and, eq, inArray, sql } from 'drizzle-orm';
import type { DbClient } from '@ticketbox/db';

/**
 * Возвращает { [tierId]: remaining } для всех тарифов события:
 * capacity минус сумма quantity по заказам со статусом confirmed или pending_review.
 */
export async function getTierAvailability(db: DbClient, eventId: string): Promise<Record<string, number>> {
  const { ticketTiers, orders, orderItems } = db.schema;

  const tiers = await db.orm
    .select({ id: ticketTiers.id, capacity: ticketTiers.capacity })
    .from(ticketTiers)
    .where(eq(ticketTiers.eventId, eventId));

  const reserved = await db.orm
    .select({
      tierId: orderItems.tierId,
      quantity: sql<number>`cast(coalesce(sum(${orderItems.quantity}), 0) as integer)`,
    })
    .from(orderItems)
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .where(and(eq(orders.eventId, eventId), inArray(orders.status, ['confirmed', 'pending_review'])))
    .groupBy(orderItems.tierId);

  const reservedByTier = new Map(reserved.map((r) => [r.tierId, Number(r.quantity)]));
  const availability: Record<string, number> = {};
  for (const tier of tiers) {
    availability[tier.id] = tier.capacity - (reservedByTier.get(tier.id) ?? 0);
  }
  return availability;
}
