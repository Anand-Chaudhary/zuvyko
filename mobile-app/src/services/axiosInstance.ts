import axios from "axios";
import * as SecureStore from "expo-secure-store";

// eslint-disable-next-line import/no-named-as-default-member
const axiosInstance = axios.create({
  baseURL: process.env.EXPO_PUBLIC_BACKEND_API_URL,
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: false,
});

axiosInstance.interceptors.request.use(
  async (config) => {
    const token = await SecureStore.getItemAsync("token");

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

axiosInstance.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error?.response?.status === 401) {
      console.log("401 Unauthorized - clearing token");
      await SecureStore.deleteItemAsync("token");
    }

    return Promise.reject(error);
  }
);

export const wsInstance = new WebSocket(process.env.EXPO_PUBLIC_WS_URL!);

export default axiosInstance;