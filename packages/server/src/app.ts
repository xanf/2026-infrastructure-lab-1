import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import type { DbClient } from '@ticketbox/db';
import { createFakeRiskShieldRouter } from './fakeRiskShieldService';
import type { RiskShieldClient } from './riskShieldClient';
import { createAuthRouter } from './routes/auth';
import { createEventsRouter } from './routes/events';
import { createOrdersRouter } from './routes/orders';

export interface AppOptions {
  db: DbClient;
  riskShieldClient: RiskShieldClient;
  /** Монтировать ли фейковый RiskShield в это же приложение (в dev — да). */
  mountFakeRiskShield?: boolean;
}

/** Собирает Express-приложение: /api/* + (опционально) /fake-riskshield/* на одном порту. */
export function createApp({ db, riskShieldClient, mountFakeRiskShield = true }: AppOptions): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, dbMode: db.mode });
  });
  app.use(createAuthRouter(db));
  app.use(createEventsRouter(db));
  app.use(createOrdersRouter(db, riskShieldClient));
  if (mountFakeRiskShield) app.use(createFakeRiskShieldRouter());

  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error(error);
    res.status(500).json({ error: 'internal_error', message: error instanceof Error ? error.message : String(error) });
  });
  return app;
}
