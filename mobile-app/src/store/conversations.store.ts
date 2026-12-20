import { create } from "zustand";

import { conversationsApi } from "@/services/api/conversations.api";
import type { ChatConversation } from "@/types/conversations.types";

type ConversationsStore = {
  conversations: ChatConversation[];
  isLoading: boolean;
  error: string | null;
  fetchConversations: () => Promise<ChatConversation[]>;
};

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong.";

export const useConversationsStore = create<ConversationsStore>((set) => ({
  conversations: [],
  isLoading: false,
  error: null,

  fetchConversations: async () => {
    set({ isLoading: true, error: null, conversations: [] });
    try {
      const conversations = await conversationsApi.getConversations();
      set({ conversations });
      return conversations;
    } catch (error) {
      set({ error: errorMessage(error) });
      throw error;
    } finally {
      set({ isLoading: false });
    }
  },
}));
