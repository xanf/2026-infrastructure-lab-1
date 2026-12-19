/**
 * DbClient — тонкая обёртка над Drizzle, одинаковая для обоих режимов:
 *   DB_MODE=postgres (по умолчанию) — pg.Pool + drizzle-orm/node-postgres;
 *   DB_MODE=sqlite   (аварийный)    — better-sqlite3 + drizzle-orm/better-sqlite3.
 *
 * Прикладной код (purchaseTickets, getTierAvailability, фикстуры) пишется один раз против
 * `db.orm` (query builder) и `db.schema` (таблицы текущего диалекта) и не знает, какой
 * диалект под ним. Типы взяты от Postgres-версии; sqlite-экземпляры приводятся к ним —
 * таблицы и колонки в обеих схемах совпадают по именам и по прикладным типам значений.
 *
 * `transaction()` — единственный способ открыть транзакцию:
 *   postgres — настоящая транзакция на выделенном соединении пула, вложенные вызовы → savepoint;
 *   sqlite   — BEGIN IMMEDIATE на единственном соединении + мьютекс (одновременные транзакции
 *              выстраиваются в очередь), вложенные вызовы → savepoint.
 */
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import BetterSqlite3 from 'better-sqlite3';
import { drizzle as drizzleSqlite, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { drizzle as drizzlePg, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { pgTables } from './schema.pg';
import { sqliteTables } from './schema.sqlite';

export type DbMode = 'postgres' | 'sqlite';
export type Schema = typeof pgTables;
export type Orm = NodePgDatabase;

export interface DbClient {
  readonly mode: DbMode;
  /** Таблицы текущего диалекта (по именам совпадают с schema.pg.ts). */
  readonly schema: Schema;
  /** Drizzle query builder текущего соединения/транзакции. */
  readonly orm: Orm;
  /** Атомарно выполняет fn. Ошибка внутри fn откатывает транзакцию и пробрасывается наружу. */
  transaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T>;
  /** Удаляет все строки всех таблиц (в порядке, безопасном для внешних ключей). */
  deleteAllRows(): Promise<void>;
  /** Закрывает соединения. Имеет смысл только для корневого клиента. */
  close(): Promise<void>;
}

export interface CreateDbClientOptions {
  mode?: DbMode;
  /** postgres: строка подключения. */
  databaseUrl?: string;
  /** sqlite: путь к файлу или ':memory:'. */
  sqliteFile?: string;
}

export function resolveDbMode(env: NodeJS.ProcessEnv = process.env): DbMode {
  const raw = (env.DB_MODE ?? 'postgres').trim().toLowerCase();
  if (raw === 'postgres' || raw === 'postgresql' || raw === 'pg') return 'postgres';
  if (raw === 'sqlite') return 'sqlite';
  throw new Error(`Unknown DB_MODE="${env.DB_MODE}". Expected "postgres" (default) or "sqlite".`);
}

export const DEFAULT_DEV_DATABASE_URL = 'postgres://ticketbox:ticketbox@localhost:5439/ticketbox';
export const DEFAULT_DEV_SQLITE_FILE = './.data/ticketbox.dev.sqlite';

export async function createDbClient(options: CreateDbClientOptions = {}): Promise<DbClient> {
  const mode = options.mode ?? resolveDbMode();
  if (mode === 'postgres') {
    const pool = new pg.Pool({ connectionString: options.databaseUrl ?? process.env.DATABASE_URL ?? DEFAULT_DEV_DATABASE_URL });
    const orm = drizzlePg(pool);
    // Проверяем соединение сразу, чтобы ошибка конфигурации была видна в момент старта, а не в первом запросе.
    const probe = await pool.connect();
    probe.release();
    return createPgClient(orm, () => pool.end());
  }

  const file = options.sqliteFile ?? process.env.SQLITE_FILE ?? DEFAULT_DEV_SQLITE_FILE;
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const raw = new BetterSqlite3(file);
  raw.pragma('journal_mode = WAL');
  raw.pragma('foreign_keys = ON');
  raw.pragma('busy_timeout = 5000');
  return createSqliteRootClient(raw, drizzleSqlite(raw));
}

// ---------------------------------------------------------------------------------------------
// Postgres
// ---------------------------------------------------------------------------------------------

function createPgClient(orm: Orm, close: () => Promise<void>): DbClient {
  return {
    mode: 'postgres',
    schema: pgTables,
    orm,
    transaction: (fn) =>
      orm.transaction(async (tx) => fn(createPgClient(tx as unknown as Orm, async () => undefined))),
    deleteAllRows: () => deleteAllRowsWith(orm, pgTables),
    close,
  };
}

// ---------------------------------------------------------------------------------------------
// SQLite (аварийный режим)
// ---------------------------------------------------------------------------------------------

function createSqliteRootClient(raw: BetterSqlite3.Database, sqliteOrm: BetterSQLite3Database): DbClient {
  const orm = sqliteOrm as unknown as Orm;
  const schema = sqliteTables as unknown as Schema;
  // Очередь транзакций: better-sqlite3 — одно синхронное соединение, две «одновременные» транзакции
  // с await внутри перемешались бы. Поэтому они выполняются строго по очереди.
  let queue: Promise<unknown> = Promise.resolve();

  const client: DbClient = {
    mode: 'sqlite',
    schema,
    orm,
    transaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T> {
      const run = async (): Promise<T> => {
        raw.exec('BEGIN IMMEDIATE');
        try {
          const result = await fn(createSqliteTxClient(raw, orm, schema, 0));
          raw.exec('COMMIT');
          return result;
        } catch (error) {
          raw.exec('ROLLBACK');
          throw error;
        }
      };
      const result = queue.then(run, run);
      queue = result.then(
        () => undefined,
        () => undefined,
      );
      return result;
    },
    deleteAllRows: () => deleteAllRowsWith(orm, schema),
    close: async () => {
      raw.close();
    },
  };
  return client;
}

function createSqliteTxClient(raw: BetterSqlite3.Database, orm: Orm, schema: Schema, depth: number): DbClient {
  return {
    mode: 'sqlite',
    schema,
    orm,
    async transaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T> {
      const savepoint = `sp_${depth}`;
      raw.exec(`SAVEPOINT ${savepoint}`);
      try {
        const result = await fn(createSqliteTxClient(raw, orm, schema, depth + 1));
        raw.exec(`RELEASE SAVEPOINT ${savepoint}`);
        return result;
      } catch (error) {
        raw.exec(`ROLLBACK TO SAVEPOINT ${savepoint}`);
        raw.exec(`RELEASE SAVEPOINT ${savepoint}`);
        throw error;
      }
    },
    deleteAllRows: () => deleteAllRowsWith(orm, schema),
    close: async () => undefined,
  };
}

// ---------------------------------------------------------------------------------------------

async function deleteAllRowsWith(orm: Orm, schema: Schema): Promise<void> {
  await orm.delete(schema.orderItems);
  await orm.delete(schema.orders);
  await orm.delete(schema.ticketTiers);
  await orm.delete(schema.events);
  await orm.delete(schema.users);
}
