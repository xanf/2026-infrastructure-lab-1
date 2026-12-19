import type { DbClient } from '../client';
import { randomId } from '../ids';
import { DEMO_PASSWORD, hashPassword } from '../password';
import type { UserRow } from '../schema.pg';

/** Вставляет нового пользователя. Каждый вызов — новая независимая строка. */
export async function insertUser(db: DbClient, overrides: Partial<UserRow> = {}): Promise<UserRow> {
  const id = overrides.id ?? randomId('usr');
  const [row] = await db.orm
    .insert(db.schema.users)
    .values({
      id,
      email: overrides.email ?? `${id}@example.test`,
      passwordHash: overrides.passwordHash ?? hashPassword(DEMO_PASSWORD),
      role: overrides.role ?? 'buyer',
    })
    .returning();
  return row!;
}
