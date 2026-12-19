import { Router } from 'express';
import type { DbClient } from '@ticketbox/db';
import type { CreateOrderRequest, OrderItemInput } from '@ticketbox/shared';
import { requireAuth } from '../auth';
import { purchaseTickets } from '../purchaseTickets';
import type { RiskShieldClient } from '../riskShieldClient';

/**
 * POST /api/orders — оформление заказа текущим пользователем (JWT).
 * Тело: { eventId, items: [{ tierId, quantity }] }. Ответ: PurchaseResult (см. @ticketbox/shared).
 */
export function createOrdersRouter(db: DbClient, riskShieldClient: RiskShieldClient): Router {
  const router = Router();

  router.post('/api/orders', requireAuth, async (req, res, next) => {
    try {
      const body = (req.body ?? {}) as Partial<CreateOrderRequest>;
      if (typeof body.eventId !== 'string' || !Array.isArray(body.items) || !body.items.every(isOrderItemInput)) {
        res.status(400).json({ error: 'bad_request', message: 'expected { eventId, items: [{ tierId, quantity }] }' });
        return;
      }
      const result = await purchaseTickets(db, riskShieldClient, req.auth!.sub, body.eventId, body.items);
      res.status(result.status === 'rejected' ? 409 : 201).json(result);
    } catch (error) {
      next(error);
    }
  });

  return router;
}

function isOrderItemInput(value: unknown): value is OrderItemInput {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as OrderItemInput).tierId === 'string' &&
    Number.isInteger((value as OrderItemInput).quantity) &&
    (value as OrderItemInput).quantity >= 0
  );
}
