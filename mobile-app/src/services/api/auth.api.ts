import axios from "axios";

import type { ApiResponse } from "@/types/apiResponse.types";
import type {
  AuthResponseData,
  AuthUser,
  LoginRequest,
  ProfileImageUpload,
  RegisterRequest,
  UpdateLocationRequest,
  UpdateProfileRequest,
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

type NativeProfileImage = {
  uri: string;
  name: string;
  type: string;
};

type NativeFormData = FormData & {
  append(name: string, value: NativeProfileImage): void;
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

const deleteAccount = async (): Promise<string> => {
  const response = await axiosInstance.delete<ApiResponse<null>>(
    "/account-deletion",
  );
  return readMessage(response.data, "Deleting the account");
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

const updateProfile = async (
  payload: UpdateProfileRequest,
): Promise<AuthUser> => {
  const { profileImage, ...profileData } = payload;

  if (!profileImage) {
    const response = await axiosInstance.patch<
      ApiResponse<{ user: AuthUser }>
    >("/auth/profile", profileData);
    return readData(response.data, "Updating the profile").user;
  }

  const formData = new FormData();
  Object.entries(profileData).forEach(([key, value]) => {
    if (value !== undefined) {
      formData.append(key, value ?? "");
    }
  });

  if (profileImage.file) {
    formData.append(
      "profileImage",
      profileImage.file,
      profileImage.name,
    );
  } else {
    (formData as NativeFormData).append("profileImage", {
      uri: profileImage.uri,
      name:
        profileImage.name ??
        profileImage.uri.split("/").pop() ??
        "profile-image.jpg",
      type: profileImage.type ?? "image/jpeg",
    });
  }

  const response = await axiosInstance.patch<ApiResponse<{ user: AuthUser }>>(
    "/auth/profile",
    formData,
    { headers: { "Content-Type": "multipart/form-data" } },
  );
  return readData(response.data, "Updating the profile").user;
};

const updateLocation = async (
  payload: UpdateLocationRequest,
): Promise<AuthUser> => {
  const response = await axiosInstance.patch<ApiResponse<{ user: AuthUser }>>(
    "/me/location",
    payload,
  );
  return readData(response.data, "Updating the location").user;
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
  deleteAccount,
  getProfile,
  getMe,
  updateProfile,
  updateLocation,
  refreshToken,
};

export const getProfileImageUrl = (
  imageUrl: string | null | undefined,
): string | null => {
  if (!imageUrl) {
    return null;
  }

  if (/^(https?:|file:|content:|blob:|data:)/i.test(imageUrl)) {
    return imageUrl;
  }

  const apiUrl = axiosInstance.defaults.baseURL?.replace(/\/+$/, "");
  if (!apiUrl) {
    return null;
  }

  const serverUrl = apiUrl.replace(/\/api\/v1$/i, "");
  return `${serverUrl}${imageUrl.startsWith("/") ? "" : "/"}${imageUrl}`;
};
