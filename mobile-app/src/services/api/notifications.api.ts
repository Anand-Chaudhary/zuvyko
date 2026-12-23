import type { ApiResponse } from "@/types/apiResponse.types";
import type { NotificationItem } from "@/types/notifications.types";
import axiosInstance from "../axiosInstance";

const readData = <T>(response: ApiResponse<T>, action: string): T => {
  if (!response.success || response.data === null) {
    throw new Error(response.message || `${action} failed.`);
  }
  return response.data;
};

const getNotifications = async () => {
  const response = await axiosInstance.get<
    ApiResponse<{ notifications: NotificationItem[]; unreadCount: number }>
  >("/notifications");
  return readData(response.data, "Getting notifications");
};

const markRead = async (id: number) => {
  const response = await axiosInstance.patch<ApiResponse<null>>(
    `/notifications/${id}/read`,
  );
  if (!response.data.success) {
    throw new Error(response.data.message || "Marking notification as read failed.");
  }
};

const markAllRead = async () => {
  const response = await axiosInstance.post<
    ApiResponse<{ updatedCount: number }>
  >("/notifications/read-all");
  return readData(response.data, "Marking notifications as read");
};

export const notificationsApi = {
  getNotifications,
  markRead,
  markAllRead,
};
