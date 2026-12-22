import type { SwapStatus } from "./swaps.types";

export type ChatParticipant = {
  id: number;
  firstName: string;
  lastName: string;
};

export type ChatBook = {
  id: number;
  title: string;
  author: string;
  imageUrl: string | null;
};

export type ChatSwap = {
  id: number;
  status: SwapStatus;
  requesterId: number;
  ownerId: number;
  requester: ChatParticipant;
  owner: ChatParticipant;
  requestedBook: ChatBook;
  offeredBook: ChatBook | null;
  meetingDetails?: { address: string | null } | null;
};

export type ChatMessage = {
  id: number;
  conversationId: number;
  senderId: number;
  replyToId: number | null;
  body: string;
  createdAt: string;
  editedAt: string | null;
  deletedAt: string | null;
  readAt: string | null;
  sender: ChatParticipant;
  replyTo: ChatMessageReference | null;
};

export type ChatMessageReference = {
  id: number;
  senderId: number;
  body: string;
  deletedAt: string | null;
  sender: ChatParticipant;
};

export type ChatConversation = {
  id: number;
  swapRequest: ChatSwap;
  lastMessage: Pick<
    ChatMessage,
    "id" | "senderId" | "body" | "createdAt" | "readAt" | "deletedAt"
  > | null;
  unreadCount: number;
};
