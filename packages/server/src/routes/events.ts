import { eq } from 'drizzle-orm';
import { Router } from 'express';
import type { DbClient } from '@ticketbox/db';
import type { EventDto, TierDto } from '@ticketbox/shared';
import { getTierAvailability } from '../getTierAvailability';

export function createEventsRouter(db: DbClient): Router {
  const router = Router();
  const { events, ticketTiers } = db.schema;

  const toTierDto = (row: typeof ticketTiers.$inferSelect): TierDto => ({
    id: row.id,
    eventId: row.eventId,
    name: row.name,
    priceCents: row.priceCents,
    capacity: row.capacity,
  });

  router.get('/api/events', async (_req, res, next) => {
    try {
      const rows = await db.orm.select().from(events).where(eq(events.status, 'on_sale')).orderBy(events.startsAt);
      const tiers = await db.orm.select().from(ticketTiers).orderBy(ticketTiers.priceCents);
      const result: EventDto[] = rows.map((event) => ({
        id: event.id,
        title: event.title,
        venue: event.venue,
        startsAt: event.startsAt.toISOString(),
        status: event.status,
        tiers: tiers.filter((t) => t.eventId === event.id).map(toTierDto),
      }));
      res.json(result);
    } catch (error) {
      next(error);
    }
  });

  router.get('/api/events/:id', async (req, res, next) => {
    try {
      const [event] = await db.orm.select().from(events).where(eq(events.id, String(req.params.id)));
      if (!event) {
        res.status(404).json({ error: 'not_found' });
        return;
      }
      const tiers = await db.orm.select().from(ticketTiers).where(eq(ticketTiers.eventId, event.id)).orderBy(ticketTiers.priceCents);
      const result: EventDto = {
        id: event.id,
        title: event.title,
        venue: event.venue,
        startsAt: event.startsAt.toISOString(),
        status: event.status,
        tiers: tiers.map(toTierDto),
      };
      res.json(result);
    } catch (error) {
      next(error);
    }
  });

  router.get('/api/events/:id/availability', async (req, res, next) => {
    try {
      const eventId = String(req.params.id);
      const [event] = await db.orm.select({ id: events.id }).from(events).where(eq(events.id, eventId));
      if (!event) {
        res.status(404).json({ error: 'not_found' });
        return;
      }
      res.json(await getTierAvailability(db, eventId));
    } catch (error) {
      next(error);
    }
  });

  return router;
}
