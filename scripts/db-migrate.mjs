/** Применяет миграции к dev-базе (DB_MODE=postgres → DATABASE_URL, DB_MODE=sqlite → SQLITE_FILE). */
import { loadDbPackage, log } from './_lib.mjs';

const { createDbClient, migrateDb, resolveDbMode } = await loadDbPackage();
const db = await createDbClient();
try {
  await migrateDb(db);
  log(`миграции применены (DB_MODE=${resolveDbMode()})`);
} finally {
  await db.close();
}
