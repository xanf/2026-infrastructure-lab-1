import { eq } from 'drizzle-orm';
import { Router } from 'express';
import { verifyPassword, type DbClient } from '@ticketbox/db';
import type { LoginRequest, LoginResponse } from '@ticketbox/shared';
import { signToken } from '../auth';

export function createAuthRouter(db: DbClient): Router {
  const router = Router();

  router.post('/api/login', async (req, res, next) => {
    try {
      const body = (req.body ?? {}) as Partial<LoginRequest>;
      if (typeof body.email !== 'string' || typeof body.password !== 'string') {
        res.status(400).json({ error: 'bad_request', message: 'expected { email, password }' });
        return;
      }
      const [user] = await db.orm.select().from(db.schema.users).where(eq(db.schema.users.email, body.email));
      if (!user || !verifyPassword(body.password, user.passwordHash)) {
        res.status(401).json({ error: 'invalid_credentials' });
        return;
      }
      const response: LoginResponse = {
        token: signToken({ sub: user.id, email: user.email, role: user.role }),
        user: { id: user.id, email: user.email, role: user.role },
      };
      res.json(response);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
