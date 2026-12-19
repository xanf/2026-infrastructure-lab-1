/**
 * Тестовый харнесс для настоящей базы данных.
 *
 *   startTestPostgres()      — поднимает эфемерный Postgres через testcontainers и применяет миграции
 *                              (вызывается из globalSetup, см. testGlobalSetup.ts);
 *   registerTestDatabase()   — регистрирует beforeAll/beforeEach/afterEach/afterAll в текущем
 *                              тестовом файле (или setup-файле) и возвращает клиентов:
 *
 *     testDb      — клиент, привязанный к транзакции, которая откатывается после каждого теста.
 *                   Всё, что тест вставил через testDb, исчезает само. Используй по умолчанию.
 *     committedDb — клиент корневого соединения без транзакции: его записи действительно
 *                   коммитятся и видны из других соединений. Нужен только там, где важна настоящая
 *                   конкуренция нескольких соединений (например, два одновременных вызова
 *                   purchaseTickets). Все строки удаляются после каждого теста.
 *
 * В аварийном режиме DB_MODE=sqlite оба клиента — одно и то же соединение к временному файлу
 * (по одному на worker), изоляция — удалением всех строк после каждого теста.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { afterAll, afterEach, beforeAll, beforeEach, inject } from 'vitest';
import { createDbClient, resolveDbMode, type DbClient, type Schema } from './client';
import { migrateDb } from './migrate';
import { pgTables } from './schema.pg';
import { sqliteTables } from './schema.sqlite';

export const TEST_POSTGRES_IMAGE = 'postgres:16-alpine';

declare module 'vitest' {
  export interface ProvidedContext {
    ticketboxTestDatabaseUrl: string;
  }
}

export interface StartedTestPostgres {
  connectionUri: string;
  stop(): Promise<void>;
}

export async function startTestPostgres(): Promise<StartedTestPostgres> {
  const container = await new PostgreSqlContainer(TEST_POSTGRES_IMAGE)
    .withDatabase('ticketbox_test')
    .withUsername('ticketbox')
    .withPassword('ticketbox')
    .start();
  const connectionUri = container.getConnectionUri();
  const db = await createDbClient({ mode: 'postgres', databaseUrl: connectionUri });
  try {
    await migrateDb(db);
  } finally {
    await db.close();
  }
  return {
    connectionUri,
    stop: async () => {
      await container.stop();
    },
  };
}

export interface TestDatabase {
  testDb: DbClient;
  committedDb: DbClient;
}

class RollbackSignal extends Error {
  constructor() {
    super('rollback');
  }
}

export function registerTestDatabase(): TestDatabase {
  let root: DbClient | undefined;
  let current: DbClient | undefined;
  let sqliteDir: string | undefined;
  let rollback: (() => void) | undefined;
  let txDone: Promise<void> | undefined;

  const requireRoot = (): DbClient => {
    if (!root) throw new Error('Test database is not ready yet (registerTestDatabase hooks have not run)');
    return root;
  };
  const requireCurrent = (): DbClient => current ?? requireRoot();

  beforeAll(async () => {
    if (resolveDbMode() === 'sqlite') {
      sqliteDir = mkdtempSync(join(tmpdir(), 'ticketbox-test-'));
      root = await createDbClient({ mode: 'sqlite', sqliteFile: join(sqliteDir, 'test.sqlite') });
      await migrateDb(root);
      return;
    }
    const url = readTestDatabaseUrl();
    root = await createDbClient({ mode: 'postgres', databaseUrl: url });
  });

  beforeEach(async () => {
    const db = requireRoot();
    if (db.mode === 'sqlite') {
      current = db;
      return;
    }
    await new Promise<void>((started, failed) => {
      txDone = db
        .transaction(async (tx) => {
          current = tx;
          started();
          await new Promise<void>((_resolve, reject) => {
            rollback = () => reject(new RollbackSignal());
          });
        })
        .catch((error: unknown) => {
          if (!(error instanceof RollbackSignal)) throw error;
        });
      txDone.catch(failed);
    });
  });

  afterEach(async () => {
    const db = requireRoot();
    if (db.mode === 'postgres') {
      rollback?.();
      rollback = undefined;
      await txDone;
      txDone = undefined;
    }
    current = undefined;
    await db.deleteAllRows();
  });

  afterAll(async () => {
    await root?.close();
    root = undefined;
    if (sqliteDir) rmSync(sqliteDir, { recursive: true, force: true });
  });

  return {
    testDb: proxyClient(requireCurrent),
    committedDb: proxyClient(requireRoot),
  };
}

function readTestDatabaseUrl(): string {
  let injected: string | undefined;
  try {
    injected = inject('ticketboxTestDatabaseUrl');
  } catch {
    injected = undefined;
  }
  const url = injected || process.env.TEST_DATABASE_URL;
  if (!url) {
    throw new Error(
      'No test Postgres available: make sure vitest.config.ts has globalSetup pointing to @ticketbox/db/testGlobalSetup ' +
        '(needs Docker), or run with DB_MODE=sqlite for the emergency mode.',
    );
  }
  return url;
}

function proxyClient(get: () => DbClient): DbClient {
  return {
    get mode() {
      return resolveDbMode();
    },
    // Схема зависит только от режима, поэтому доступна и до открытия соединения
    // (например, при деструктуризации таблиц на верхнем уровне тестового файла).
    get schema() {
      return resolveDbMode() === 'sqlite' ? (sqliteTables as unknown as Schema) : pgTables;
    },
    get orm() {
      return get().orm;
    },
    transaction: (fn) => get().transaction(fn),
    deleteAllRows: () => get().deleteAllRows(),
    close: async () => undefined,
  };
}
