/**
 * Каноническое демо-состояние (раздел 5.2 ТЗ). Идемпотентно: удаляет и заново создаёт
 * канонические строки (и всё, что на них ссылается), не дублируя их при повторном запуске.
 *
 * Используется `scripts/seed.mjs` (dev-режим) и может использоваться тестами
 * (например, для сценария конкурентной покупки последнего места на `tier-lastrow`).
 */
import { eq, inArray } from 'drizzle-orm';
import type { DbClient } from './client';
import { insertEvent, insertOrder, insertTier, insertUser } from './fixtures';
import { DEMO_PASSWORD, hashPassword } from './password';

export const CANONICAL = {
  users: {
    buyer: 'user-buyer-1',
    highRisk: 'user-high-risk',
    manualReview: 'user-manual-review',
    organizer: 'user-organizer-1',
    /** Отдельный демо-покупатель, на которого записан заранее засеянный заказ на 4 места в «Последнем ряду». */
    lastRowHolder: 'user-lastrow-holder',
  },
  events: { jazz: 'evt-jazz', farewell: 'evt-farewell' },
  tiers: { parterre: 'tier-parterre', balcony: 'tier-balcony', fanzone: 'tier-fanzone', lastrow: 'tier-lastrow' },
  password: DEMO_PASSWORD,
} as const;

export async function seedCanonicalDemoState(db: DbClient): Promise<void> {
  const userIds = Object.values(CANONICAL.users);
  const eventIds = Object.values(CANONICAL.events);

  await db.transaction(async (tx) => {
    const { orders, orderItems, ticketTiers, events, users } = tx.schema;

    // Удаляем всё, что ссылается на канонические строки, затем сами строки.
    const staleOrders = await tx.orm
      .select({ id: orders.id })
      .from(orders)
      .where(inArray(orders.eventId, eventIds));
    const staleOrdersByUser = await tx.orm
      .select({ id: orders.id })
      .from(orders)
      .where(inArray(orders.userId, userIds));
    const staleOrderIds = [...new Set([...staleOrders, ...staleOrdersByUser].map((o) => o.id))];
    if (staleOrderIds.length) {
      await tx.orm.delete(orderItems).where(inArray(orderItems.orderId, staleOrderIds));
      await tx.orm.delete(orders).where(inArray(orders.id, staleOrderIds));
    }
    await tx.orm.delete(ticketTiers).where(inArray(ticketTiers.eventId, eventIds));
    await tx.orm.delete(events).where(inArray(events.id, eventIds));
    await tx.orm.delete(events).where(eq(events.organizerId, CANONICAL.users.organizer));
    await tx.orm.delete(users).where(inArray(users.id, userIds));

    const passwordHash = hashPassword(DEMO_PASSWORD);
    await insertUser(tx, { id: CANONICAL.users.organizer, email: 'organizer1@example.test', role: 'organizer', passwordHash });
    await insertUser(tx, { id: CANONICAL.users.buyer, email: 'buyer1@example.test', role: 'buyer', passwordHash });
    await insertUser(tx, { id: CANONICAL.users.highRisk, email: 'high-risk@example.test', role: 'buyer', passwordHash });
    await insertUser(tx, { id: CANONICAL.users.manualReview, email: 'manual-review@example.test', role: 'buyer', passwordHash });
    await insertUser(tx, { id: CANONICAL.users.lastRowHolder, email: 'lastrow-holder@example.test', role: 'buyer', passwordHash });

    await insertEvent(tx, {
      id: CANONICAL.events.jazz,
      organizerId: CANONICAL.users.organizer,
      title: 'Ночной джаз-сет',
      venue: 'Клуб «Каверна»',
      startsAt: new Date('2026-10-17T19:00:00Z'),
      status: 'on_sale',
    });
    await insertTier(tx, { id: CANONICAL.tiers.parterre, eventId: CANONICAL.events.jazz, name: 'Партер', capacity: 40, priceCents: 150000 });
    await insertTier(tx, { id: CANONICAL.tiers.balcony, eventId: CANONICAL.events.jazz, name: 'Балкон', capacity: 100, priceCents: 80000 });
    await insertTier(tx, { id: CANONICAL.tiers.fanzone, eventId: CANONICAL.events.jazz, name: 'Fan-zone', capacity: 200, priceCents: 45000 });

    await insertEvent(tx, {
      id: CANONICAL.events.farewell,
      organizerId: CANONICAL.users.organizer,
      title: 'Прощальный концерт',
      venue: 'Дом культуры «Маяк»',
      startsAt: new Date('2026-11-05T20:00:00Z'),
      status: 'on_sale',
    });
    await insertTier(tx, { id: CANONICAL.tiers.lastrow, eventId: CANONICAL.events.farewell, name: 'Последний ряд', capacity: 5, priceCents: 60000 });
    // Заранее продано 4 из 5 мест — остаётся ровно одно.
    await insertOrder(tx, {
      id: 'ord-lastrow-presold',
      eventId: CANONICAL.events.farewell,
      userId: CANONICAL.users.lastRowHolder,
      status: 'confirmed',
      riskScore: 7,
      items: [{ tierId: CANONICAL.tiers.lastrow, quantity: 4 }],
    });
  });
}
