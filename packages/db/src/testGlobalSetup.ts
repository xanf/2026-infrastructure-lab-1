/**
 * Vitest globalSetup: один свежий Postgres-контейнер (testcontainers) на весь тестовый прогон.
 * В аварийном режиме (DB_MODE=sqlite) ничего не поднимает — каждый worker создаёт свой временный файл.
 *
 * Подключается в vitest.config.ts пакетов, которым нужна база:
 *   globalSetup: ['../db/src/testGlobalSetup.ts']
 */
import type { TestProject } from 'vitest/node';
import { resolveDbMode } from './client';
import { startTestPostgres, type StartedTestPostgres } from './testHarness';

let started: StartedTestPostgres | undefined;

export async function setup(project: TestProject): Promise<void> {
  if (resolveDbMode() === 'sqlite') {
    project.provide('ticketboxTestDatabaseUrl', '');
    return;
  }
  started = await startTestPostgres();
  project.provide('ticketboxTestDatabaseUrl', started.connectionUri);
}

export async function teardown(): Promise<void> {
  await started?.stop();
  started = undefined;
}
