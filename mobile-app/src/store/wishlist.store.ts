import { create } from "zustand";

import { wishlistApi } from "@/services/api/wishlist.api";
import type { WishlistInput, WishlistItem } from "@/types/wishlist.types";

type WishlistStore = {
  items: WishlistItem[];
  isLoading: boolean;
  isSaving: boolean;
  error: string | null;
  fetchWishlist: () => Promise<WishlistItem[]>;
  createItem: (payload: WishlistInput) => Promise<WishlistItem>;
  updateItem: (id: number, payload: WishlistInput) => Promise<WishlistItem>;
  deleteItem: (id: number) => Promise<void>;
};

const getErrorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : "Something went wrong.";

export const useWishlistStore = create<WishlistStore>((set) => ({
  items: [],
  isLoading: false,
  isSaving: false,
  error: null,

  fetchWishlist: async () => {
    set({ isLoading: true, error: null });
    try {
      const items = await wishlistApi.getWishlist();
      set({ items });
      return items;
    } catch (error) {
      set({ error: getErrorMessage(error) });
      throw error;
    } finally {
      set({ isLoading: false });
    }
  },

  createItem: async (payload) => {
    set({ isSaving: true, error: null });
    try {
      const item = await wishlistApi.createWishlistItem(payload);
      set((state) => ({ items: [item, ...state.items] }));
      return item;
    } catch (error) {
      set({ error: getErrorMessage(error) });
      throw error;
    } finally {
      set({ isSaving: false });
    }
  },

  updateItem: async (id, payload) => {
    set({ isSaving: true, error: null });
    try {
      const item = await wishlistApi.updateWishlistItem(id, payload);
      set((state) => ({
        items: state.items.map((current) => (current.id === id ? item : current)),
      }));
      return item;
    } catch (error) {
      set({ error: getErrorMessage(error) });
      throw error;
    } finally {
      set({ isSaving: false });
    }
  },

  deleteItem: async (id) => {
    set({ isSaving: true, error: null });
    try {
      await wishlistApi.deleteWishlistItem(id);
      set((state) => ({ items: state.items.filter((item) => item.id !== id) }));
    } catch (error) {
      set({ error: getErrorMessage(error) });
      throw error;
    } finally {
      set({ isSaving: false });
    }
  },
}));
