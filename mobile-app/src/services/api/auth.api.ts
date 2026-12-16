import axios from "axios";

import type { ApiResponse } from "@/types/apiResponse.types";
import type {
  AuthResponseData,
  AuthUser,
  LoginRequest,
  RegisterRequest,
  VerifyOtpRequest,
} from "@/types/auth.types";
import axiosInstance from "../axiosInstance";

const readData = <T>(response: ApiResponse<T>, action: string): T => {
  if (!response.success || response.data === null) {
    throw new Error(response.message || `${action} failed.`);
  }

  return response.data;
};

const readMessage = (response: ApiResponse<null>, action: string): string => {
  if (!response.success) {
    throw new Error(response.message || `${action} failed.`);
  }

  return response.message;
};

export const getAuthErrorMessage = (error: unknown): string => {
  if (axios.isAxiosError<ApiResponse>(error)) {
    return error.response?.data?.message || error.message;
  }

  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
};

const login = async (credentials: LoginRequest): Promise<AuthResponseData> => {
  const response = await axiosInstance.post<ApiResponse<AuthResponseData>>(
    "/auth/login",
    credentials,
  );
  return readData(response.data, "Login");
};

const register = async (
  payload: RegisterRequest,
): Promise<AuthResponseData> => {
  const response = await axiosInstance.post<ApiResponse<AuthResponseData>>(
    "/auth/register",
    payload,
  );
  return readData(response.data, "Registration");
};

const verifyOtp = async (
  payload: VerifyOtpRequest,
): Promise<AuthResponseData> => {
  const response = await axiosInstance.post<ApiResponse<AuthResponseData>>(
    "/auth/verify-otp",
    payload,
  );
  return readData(response.data, "OTP verification");
};

const resendOtp = async (email: string): Promise<string> => {
  const response = await axiosInstance.post<ApiResponse<null>>(
    "/auth/resend-otp",
    { email },
  );
  return readMessage(response.data, "Resending the OTP");
};

const logout = async (): Promise<string> => {
  const response = await axiosInstance.post<ApiResponse<null>>("/auth/logout");
  return readMessage(response.data, "Logout");
};

const getProfile = async (): Promise<AuthUser> => {
  const response = await axiosInstance.get<ApiResponse<{ user: AuthUser }>>(
    "/auth/profile",
  );
  return readData(response.data, "Getting the profile").user;
};

const getMe = async (): Promise<AuthUser> => {
  const response = await axiosInstance.get<ApiResponse<{ user: AuthUser }>>(
    "/auth/me",
  );
  return readData(response.data, "Getting the current user").user;
};

const refreshToken = async (): Promise<AuthResponseData> => {
  const response = await axiosInstance.post<ApiResponse<AuthResponseData>>(
    "/auth/refresh",
  );
  return readData(response.data, "Refreshing the token");
};

export const authApi = {
  login,
  register,
  verifyOtp,
  resendOtp,
  logout,
  getProfile,
  getMe,
  refreshToken,
};
