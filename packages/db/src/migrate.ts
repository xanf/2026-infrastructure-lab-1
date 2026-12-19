import { fileURLToPath } from 'node:url';
import { migrate as migratePg } from 'drizzle-orm/node-postgres/migrator';
import { migrate as migrateSqlite } from 'drizzle-orm/better-sqlite3/migrator';
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import type { DbClient } from './client';

/** Применяет миграции drizzle-kit (migrations-pg/ или migrations-sqlite/) к клиенту. */
export async function migrateDb(db: DbClient): Promise<void> {
  if (db.mode === 'postgres') {
    await migratePg(db.orm, { migrationsFolder: fileURLToPath(new URL('./migrations-pg', import.meta.url)) });
    return;
  }
  migrateSqlite(db.orm as unknown as BetterSQLite3Database, {
    migrationsFolder: fileURLToPath(new URL('./migrations-sqlite', import.meta.url)),
  });
}
