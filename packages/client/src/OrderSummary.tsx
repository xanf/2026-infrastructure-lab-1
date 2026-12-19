import { useMemo } from 'react';
import type { OrderItemInput, TierDto } from '@ticketbox/shared';
import { selectIsGroupDiscountEligible, selectOrderTotals, selectRemainingForTier, selectTotalQuantity, useCartStore } from './cartStore';
import { formatRub } from './money';

export interface OrderSummaryProps {
  tiers: TierDto[];
  onCheckout?: (items: OrderItemInput[]) => void;
  checkoutDisabled?: boolean;
}

export function OrderSummary({ tiers, onCheckout, checkoutDisabled = false }: OrderSummaryProps) {
  const items = useCartStore((state) => state.items);
  // Селектор возвращает новый объект — считаем его вне подписки стора, иначе zustand будет перерисовывать бесконечно.
  const totals = useMemo(() => selectOrderTotals({ items }, tiers), [items, tiers]);
  const totalQuantity = useCartStore((state) => selectTotalQuantity(state));
  const discountEligible = useCartStore((state) => selectIsGroupDiscountEligible(state));

  return (
    <div className="order-summary" data-testid="order-summary">
      <h3>Ваш заказ</h3>
      <div>
        {tiers.map((tier) => (
          <RemainingBadge key={tier.id} tier={tier} />
        ))}
      </div>
      {discountEligible && (
        <span className="badge discount" data-testid="group-discount-badge">
          🎉 Групповая скидка от 4 билетов
        </span>
      )}
      <div className="summary-row">
        <span>Билетов</span>
        <span data-testid="summary-quantity">{totalQuantity}</span>
      </div>
      <div className="summary-row">
        <span>Подытог</span>
        <span data-testid="summary-subtotal">{formatRub(totals.subtotalCents)}</span>
      </div>
      <div className="summary-row">
        <span>Скидка</span>
        <span data-testid="summary-discount">− {formatRub(totals.discountCents)}</span>
      </div>
      <div className="summary-row total">
        <span>Итого</span>
        <span data-testid="summary-total">{formatRub(totals.totalCents)}</span>
      </div>
      {onCheckout && (
        <p>
          <button type="button" className="button" disabled={checkoutDisabled || totalQuantity === 0} onClick={() => onCheckout(items)}>
            Оформить заказ
          </button>
        </p>
      )}
    </div>
  );
}

function RemainingBadge({ tier }: { tier: TierDto }) {
  const remaining = useCartStore((state) => selectRemainingForTier(state, tier.id));
  return (
    <span className={`badge${remaining <= 0 ? ' danger' : ''}`} data-testid={`remaining-${tier.id}`}>
      {tier.name} · Осталось: {remaining} мест
    </span>
  );
}
