import axiosInstance from "@/services/axiosInstance";
import type { ApiResponse } from "@/types/apiResponse.types";

const readData = <T>(response: ApiResponse<T>, action: string): T => {
  if (!response.success || response.data === null) {
    throw new Error(response.message || `${action} failed.`);
  }
  return response.data as T;
};

export const safetyApi = {
  async blockUser(userId: number) {
    const response = await axiosInstance.post<ApiResponse<{ block: unknown }>>(
      `/blocks/${userId}`,
    );
    return readData(response.data, "Blocking user");
  },

  async unblockUser(userId: number) {
    const response = await axiosInstance.delete<ApiResponse<{ removedCount: number }>>(
      `/blocks/${userId}`,
    );
    return readData(response.data, "Unblocking user");
  },

  async reportUser(input: {
    targetUserId: number;
    bookId?: number;
    messageId?: number;
    reason: string;
    details?: string;
  }) {
    const response = await axiosInstance.post<ApiResponse<{ report: unknown }>>(
      "/reports",
      input,
    );
    return readData(response.data, "Reporting user");
  },
};
