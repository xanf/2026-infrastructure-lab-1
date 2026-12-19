/**
 * Поднимает долгоживущий dev-Postgres из docker-compose.yml, если DB_MODE != sqlite,
 * и ждёт, пока он станет healthy. В sqlite-режиме ничего не делает.
 */
import { spawnSync } from 'node:child_process';
import { log, repoRoot } from './_lib.mjs';

const mode = (process.env.DB_MODE ?? 'postgres').toLowerCase();
if (mode === 'sqlite') {
  log('DB_MODE=sqlite — Docker не нужен, пропускаю docker compose.');
  process.exit(0);
}

const probe = spawnSync('docker', ['compose', 'version'], { cwd: repoRoot, stdio: 'pipe' });
if (probe.status !== 0) {
  console.error('[ticketbox] Docker Compose недоступен. Установите Docker или запустите с DB_MODE=sqlite (аварийный режим).');
  process.exit(1);
}

log('docker compose up -d --wait postgres …');
const up = spawnSync('docker', ['compose', 'up', '-d', '--wait', 'postgres'], { cwd: repoRoot, stdio: 'inherit' });
if (up.status !== 0) {
  console.error('[ticketbox] Не удалось поднять dev-Postgres. Проверьте, что Docker запущен, или используйте DB_MODE=sqlite.');
  process.exit(up.status ?? 1);
}
log('dev-Postgres готов: postgres://ticketbox:ticketbox@localhost:5439/ticketbox');
