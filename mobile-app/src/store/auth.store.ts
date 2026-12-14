import { create } from "zustand";

import { useAuth } from "@/hooks/use-auth";
import { authApi } from "@/services/api/auth.api";
import type {
  AuthUser,
  LoginRequest,
  RegisterRequest,
  VerifyOtpRequest,
} from "@/types/auth.types";

type AuthStore = {
  user: AuthUser | null;
  token: string | null;
  pendingVerificationEmail: string | null;
  login: (credentials: LoginRequest) => Promise<void>;
  register: (payload: RegisterRequest) => Promise<void>;
  verifyOtp: (payload: VerifyOtpRequest) => Promise<void>;
  resendOtp: (email: string) => Promise<string>;
  logout: () => Promise<void>;
};

export const useAuthStore = create<AuthStore>((set) => ({
  user: null,
  token: null,
  pendingVerificationEmail: null,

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

  logout: async () => {
    try {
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
}));