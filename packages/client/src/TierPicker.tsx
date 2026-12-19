import type { TierDto } from '@ticketbox/shared';
import { selectQuantityForTier, selectRemainingForTier, useCartStore } from './cartStore';
import { formatRub } from './money';

export function TierPicker({ tier }: { tier: TierDto }) {
  const quantity = useCartStore((state) => selectQuantityForTier(state, tier.id));
  const remaining = useCartStore((state) => selectRemainingForTier(state, tier.id));
  const addItem = useCartStore((state) => state.addItem);
  const removeItem = useCartStore((state) => state.removeItem);

  return (
    <div className="tier-picker" data-testid={`tier-picker-${tier.id}`}>
      <div>
        <div className="tier-picker__name">{tier.name}</div>
        <div className="muted">{formatRub(tier.priceCents)} за билет</div>
      </div>
      <div className="stepper" role="group" aria-label={`Количество: ${tier.name}`}>
        <button type="button" onClick={() => removeItem(tier.id)} disabled={quantity === 0} aria-label={`Убрать билет: ${tier.name}`}>
          −
        </button>
        <output aria-label={`Выбрано: ${tier.name}`}>{quantity}</output>
        <button type="button" onClick={() => addItem(tier.id)} disabled={remaining <= 0} aria-label={`Добавить билет: ${tier.name}`}>
          +
        </button>
      </div>
    </div>
  );
}
