import type { ApiResponse } from "@/types/apiResponse.types";
import type { ChatConversation, ChatMessage } from "@/types/conversations.types";
import axiosInstance from "../axiosInstance";

const readData = <T>(response: ApiResponse<T>, action: string): T => {
  if (!response.success || response.data === null) {
    throw new Error(response.message || `${action} failed.`);
  }
  return response.data;
};

export const conversationsApi = {
  getConversations: async (): Promise<ChatConversation[]> => {
    const response = await axiosInstance.get<
      ApiResponse<{ conversations: ChatConversation[] }>
    >("/conversations");
    return readData(response.data, "Getting conversations").conversations;
  },

  getMessages: async (
    conversationId: number,
    params: { cursor?: number; limit?: number } = {},
  ): Promise<{ messages: ChatMessage[]; nextCursor: number | null }> => {
    const response = await axiosInstance.get<
      ApiResponse<{ messages: ChatMessage[]; nextCursor: number | null }>
    >(`/conversations/${conversationId}/messages`, { params });
    return readData(response.data, "Getting messages");
  },

  sendMessage: async (
    conversationId: number,
    body: string,
    replyToId?: number,
  ): Promise<ChatMessage> => {
    const response = await axiosInstance.post<
      ApiResponse<{ message: ChatMessage }>
    >(`/conversations/${conversationId}/messages`, {
      body,
      ...(replyToId === undefined ? {} : { replyToId }),
    });
    return readData(response.data, "Sending message").message;
  },

  editMessage: async (
    conversationId: number,
    messageId: number,
    body: string,
  ): Promise<ChatMessage> => {
    const response = await axiosInstance.patch<
      ApiResponse<{ message: ChatMessage }>
    >(`/conversations/${conversationId}/messages/${messageId}`, { body });
    return readData(response.data, "Editing message").message;
  },

  deleteMessage: async (
    conversationId: number,
    messageId: number,
  ): Promise<ChatMessage> => {
    const response = await axiosInstance.delete<
      ApiResponse<{ message: ChatMessage }>
    >(`/conversations/${conversationId}/messages/${messageId}`);
    return readData(response.data, "Deleting message").message;
  },

  markRead: async (conversationId: number): Promise<number> => {
    const response = await axiosInstance.post<
      ApiResponse<{ updatedCount: number }>
    >(`/conversations/${conversationId}/read`);
    return readData(response.data, "Marking conversation as read").updatedCount;
  },
};
