import type { CartItem } from '@shared/types';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface CartState {
  items: CartItem[];
  notes: string;
  isDrawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  setDrawerOpen: (open: boolean) => void;
  addItem: (item: CartItem) => void;
  updateQuantity: (productId: string, variantSku: string | undefined, quantity: number) => void;
  removeItem: (productId: string, variantSku?: string) => void;
  setNotes: (notes: string) => void;
  clearCart: () => void;
}

function isSameLine(a: CartItem, productId: string, variantSku?: string): boolean {
  return a.productId === productId && (a.variantSku ?? '') === (variantSku ?? '');
}

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      notes: '',
      isDrawerOpen: false,
      openDrawer: () => set({ isDrawerOpen: true }),
      closeDrawer: () => set({ isDrawerOpen: false }),
      setDrawerOpen: (open) => set({ isDrawerOpen: open }),
      addItem: (incoming) =>
        set((state) => {
          const existingIndex = state.items.findIndex((i) =>
            isSameLine(i, incoming.productId, incoming.variantSku)
          );
          if (existingIndex === -1) {
            const clamped = Math.min(incoming.quantity, Math.max(1, incoming.maxAvailable));
            return {
              items: [...state.items, { ...incoming, quantity: clamped }],
            };
          }
          const updated = state.items.map((item, idx) => {
            if (idx !== existingIndex) return item;
            const nextQty = Math.min(
              item.quantity + incoming.quantity,
              Math.max(1, incoming.maxAvailable)
            );
            return { ...item, quantity: nextQty, maxAvailable: incoming.maxAvailable };
          });
          return { items: updated };
        }),
      updateQuantity: (productId, variantSku, quantity) =>
        set((state) => {
          if (quantity <= 0) {
            return {
              items: state.items.filter((i) => !isSameLine(i, productId, variantSku)),
            };
          }
          return {
            items: state.items.map((item) => {
              if (!isSameLine(item, productId, variantSku)) return item;
              return {
                ...item,
                quantity: Math.min(quantity, Math.max(1, item.maxAvailable)),
              };
            }),
          };
        }),
      removeItem: (productId, variantSku) =>
        set((state) => ({
          items: state.items.filter((i) => !isSameLine(i, productId, variantSku)),
        })),
      setNotes: (notes) => set({ notes }),
      clearCart: () => set({ items: [], notes: '' }),
    }),
    {
      name: 'storefront-cart-storage',
      partialize: (state) => ({ items: state.items, notes: state.notes }),
    }
  )
);
