import { createServer } from 'node:net';

// Vite слушает ::1, наш сервер — все адреса, Docker — 127.0.0.1. Свободен — значит свободен везде.
const hosts = [undefined, '127.0.0.1', '::1'];

const isTaken = (port, host) =>
  new Promise((done) => {
    const probe = createServer();
    probe.once('error', (error) => done(error.code === 'EADDRINUSE'));
    probe.listen({ port, host }, () => probe.close(() => done(false)));
  });

/** Останавливает запуск, если порт занят. Подсказка в конце написана для агента. */
export async function assertFree(ports, hint) {
  for (const port of ports) {
    for (const host of hosts) {
      if (!(await isTaken(port, host))) continue;
      console.error(`port ${port} is taken: ${hint}`);
      process.exit(1);
    }
  }
}
