/** Общие типы, которые пересекают границу «сервер ↔ клиент». */

export type UserRole = 'buyer' | 'organizer';
export type EventStatus = 'draft' | 'on_sale' | 'closed';
export type OrderStatus = 'confirmed' | 'rejected' | 'pending_review';

export interface OrderItemInput {
  tierId: string;
  quantity: number;
}

export type PurchaseRejectionReason = 'event_not_on_sale' | 'unknown_tier' | 'sold_out' | 'risk_check_failed';

/** Результат purchaseTickets и тело ответа POST /api/orders основного приложения. */
export type PurchaseResult =
  | { status: 'confirmed'; orderId: string; totalCents: number }
  | { status: 'rejected'; reason: PurchaseRejectionReason }
  | { status: 'pending_review'; orderId: string };

/** DTO тарифа, отдаваемое клиенту в GET /api/events и GET /api/events/:id. */
export interface TierDto {
  id: string;
  eventId: string;
  name: string;
  priceCents: number;
  capacity: number;
}

export interface EventDto {
  id: string;
  title: string;
  venue: string;
  startsAt: string;
  status: EventStatus;
  tiers: TierDto[];
}

/** GET /api/events/:id/availability → { [tierId]: remaining } */
export type AvailabilityDto = Record<string, number>;

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  user: { id: string; email: string; role: UserRole };
}

export interface CreateOrderRequest {
  eventId: string;
  items: OrderItemInput[];
}
