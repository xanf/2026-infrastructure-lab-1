import { createDbClient, migrateDb, resolveDbMode } from '@ticketbox/db';
import { createApp } from './app';
import { createRiskShieldClient } from './riskShieldClient';

const port = Number(process.env.PORT ?? 3939);

async function main(): Promise<void> {
  const db = await createDbClient();
  await migrateDb(db);

  // RiskShield живёт на этом же порту, поэтому адаптер ходит «по сети» сам к себе.
  const riskShieldClient = createRiskShieldClient(`http://127.0.0.1:${port}`);
  const app = createApp({ db, riskShieldClient });

  app.listen(port, (error) => {
    if (error) throw error;
    console.log(`[server] DB_MODE=${resolveDbMode()} · http://localhost:${port}/api/health`);
  });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
