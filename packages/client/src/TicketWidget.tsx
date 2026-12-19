import { useEffect, useState } from 'react';
import type { OrderItemInput, TierDto } from '@ticketbox/shared';
import type { AvailabilityDto } from '@ticketbox/shared';
import { CartStoreProvider, createCartStore } from './cartStore';
import { OrderSummary } from './OrderSummary';
import { TierPicker } from './TierPicker';

export interface TicketWidgetProps {
  eventId: string;
  tiers: TierDto[];
  onCheckout?: (items: OrderItemInput[]) => void;
  checkoutDisabled?: boolean;
}

/**
 * Виджет покупки: при монтировании грузит GET /api/events/:id/availability,
 * держит собственный стор корзины и рендерит степперы тарифов + живой подытог.
 */
export function TicketWidget({ eventId, tiers, onCheckout, checkoutDisabled }: TicketWidgetProps) {
  const [store] = useState(() => createCartStore());
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    fetch(new URL(`/api/events/${encodeURIComponent(eventId)}/availability`, window.location.origin))
      .then(async (response) => {
        if (!response.ok) throw new Error(`GET /api/events/${eventId}/availability → ${response.status}`);
        return (await response.json()) as AvailabilityDto;
      })
      .then((availability) => {
        if (cancelled) return;
        store.getState().setAvailability(availability);
        setStatus('ready');
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setErrorMessage(error instanceof Error ? error.message : String(error));
        setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [eventId, store]);

  if (status === 'loading') {
    return <p className="muted">Загружаем остатки мест…</p>;
  }
  if (status === 'error') {
    return (
      <p className="badge danger" role="alert">
        Не удалось загрузить остатки мест: {errorMessage}
      </p>
    );
  }

  return (
    <CartStoreProvider store={store}>
      <section className="ticket-widget" aria-label="Выбор билетов">
        <div>
          {tiers.map((tier) => (
            <TierPicker key={tier.id} tier={tier} />
          ))}
        </div>
        <OrderSummary tiers={tiers} onCheckout={onCheckout} checkoutDisabled={checkoutDisabled} />
      </section>
    </CartStoreProvider>
  );
}
