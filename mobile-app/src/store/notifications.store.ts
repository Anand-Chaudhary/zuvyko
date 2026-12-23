import { create } from "zustand";

import { notificationsApi } from "@/services/api/notifications.api";
import type { NotificationItem } from "@/types/notifications.types";

type NotificationsStore = {
  items: NotificationItem[];
  unreadCount: number;
  isLoading: boolean;
  error: string | null;
  fetchNotifications: () => Promise<void>;
  markRead: (id: number) => Promise<void>;
  markAllRead: () => Promise<void>;
};

const getErrorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : "Something went wrong.";

export const useNotificationsStore = create<NotificationsStore>((set) => ({
  items: [],
  unreadCount: 0,
  isLoading: false,
  error: null,

  fetchNotifications: async () => {
    set({ isLoading: true, error: null });
    try {
      const { notifications, unreadCount } =
        await notificationsApi.getNotifications();
      set({ items: notifications, unreadCount });
    } catch (error) {
      set({ error: getErrorMessage(error) });
      throw error;
    } finally {
      set({ isLoading: false });
    }
  },

  markRead: async (id) => {
    await notificationsApi.markRead(id);
    set((state) => ({
      items: state.items.map((item) =>
        item.id === id && !item.readAt
          ? { ...item, readAt: new Date().toISOString() }
          : item,
      ),
      unreadCount: Math.max(
        0,
        state.unreadCount -
          (state.items.some((item) => item.id === id && !item.readAt) ? 1 : 0),
      ),
    }));
  },

  markAllRead: async () => {
    await notificationsApi.markAllRead();
    const readAt = new Date().toISOString();
    set((state) => ({
      items: state.items.map((item) => ({ ...item, readAt: item.readAt ?? readAt })),
      unreadCount: 0,
    }));
  },
}));
