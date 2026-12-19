/** База, сид, сервер и клиент этого дерева. Порты и адрес базы приходят из .env (npm run tree:env). */
import { spawnSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { repoRoot } from './_lib.mjs';
import { assertFree } from './ports.mjs';

const run = (command, args) => {
  const { status } = spawnSync(command, args, { cwd: repoRoot, stdio: 'inherit' });
  if (status !== 0) process.exit(status ?? 1);
};

// В рабочем дереве .git — файл. Без своего .env оно взяло бы порты и базу основного.
const isTree = statSync(resolve(repoRoot, '.git')).isFile();
if (isTree && !existsSync(resolve(repoRoot, '.env'))) {
  console.error('this tree has no .env: run `npm run tree:env -- <name> <base port>`, do not copy .env from another tree');
  process.exit(1);
}

// До базы и до сида: tsx watch после ошибки порта живёт дальше, и клиент молча ушёл бы к чужому серверу.
await assertFree(
  [Number(process.env.PORT ?? 3939), Number(process.env.CLIENT_PORT ?? 5173)],
  'another tree or a leftover process owns it, do not stop it; give this tree its own ports with `npm run tree:env`',
);

run('node', ['scripts/db-up-if-needed.mjs']);
run('node', ['scripts/seed.mjs']);
run('npx', [
  '--no-install', 'concurrently', '--kill-others-on-fail', '-n', 'server,client', '-c', 'blue,green',
  'npm run dev --workspace=packages/server',
  'npm run dev --workspace=packages/client',
]);
