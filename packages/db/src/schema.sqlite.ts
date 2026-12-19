/**
 * Зеркальная схема для аварийного режима (DB_MODE=sqlite, better-sqlite3).
 * Те же таблицы и поля, что в schema.pg.ts, в ближайшем sqlite-эквиваленте:
 * enum-поля — text с ограничением на уровне типов приложения, timestamp — integer (мс).
 * Это техническая страховка, не витрина демонстрации.
 */
import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: text('role', { enum: ['buyer', 'organizer'] }).notNull().default('buyer'),
});

export const events = sqliteTable('events', {
  id: text('id').primaryKey(),
  organizerId: text('organizer_id')
    .notNull()
    .references(() => users.id),
  title: text('title').notNull(),
  venue: text('venue').notNull(),
  startsAt: integer('starts_at', { mode: 'timestamp_ms' }).notNull(),
  status: text('status', { enum: ['draft', 'on_sale', 'closed'] }).notNull().default('draft'),
});

export const ticketTiers = sqliteTable('ticket_tiers', {
  id: text('id').primaryKey(),
  eventId: text('event_id')
    .notNull()
    .references(() => events.id),
  name: text('name').notNull(),
  priceCents: integer('price_cents').notNull(),
  capacity: integer('capacity').notNull(),
});

export const orders = sqliteTable('orders', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id),
  eventId: text('event_id')
    .notNull()
    .references(() => events.id),
  status: text('status', { enum: ['confirmed', 'rejected', 'pending_review'] }).notNull(),
  riskScore: integer('risk_score'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const orderItems = sqliteTable('order_items', {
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

export const sqliteTables = { users, events, ticketTiers, orders, orderItems };
