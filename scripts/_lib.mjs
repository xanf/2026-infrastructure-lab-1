import { register } from 'tsx/esm/api';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

export const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** Включает загрузку .ts-модулей (tsx) и возвращает функцию динамического импорта из пакетов. */
export function enableTypeScript() {
  register();
}

export async function loadDbPackage() {
  enableTypeScript();
  return import(resolve(repoRoot, 'packages/db/src/index.ts'));
}

export function log(message) {
  console.log(`[ticketbox] ${message}`);
}
