import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { insertEvent, insertOrder, insertTier, insertUser } from '../fixtures';
import { CANONICAL, seedCanonicalDemoState } from '../seed';
import { registerTestDatabase } from '../testHarness';

const { testDb, committedDb } = registerTestDatabase();

describe('fixtures against a real database', () => {
  it('insertUser creates an independent row on every call', async () => {
    const a = await insertUser(testDb);
    const b = await insertUser(testDb);
    expect(a.id).not.toBe(b.id);
    expect(a.email).not.toBe(b.email);
    const rows = await testDb.orm.select().from(testDb.schema.users);
    expect(rows.map((r) => r.id).sort()).toEqual([a.id, b.id].sort());
  });

  it('insertEvent defaults to on_sale and creates an organizer', async () => {
    const event = await insertEvent(testDb);
    expect(event.status).toBe('on_sale');
    const [organizer] = await testDb.orm
      .select()
      .from(testDb.schema.users)
      .where(eq(testDb.schema.users.id, event.organizerId));
    expect(organizer?.role).toBe('organizer');
  });

  it('insertOrder stores items with the current tier price by default', async () => {
    const buyer = await insertUser(testDb);
    const event = await insertEvent(testDb);
    const tier = await insertTier(testDb, { eventId: event.id, priceCents: 12345, capacity: 10 });
    const order = await insertOrder(testDb, {
      eventId: event.id,
      userId: buyer.id,
      items: [{ tierId: tier.id, quantity: 2 }],
    });
    expect(order.status).toBe('confirmed');
    expect(order.items).toHaveLength(1);
    expect(order.items[0]).toMatchObject({ tierId: tier.id, quantity: 2, unitPriceCents: 12345 });
  });

  it('rolls back everything a test inserted through testDb', async () => {
    const rows = await testDb.orm.select().from(testDb.schema.users);
    expect(rows).toHaveLength(0);
  });

  it('seedCanonicalDemoState is idempotent and leaves exactly one seat in tier-lastrow', async () => {
    await seedCanonicalDemoState(committedDb);
    await seedCanonicalDemoState(committedDb);
    const tiers = await committedDb.orm
      .select()
      .from(committedDb.schema.ticketTiers)
      .where(eq(committedDb.schema.ticketTiers.id, CANONICAL.tiers.lastrow));
    expect(tiers).toHaveLength(1);
    expect(tiers[0]!.capacity).toBe(5);
    const items = await committedDb.orm
      .select()
      .from(committedDb.schema.orderItems)
      .where(eq(committedDb.schema.orderItems.tierId, CANONICAL.tiers.lastrow));
    expect(items.reduce((sum, i) => sum + i.quantity, 0)).toBe(4);
  });

  it('cleans committedDb rows between tests', async () => {
    const rows = await committedDb.orm.select().from(committedDb.schema.events);
    expect(rows).toHaveLength(0);
  });
});
