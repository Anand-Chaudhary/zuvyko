export type NotificationItem = {
  id: number;
  type: string;
  title: string;
  body: string;
  data: {
    swapId?: number;
    conversationId?: number;
    box?: "incoming" | "outgoing";
  } | null;
  readAt: string | null;
  createdAt: string;
};
