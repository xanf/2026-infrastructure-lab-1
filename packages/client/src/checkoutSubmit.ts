import type { OrderItemInput, PurchaseResult } from '@ticketbox/shared';
import { apiUrl } from './api';

export type CheckoutOutcome = PurchaseResult | { status: 'error'; message: string };

/** Отправляет заказ на POST /api/orders и возвращает результат, готовый для отображения. */
export async function checkoutSubmit(token: string, eventId: string, items: OrderItemInput[]): Promise<CheckoutOutcome> {
  let response: Response;
  try {
    response = await fetch(apiUrl('/api/orders'), {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ eventId, items }),
    });
  } catch (error) {
    return { status: 'error', message: error instanceof Error ? error.message : String(error) };
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return { status: 'error', message: `Сервер ответил HTTP ${response.status} без JSON` };
  }

  if (isPurchaseResult(body)) return body;
  const message = typeof body === 'object' && body && 'message' in body ? String((body as { message: unknown }).message) : '';
  return { status: 'error', message: message || `Неожиданный ответ сервера (HTTP ${response.status})` };
}

function isPurchaseResult(value: unknown): value is PurchaseResult {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  if (v.status === 'confirmed') return typeof v.orderId === 'string' && typeof v.totalCents === 'number';
  if (v.status === 'rejected') return typeof v.reason === 'string';
  if (v.status === 'pending_review') return typeof v.orderId === 'string';
  return false;
}
