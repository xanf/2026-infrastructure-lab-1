import { describe, expect, it } from 'vitest';
import { calcOrderTotal } from './calcOrderTotal';

const tiers = [
  { id: 'tier-parterre', priceCents: 150000 },
  { id: 'tier-balcony', priceCents: 80000 },
  { id: 'tier-fanzone', priceCents: 45000 },
];

describe('calcOrderTotal', () => {
  it('returns zeros for an empty cart', () => {
    expect(calcOrderTotal([], tiers)).toEqual({ subtotalCents: 0, discountCents: 0, totalCents: 0 });
  });

  it('sums items by tier price without a discount below 4 tickets', () => {
    const result = calcOrderTotal(
      [
        { tierId: 'tier-parterre', quantity: 1 },
        { tierId: 'tier-balcony', quantity: 2 },
      ],
      tiers,
    );
    expect(result).toEqual({ subtotalCents: 310000, discountCents: 0, totalCents: 310000 });
  });

  it('applies a 10% group discount from 4 tickets in total', () => {
    const result = calcOrderTotal(
      [
        { tierId: 'tier-balcony', quantity: 2 },
        { tierId: 'tier-fanzone', quantity: 2 },
      ],
      tiers,
    );
    expect(result).toEqual({ subtotalCents: 250000, discountCents: 25000, totalCents: 225000 });
  });

  it('rounds the discount to whole cents', () => {
    const result = calcOrderTotal([{ tierId: 'odd', quantity: 5 }], [{ id: 'odd', priceCents: 1 }]);
    expect(result).toEqual({ subtotalCents: 5, discountCents: 1, totalCents: 4 });
  });

  it('throws for an unknown tier', () => {
    expect(() => calcOrderTotal([{ tierId: 'nope', quantity: 1 }], tiers)).toThrow(/unknown tier/);
  });
});
