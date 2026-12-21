import axiosInstance from "@/services/axiosInstance";
import type { ApiResponse } from "@/types/apiResponse.types";

export type PushPlatform = "ios" | "android" | "web";

function readData<T>(response: ApiResponse<T>, fallback: string): T {
  if (!response.success || response.data === null) {
    throw new Error(response.message || fallback);
  }
  return response.data as T;
}

export const pushApi = {
  async register(token: string, platform: PushPlatform) {
    const response = await axiosInstance.post<ApiResponse<{ pushToken: unknown }>>(
      "/push-tokens",
      { token, platform },
    );
    return readData(response.data, "Registering push notifications");
  },

  async remove(token?: string) {
    const response = await axiosInstance.delete<ApiResponse<{ removedCount: number }>>(
      "/push-tokens",
      { data: token ? { token } : undefined },
    );
    return readData(response.data, "Removing push notifications");
  },

  async getSetting() {
    const response = await axiosInstance.get<ApiResponse<{ pushEnabled: boolean }>>(
      "/push-tokens/settings",
    );
    return readData(response.data, "Getting push notification setting");
  },

  async setSetting(enabled: boolean) {
    const response = await axiosInstance.patch<ApiResponse<{ pushEnabled: boolean }>>(
      "/push-tokens/settings",
      { enabled },
    );
    return readData(response.data, "Updating push notification setting");
  },
};
