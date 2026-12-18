export type AuthUser = {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  profileImageUrl: string | null;
  dateOfBirth: string | null;
  latitude: number | null;
  longitude: number | null;
  address: string | null;
  isVerified: boolean;
  createdAt: string;
  updatedAt: string;
};

export type AuthResponseData = {
  user: AuthUser;
  token: string;
};

export type LoginRequest = {
  email: string;
  password: string;
};

export type RegisterRequest = LoginRequest & {
  firstName: string;
  lastName: string;
  phone: string;
  dateOfBirth: string;
  latitude: number;
  longitude: number;
  address?: {
    latitude?: number;
    longitude?: number;
    formattedAddress?: string;
    street?: string;
  };
};

export type VerifyOtpRequest = {
  email: string;
  otp: string;
};

export type ProfileImageUpload = {
  uri: string;
  name?: string;
  type?: string;
  file?: Blob;
};

export type UpdateProfileRequest = {
  firstName?: string;
  lastName?: string;
  phone?: string | null;
  address?: string | null;
  profileImage?: ProfileImageUpload;
};

export type UpdateLocationRequest = {
  latitude: number;
  longitude: number;
  address?: string | null;
};