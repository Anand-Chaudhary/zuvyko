import { create } from "zustand";

import { useAuth } from "@/hooks/use-auth";
import { authApi } from "@/services/api/auth.api";
import { pushApi } from "@/services/api/push.api";
import * as SecureStore from "expo-secure-store";
import type {
  AuthUser,
  LoginRequest,
  RegisterRequest,
  UpdateProfileRequest,
  VerifyOtpRequest,
  UpdateLocationRequest,
} from "@/types/auth.types";

type AuthStore = {
  user: AuthUser | null;
  token: string | null;
  pendingVerificationEmail: string | null;
  restoreSession: () => Promise<boolean>;
  login: (credentials: LoginRequest) => Promise<void>;
  register: (payload: RegisterRequest) => Promise<void>;
  verifyOtp: (payload: VerifyOtpRequest) => Promise<void>;
  resendOtp: (email: string) => Promise<string>;
  fetchProfile: () => Promise<AuthUser>;
  updateProfile: (payload: UpdateProfileRequest) => Promise<AuthUser>;
  updateLocation: (payload: UpdateLocationRequest) => Promise<AuthUser>;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<string>;
};

export const useAuthStore = create<AuthStore>((set) => ({
  user: null,
  token: null,
  pendingVerificationEmail: null,

  restoreSession: async () => {
    const token = await useAuth.getToken();
    if (token) {
      set({ token });
    } else {
      set({ token: null, user: null });
    }
    return Boolean(token);
  },

  login: async (credentials) => {
    const result = await authApi.login(credentials);
    await useAuth.storeToken(result.token);
    set({
      user: result.user,
      token: result.token,
      pendingVerificationEmail: null,
    });
  },

  register: async (payload) => {
    const result = await authApi.register(payload);
    set({ pendingVerificationEmail: result.user.email });
  },

  verifyOtp: async (payload) => {
    const result = await authApi.verifyOtp(payload);
    await useAuth.storeToken(result.token);
    set({
      user: result.user,
      token: result.token,
      pendingVerificationEmail: null,
    });
  },

  resendOtp: (email) => authApi.resendOtp(email),

  fetchProfile: async () => {
    const user = await authApi.getProfile();
    set({ user });
    return user;
  },

  updateProfile: async (payload) => {
    const user = await authApi.updateProfile(payload);
    set({ user });
    return user;
  },

  updateLocation: async (payload) => {
    const user = await authApi.updateLocation(payload);
    set({ user });
    return user;
  },

  logout: async () => {
    try {
      const pushToken = await SecureStore.getItemAsync("pushToken");
      await pushApi.remove(pushToken ?? undefined);
      await SecureStore.deleteItemAsync("pushToken");
      await authApi.logout();
    } finally {
      set({
        user: null,
        token: null,
        pendingVerificationEmail: null,
      });
      await useAuth.clearToken();
    }
  },

  deleteAccount: async () => {
    const message = await authApi.deleteAccount();
    set({
      user: null,
      token: null,
      pendingVerificationEmail: null,
    });

    const cleanupResults = await Promise.allSettled([
      SecureStore.deleteItemAsync("pushToken"),
      useAuth.clearToken(),
    ]);
    cleanupResults.forEach((result) => {
      if (result.status === "rejected") {
        console.error("Local account credential cleanup failed", result.reason);
      }
    });
    return message;
  },
}));