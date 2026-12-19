import { calcOrderTotal, GROUP_DISCOUNT_MIN_QUANTITY, type OrderTotals } from '@ticketbox/shared';
import type { CartState } from './cartStore';

export function selectTotalQuantity(state: Pick<CartState, 'items'>): number {
  return state.items.reduce((sum, item) => sum + item.quantity, 0);
}

export function selectQuantityForTier(state: Pick<CartState, 'items'>, tierId: string): number {
  return state.items.find((item) => item.tierId === tierId)?.quantity ?? 0;
}

export function selectOrderTotals(state: Pick<CartState, 'items'>, tiers: { id: string; priceCents: number }[]): OrderTotals {
  return calcOrderTotal(state.items, tiers);
}

export function selectSubtotalCents(state: Pick<CartState, 'items'>, tiers: { id: string; priceCents: number }[]): number {
  return selectOrderTotals(state, tiers).subtotalCents;
}

export function selectIsGroupDiscountEligible(state: Pick<CartState, 'items'>): boolean {
  return selectTotalQuantity(state) >= GROUP_DISCOUNT_MIN_QUANTITY;
}

/** Сколько мест тарифа останется с учётом того, что покупатель уже положил в корзину. */
export function selectRemainingForTier(state: Pick<CartState, 'items' | 'availability'>, tierId: string): number {
  const available = state.availability[tierId] ?? 0;
  return available - selectQuantityForTier(state, tierId);
}
