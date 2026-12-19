import { useEffect, useState, type FormEvent } from 'react';
import type { EventDto, LoginResponse, OrderItemInput, PurchaseRejectionReason } from '@ticketbox/shared';
import { fetchEvents, login } from './api';
import { checkoutSubmit, type CheckoutOutcome } from './checkoutSubmit';
import { formatRub } from './money';
import { TicketWidget } from './TicketWidget';

const REJECTION_TEXT: Record<PurchaseRejectionReason, string> = {
  event_not_on_sale: 'Событие не в продаже',
  unknown_tier: 'Неизвестный тариф',
  sold_out: 'Места закончились',
  risk_check_failed: 'Покупка заблокирована антифрод-проверкой',
};

export function App() {
  const [session, setSession] = useState<LoginResponse | null>(null);
  const [events, setEvents] = useState<EventDto[]>([]);
  const [eventsError, setEventsError] = useState('');
  const [selected, setSelected] = useState<EventDto | null>(null);
  const [outcome, setOutcome] = useState<CheckoutOutcome | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [widgetKey, setWidgetKey] = useState(0);

  useEffect(() => {
    fetchEvents()
      .then(setEvents)
      .catch((error: unknown) => setEventsError(error instanceof Error ? error.message : String(error)));
  }, []);

  const handleCheckout = async (items: OrderItemInput[]) => {
    if (!session || !selected) return;
    setSubmitting(true);
    setOutcome(null);
    try {
      setOutcome(await checkoutSubmit(session.token, selected.id, items));
    } finally {
      setSubmitting(false);
      // После ответа перечитываем остатки с сервера — виджет монтируется заново.
      setWidgetKey((key) => key + 1);
    }
  };

  return (
    <main className="page">
      <header className="page-header">
        <h1>🎟️ Билетная касса</h1>
        {session && (
          <div className="user-chip">
            <span>
              {session.user.email} · <code>{session.user.id}</code>
            </span>
            <button type="button" className="button secondary" onClick={() => setSession(null)}>
              Выйти
            </button>
          </div>
        )}
      </header>

      {!session ? (
        <LoginForm onLogin={setSession} />
      ) : (
        <>
          <section className="card">
            <h2>Афиша</h2>
            {eventsError && <p className="badge danger">Не удалось загрузить афишу: {eventsError}</p>}
            <div className="event-list">
              {events.map((event) => (
                <div key={event.id} className="card event-card">
                  <div>
                    <h3>{event.title}</h3>
                    <div className="muted">
                      {event.venue} · {new Date(event.startsAt).toLocaleString('ru-RU', { dateStyle: 'long', timeStyle: 'short' })}
                    </div>
                    <ul className="tier-list">
                      {event.tiers.map((tier) => (
                        <li key={tier.id}>
                          {tier.name} — {formatRub(tier.priceCents)}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <button
                    type="button"
                    className={`button${selected?.id === event.id ? ' secondary' : ''}`}
                    onClick={() => {
                      setSelected(event);
                      setOutcome(null);
                      setWidgetKey((key) => key + 1);
                    }}
                  >
                    {selected?.id === event.id ? 'Выбрано' : 'Купить билеты'}
                  </button>
                </div>
              ))}
            </div>
          </section>

          {selected && (
            <section className="card">
              <h2>{selected.title}</h2>
              <TicketWidget
                key={`${selected.id}-${widgetKey}`}
                eventId={selected.id}
                tiers={selected.tiers}
                onCheckout={handleCheckout}
                checkoutDisabled={submitting}
              />
            </section>
          )}

          {outcome && <OutcomePanel outcome={outcome} />}
        </>
      )}
    </main>
  );
}

function LoginForm({ onLogin }: { onLogin: (session: LoginResponse) => void }) {
  const [email, setEmail] = useState('buyer1@example.test');
  const [password, setPassword] = useState('demo');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      onLogin(await login(email, password));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card" onSubmit={submit}>
      <h2>Вход</h2>
      <p className="muted">
        Демо-пользователи: <code>buyer1@example.test</code>, <code>high-risk@example.test</code>,{' '}
        <code>manual-review@example.test</code>. Пароль у всех: <code>demo</code>.
      </p>
      <label className="field">
        Email
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" />
      </label>
      <label className="field">
        Пароль
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
      </label>
      {error && <p className="badge danger" role="alert">{error}</p>}
      <button type="submit" className="button" disabled={busy}>
        Войти
      </button>
    </form>
  );
}

function OutcomePanel({ outcome }: { outcome: CheckoutOutcome }) {
  return (
    <section className={`card result ${outcome.status}`} role="status" data-testid="checkout-outcome">
      {outcome.status === 'confirmed' && (
        <>
          <h2>✅ Заказ подтверждён</h2>
          <p>
            Номер заказа: <code>{outcome.orderId}</code>
          </p>
          <p>К оплате: {formatRub(outcome.totalCents)}</p>
        </>
      )}
      {outcome.status === 'rejected' && (
        <>
          <h2>⛔ Заказ отклонён</h2>
          <p>
            {REJECTION_TEXT[outcome.reason] ?? outcome.reason} (<code>{outcome.reason}</code>)
          </p>
        </>
      )}
      {outcome.status === 'pending_review' && (
        <>
          <h2>🕓 Заказ на ручной проверке</h2>
          <p>
            Номер заказа: <code>{outcome.orderId}</code>. Места забронированы, мы сообщим о решении.
          </p>
        </>
      )}
      {outcome.status === 'error' && (
        <>
          <h2>⚠️ Что-то пошло не так</h2>
          <p>{outcome.message}</p>
        </>
      )}
    </section>
  );
}
