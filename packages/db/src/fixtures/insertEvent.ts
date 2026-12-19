import type { DbClient } from '../client';
import { randomId } from '../ids';
import type { EventRow } from '../schema.pg';
import { insertUser } from './insertUser';

/**
 * Вставляет новое событие. По умолчанию — `status: 'on_sale'`, случайный id,
 * и новый организатор, если organizerId не передан.
 */
export async function insertEvent(db: DbClient, overrides: Partial<EventRow> = {}): Promise<EventRow> {
  const organizerId = overrides.organizerId ?? (await insertUser(db, { role: 'organizer' })).id;
  const id = overrides.id ?? randomId('evt');
  const [row] = await db.orm
    .insert(db.schema.events)
    .values({
      id,
      organizerId,
      title: overrides.title ?? `Событие ${id}`,
      venue: overrides.venue ?? 'Тестовая площадка',
      startsAt: overrides.startsAt ?? new Date('2026-12-31T19:00:00Z'),
      status: overrides.status ?? 'on_sale',
    })
    .returning();
  return row!;
}
