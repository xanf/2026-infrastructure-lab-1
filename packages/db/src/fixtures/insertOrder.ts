import { inArray } from 'drizzle-orm';
import type { DbClient } from '../client';
import { randomId } from '../ids';
import type { OrderItemRow, OrderRow } from '../schema.pg';

export interface InsertOrderItemInput {
  tierId: string;
  quantity: number;
  /** По умолчанию — текущая цена тарифа из базы. */
  unitPriceCents?: number;
}

export interface InsertOrderInput extends Partial<OrderRow> {
  eventId: string;
  userId: string;
  items: InsertOrderItemInput[];
}

/**
 * Вставляет заказ вместе с позициями. По умолчанию `status: 'confirmed'`.
 * Возвращает строку заказа и вставленные позиции.
 */
export async function insertOrder(
  db: DbClient,
  input: InsertOrderInput,
): Promise<OrderRow & { items: OrderItemRow[] }> {
  const { eventId, userId, items, ...overrides } = input;
  const tierIds = [...new Set(items.map((i) => i.tierId))];
  const tiers = tierIds.length
    ? await db.orm.select().from(db.schema.ticketTiers).where(inArray(db.schema.ticketTiers.id, tierIds))
    : [];
  const priceByTier = new Map(tiers.map((t) => [t.id, t.priceCents]));

  return db.transaction(async (tx) => {
    const [order] = await tx.orm
      .insert(tx.schema.orders)
      .values({
        id: overrides.id ?? randomId('ord'),
        userId,
        eventId,
        status: overrides.status ?? 'confirmed',
        riskScore: overrides.riskScore ?? null,
        ...(overrides.createdAt ? { createdAt: overrides.createdAt } : {}),
      })
      .returning();

    const insertedItems: OrderItemRow[] = [];
    for (const item of items) {
      const unitPriceCents = item.unitPriceCents ?? priceByTier.get(item.tierId);
      if (unitPriceCents === undefined) {
        throw new Error(`insertOrder: tier "${item.tierId}" not found and unitPriceCents not given`);
      }
      const [row] = await tx.orm
        .insert(tx.schema.orderItems)
        .values({ id: randomId('oi'), orderId: order!.id, tierId: item.tierId, quantity: item.quantity, unitPriceCents })
        .returning();
      insertedItems.push(row!);
    }
    return { ...order!, items: insertedItems };
  });
}
