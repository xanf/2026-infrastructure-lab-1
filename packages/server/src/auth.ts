import jwt from 'jsonwebtoken';
import type { NextFunction, Request, Response } from 'express';
import type { UserRole } from '@ticketbox/shared';

export interface AuthTokenPayload {
  sub: string;
  email: string;
  role: UserRole;
}

export const DEFAULT_JWT_SECRET = 'ticketbox-masterclass-demo-secret';

export function jwtSecret(): string {
  return process.env.JWT_SECRET ?? DEFAULT_JWT_SECRET;
}

export function signToken(payload: AuthTokenPayload): string {
  return jwt.sign(payload, jwtSecret(), { expiresIn: '12h' });
}

export function verifyToken(token: string): AuthTokenPayload | null {
  try {
    const decoded = jwt.verify(token, jwtSecret());
    if (typeof decoded !== 'object' || decoded === null || typeof decoded.sub !== 'string') return null;
    return { sub: decoded.sub, email: String(decoded.email), role: decoded.role as UserRole };
  } catch {
    return null;
  }
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthTokenPayload;
    }
  }
}

/** Middleware: требует заголовок Authorization: Bearer <jwt>, кладёт payload в req.auth. */
export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const header = req.header('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice('Bearer '.length) : '';
  const payload = token ? verifyToken(token) : null;
  if (!payload) {
    res.status(401).json({ error: 'unauthorized' });
    return;
  }
  req.auth = payload;
  next();
}
