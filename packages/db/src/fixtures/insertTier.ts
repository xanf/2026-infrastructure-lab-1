import type { DbClient } from '../client';
import { randomId } from '../ids';
import type { TierRow } from '../schema.pg';

/** Вставляет новый тариф события. `eventId` обязателен, остальное — с умолчаниями. */
export async function insertTier(
  db: DbClient,
  overrides: { eventId: string } & Partial<TierRow>,
): Promise<TierRow> {
  const id = overrides.id ?? randomId('tier');
  const [row] = await db.orm
    .insert(db.schema.ticketTiers)
    .values({
      id,
      eventId: overrides.eventId,
      name: overrides.name ?? `Тариф ${id}`,
      priceCents: overrides.priceCents ?? 100000,
      capacity: overrides.capacity ?? 100,
    })
    .returning();
  return row!;
}
