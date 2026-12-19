import type { ApiResponse } from "@/types/apiResponse.types";
import type { WishlistInput, WishlistItem } from "@/types/wishlist.types";
import axiosInstance from "../axiosInstance";

const readData = <T>(response: ApiResponse<T>, action: string): T => {
  if (!response.success || response.data === null) {
    throw new Error(response.message || `${action} failed.`);
  }
  return response.data;
};

const getWishlist = async (): Promise<WishlistItem[]> => {
  const response = await axiosInstance.get<ApiResponse<{ items: WishlistItem[] }>>(
    "/wishlist",
  );
  return readData(response.data, "Getting the wishlist").items;
};

const createWishlistItem = async (payload: WishlistInput): Promise<WishlistItem> => {
  const response = await axiosInstance.post<ApiResponse<{ item: WishlistItem }>>(
    "/wishlist",
    payload,
  );
  return readData(response.data, "Creating the wishlist item").item;
};

const updateWishlistItem = async (
  id: number,
  payload: WishlistInput,
): Promise<WishlistItem> => {
  const response = await axiosInstance.patch<ApiResponse<{ item: WishlistItem }>>(
    `/wishlist/${id}`,
    payload,
  );
  return readData(response.data, "Updating the wishlist item").item;
};

const deleteWishlistItem = async (id: number): Promise<void> => {
  const response = await axiosInstance.delete<ApiResponse<null>>(`/wishlist/${id}`);
  if (!response.data.success) {
    throw new Error(response.data.message || "Deleting the wishlist item failed.");
  }
};

export const wishlistApi = {
  getWishlist,
  createWishlistItem,
  updateWishlistItem,
  deleteWishlistItem,
};
