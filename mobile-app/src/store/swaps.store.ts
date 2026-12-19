import { create } from "zustand";

import { swapsApi, type SwapBox } from "@/services/api/swaps.api";
import type {
  CreateSwapRequest,
  SwapRequest,
} from "@/types/swaps.types";

type SwapsStore = {
  incoming: SwapRequest[];
  outgoing: SwapRequest[];
  isLoading: boolean;
  isMutating: boolean;
  error: string | null;
  fetchSwaps: (box: SwapBox) => Promise<SwapRequest[]>;
  createRequest: (payload: CreateSwapRequest) => Promise<SwapRequest>;
  acceptRequest: (id: number) => Promise<SwapRequest>;
  declineRequest: (id: number) => Promise<SwapRequest>;
  cancelRequest: (id: number) => Promise<SwapRequest>;
  completeRequest: (id: number) => Promise<SwapRequest>;
};

const getErrorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : "Something went wrong.";

function replaceRequest(items: SwapRequest[], request: SwapRequest) {
  return items.map((item) => (item.id === request.id ? request : item));
}

export const useSwapsStore = create<SwapsStore>((set) => ({
  incoming: [],
  outgoing: [],
  isLoading: false,
  isMutating: false,
  error: null,

  fetchSwaps: async (box) => {
    set({ isLoading: true, error: null });
    try {
      const swaps = await swapsApi.getSwapRequests(box);
      set(box === "incoming" ? { incoming: swaps } : { outgoing: swaps });
      return swaps;
    } catch (error) {
      set({ error: getErrorMessage(error) });
      throw error;
    } finally {
      set({ isLoading: false });
    }
  },

  createRequest: async (payload) => {
    set({ isMutating: true, error: null });
    try {
      const request = await swapsApi.createSwapRequest(payload);
      set((state) => ({ outgoing: [request, ...state.outgoing] }));
      return request;
    } catch (error) {
      set({ error: getErrorMessage(error) });
      throw error;
    } finally {
      set({ isMutating: false });
    }
  },

  acceptRequest: async (id) => {
    set({ isMutating: true, error: null });
    try {
      const request = await swapsApi.acceptSwapRequest(id);
      set((state) => ({
        incoming: replaceRequest(state.incoming, request),
        outgoing: replaceRequest(state.outgoing, request),
      }));
      return request;
    } catch (error) {
      set({ error: getErrorMessage(error) });
      throw error;
    } finally {
      set({ isMutating: false });
    }
  },

  declineRequest: async (id) => {
    set({ isMutating: true, error: null });
    try {
      const request = await swapsApi.declineSwapRequest(id);
      set((state) => ({
        incoming: replaceRequest(state.incoming, request),
        outgoing: replaceRequest(state.outgoing, request),
      }));
      return request;
    } catch (error) {
      set({ error: getErrorMessage(error) });
      throw error;
    } finally {
      set({ isMutating: false });
    }
  },

  cancelRequest: async (id) => {
    set({ isMutating: true, error: null });
    try {
      const request = await swapsApi.cancelSwapRequest(id);
      set((state) => ({
        incoming: replaceRequest(state.incoming, request),
        outgoing: replaceRequest(state.outgoing, request),
      }));
      return request;
    } catch (error) {
      set({ error: getErrorMessage(error) });
      throw error;
    } finally {
      set({ isMutating: false });
    }
  },

  completeRequest: async (id) => {
    set({ isMutating: true, error: null });
    try {
      const request = await swapsApi.completeSwapRequest(id);
      set((state) => ({
        incoming: replaceRequest(state.incoming, request),
        outgoing: replaceRequest(state.outgoing, request),
      }));
      return request;
    } catch (error) {
      set({ error: getErrorMessage(error) });
      throw error;
    } finally {
      set({ isMutating: false });
    }
  },
}));
