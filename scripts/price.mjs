/** Четыре билета по 10.00: сколько стоит заказ и чей код это посчитал. */
import { calcOrderTotal } from '@ticketbox/shared/calcOrderTotal';

const order = calcOrderTotal([{ tierId: 'demo', quantity: 4 }], [{ id: 'demo', priceCents: 1000 }]);
console.log(`итого:    ${order.totalCents}`);
console.log(`посчитал: ${import.meta.resolve('@ticketbox/shared/calcOrderTotal')}`);
