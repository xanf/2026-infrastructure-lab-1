/**
 * Setup-файл для тестов пакета server (подключён в vitest.config.ts → setupFiles).
 *
 *   testDb            — Drizzle-клиент к настоящей тестовой базе (Postgres в контейнере).
 *                       Всё, что вставлено в тесте через testDb, откатывается после теста.
 *   committedDb       — клиент без общей транзакции: записи реально коммитятся и видны другим
 *                       соединениям (нужно, когда в тесте несколько одновременных вызовов
 *                       работают с одними и теми же строками). Очищается после каждого теста.
 *   riskShieldClient  — настоящий HTTP-клиент RiskShield, направленный на локальный фейковый сервис,
 *                       который поднимается на случайном порту на время тестового файла.
 *   riskShieldBaseUrl — адрес этого сервиса (например, для перехвата запросов через MSW).
 *
 * Фабрики данных: insertUser / insertEvent / insertTier / insertOrder из '@ticketbox/db'.
 */
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { afterAll, beforeAll } from 'vitest';
import { registerTestDatabase } from '@ticketbox/db/testHarness';
import { createFakeRiskShieldRouter } from '../fakeRiskShieldService';
import { createRiskShieldClient, type RiskShieldClient } from '../riskShieldClient';

export const { testDb, committedDb } = registerTestDatabase();

let server: Server | undefined;
export let riskShieldBaseUrl = '';
export const riskShieldClient: RiskShieldClient = {
  check: (input) => createRiskShieldClient(riskShieldBaseUrl).check(input),
};

beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use(createFakeRiskShieldRouter());
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => resolve());
  });
  riskShieldBaseUrl = `http://127.0.0.1:${(server!.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve()));
});
