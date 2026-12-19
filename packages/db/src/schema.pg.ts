/**
 * Основная схема базы данных (Postgres-диалект Drizzle).
 * Зеркало для аварийного режима — schema.sqlite.ts; держи их синхронными.
 */
import { integer, pgEnum, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

export const userRoleEnum = pgEnum('user_role', ['buyer', 'organizer']);
export const eventStatusEnum = pgEnum('event_status', ['draft', 'on_sale', 'closed']);
export const orderStatusEnum = pgEnum('order_status', ['confirmed', 'rejected', 'pending_review']);

export const users = pgTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: userRoleEnum('role').notNull().default('buyer'),
});

export const events = pgTable('events', {
  id: text('id').primaryKey(),
  organizerId: text('organizer_id')
    .notNull()
    .references(() => users.id),
  title: text('title').notNull(),
  venue: text('venue').notNull(),
  startsAt: timestamp('starts_at', { withTimezone: true, mode: 'date' }).notNull(),
  status: eventStatusEnum('status').notNull().default('draft'),
});

export const ticketTiers = pgTable('ticket_tiers', {
  id: text('id').primaryKey(),
  eventId: text('event_id')
    .notNull()
    .references(() => events.id),
  name: text('name').notNull(),
  priceCents: integer('price_cents').notNull(),
  capacity: integer('capacity').notNull(),
});

export const orders = pgTable('orders', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id),
  eventId: text('event_id')
    .notNull()
    .references(() => events.id),
  status: orderStatusEnum('status').notNull(),
  riskScore: integer('risk_score'),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
});

export const orderItems = pgTable('order_items', {
  id: text('id').primaryKey(),
  orderId: text('order_id')
    .notNull()
    .references(() => orders.id),
  tierId: text('tier_id')
    .notNull()
    .references(() => ticketTiers.id),
  quantity: integer('quantity').notNull(),
  unitPriceCents: integer('unit_price_cents').notNull(),
});

export const pgTables = { users, events, ticketTiers, orders, orderItems };

export type UserRow = typeof users.$inferSelect;
export type NewUserRow = typeof users.$inferInsert;
export type EventRow = typeof events.$inferSelect;
export type NewEventRow = typeof events.$inferInsert;
export type TierRow = typeof ticketTiers.$inferSelect;
export type NewTierRow = typeof ticketTiers.$inferInsert;
export type OrderRow = typeof orders.$inferSelect;
export type NewOrderRow = typeof orders.$inferInsert;
export type OrderItemRow = typeof orderItems.$inferSelect;
export type NewOrderItemRow = typeof orderItems.$inferInsert;
