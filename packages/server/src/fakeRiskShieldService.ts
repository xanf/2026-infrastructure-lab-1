/**
 * Локальный фейк внешнего антифрод-партнёра RiskShield.
 * Монтируется в то же Express-приложение под /fake-riskshield/*.
 *
 * Ответ детерминированно зависит от userId:
 *   user-high-risk     → { riskScore: 88, flagged: true,  reasons: [...] }
 *   user-manual-review → { riskScore: null, flagged: false, reasons: [], manualReviewRequired: true }
 *   любой другой       → { riskScore: 12, flagged: false, reasons: [] }
 *
 * Задержка 100–250 мс, тоже детерминированная (по userId), чтобы демонстрации повторялись.
 */
import { Router } from 'express';

export const FAKE_RISK_SHIELD_PREFIX = '/fake-riskshield';

export function fakeRiskShieldResponseFor(userId: string): Record<string, unknown> {
  if (userId === 'user-high-risk') {
    return { riskScore: 88, flagged: true, reasons: ['velocity_abuse', 'mismatched_billing_region'] };
  }
  if (userId === 'user-manual-review') {
    return { riskScore: null, flagged: false, reasons: [], manualReviewRequired: true };
  }
  return { riskScore: 12, flagged: false, reasons: [] };
}

export function fakeRiskShieldDelayMs(userId: string): number {
  let hash = 0;
  for (const char of userId) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return 100 + (hash % 151);
}

export function createFakeRiskShieldRouter(): Router {
  const router = Router();
  router.post(`${FAKE_RISK_SHIELD_PREFIX}/check`, (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const userId = typeof body.userId === 'string' ? body.userId : '';
    if (!userId || typeof body.eventId !== 'string' || typeof body.totalCents !== 'number') {
      res.status(400).json({ error: 'bad_request', message: 'expected { userId, eventId, totalCents, itemCount }' });
      return;
    }
    setTimeout(() => {
      res.json(fakeRiskShieldResponseFor(userId));
    }, fakeRiskShieldDelayMs(userId));
  });
  return router;
}
