import { createContext, createElement, useContext, type ReactNode } from 'react';
import { create, type StoreApi, type UseBoundStore } from 'zustand';

export interface CartItem {
  tierId: string;
  quantity: number;
}

export interface CartState {
  items: CartItem[];
  /** Снимок остатков с сервера на момент загрузки: { [tierId]: remaining }. */
  availability: Record<string, number>;
  addItem(tierId: string): void;
  removeItem(tierId: string): void;
  setAvailability(availability: Record<string, number>): void;
}

export type CartStore = UseBoundStore<StoreApi<CartState>>;

export function createCartStore(): CartStore {
  return create<CartState>()((set) => ({
    items: [],
    availability: {},
    addItem: (tierId) =>
      set((state) => {
        const existing = state.items.find((item) => item.tierId === tierId);
        const items = existing
          ? state.items.map((item) => (item.tierId === tierId ? { ...item, quantity: item.quantity + 1 } : item))
          : [...state.items, { tierId, quantity: 1 }];
        return { items };
      }),
    removeItem: (tierId) =>
      set((state) => ({
        items: state.items
          .map((item) => (item.tierId === tierId ? { ...item, quantity: item.quantity - 1 } : item))
          .filter((item) => item.quantity > 0),
      })),
    setAvailability: (availability) => set({ availability: { ...availability } }),
  }));
}

const CartStoreContext = createContext<CartStore | null>(null);

export function CartStoreProvider({ store, children }: { store: CartStore; children?: ReactNode }) {
  return createElement(CartStoreContext.Provider, { value: store }, children);
}

/** Хук чтения стора корзины из ближайшего <CartStoreProvider>. */
export function useCartStore<T>(selector: (state: CartState) => T): T {
  const store = useContext(CartStoreContext);
  if (!store) throw new Error('useCartStore must be used inside <CartStoreProvider>');
  return store(selector);
}

export {
  selectIsGroupDiscountEligible,
  selectOrderTotals,
  selectQuantityForTier,
  selectRemainingForTier,
  selectSubtotalCents,
  selectTotalQuantity,
} from './cartSelectors';
