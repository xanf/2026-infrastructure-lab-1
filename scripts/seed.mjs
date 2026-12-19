/**
 * Сброс + заливка канонического демо-состояния (раздел 5.2 ТЗ). Идемпотентен.
 * Применяет миграции перед заливкой, поэтому его достаточно и на пустой базе.
 */
import { loadDbPackage, log } from './_lib.mjs';

const { createDbClient, migrateDb, seedCanonicalDemoState, resolveDbMode } = await loadDbPackage();
const db = await createDbClient();
try {
  await migrateDb(db);
  await seedCanonicalDemoState(db);
  log(`каноническое демо-состояние засеяно (DB_MODE=${resolveDbMode()}): evt-jazz, evt-farewell, user-buyer-1, user-high-risk, user-manual-review`);
} finally {
  await db.close();
}
