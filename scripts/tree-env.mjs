/**
 * Пишет .env этого дерева: имя compose-проекта, порты и адрес базы.
 *   node scripts/tree-env.mjs <имя дерева> <базовый порт>
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { log, repoRoot } from './_lib.mjs';
import { assertFree } from './ports.mjs';

const [name, base] = [process.argv[2], Number(process.argv[3])];
if (!name || !Number.isInteger(base)) {
  console.error('usage: node scripts/tree-env.mjs <tree name> <base port>');
  process.exit(1);
}

const ports = { PORT: base, CLIENT_PORT: base + 1, DB_PORT: base + 2 };
await assertFree(Object.values(ports), 'pick another base port, do not stop its owner');

const env = {
  COMPOSE_PROJECT_NAME: `ticketbox-${name}`,
  ...ports,
  DATABASE_URL: `postgres://ticketbox:ticketbox@localhost:${ports.DB_PORT}/ticketbox`,
};
writeFileSync(resolve(repoRoot, '.env'), Object.entries(env).map(([k, v]) => `${k}=${v}\n`).join(''));
log(`.env: ${name} → client :${ports.CLIENT_PORT}, api :${ports.PORT}, db :${ports.DB_PORT}`);
