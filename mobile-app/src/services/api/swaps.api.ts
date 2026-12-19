import type { ApiResponse } from "@/types/apiResponse.types";
import type {
  CreateSwapRequest,
  SwapRequest,
  SwapStatus,
} from "@/types/swaps.types";
import axiosInstance from "../axiosInstance";

export type SwapBox = "incoming" | "outgoing";

const readData = <T>(response: ApiResponse<T>, action: string): T => {
  if (!response.success || response.data === null) {
    throw new Error(response.message || `${action} failed.`);
  }
  return response.data;
};

const createSwapRequest = async (payload: CreateSwapRequest): Promise<SwapRequest> => {
  const response = await axiosInstance.post<ApiResponse<{ swap: SwapRequest }>>(
    "/swaps",
    payload,
  );
  return readData(response.data, "Sending the swap request").swap;
};

const getSwapRequests = async (
  box: SwapBox,
  status?: SwapStatus,
): Promise<SwapRequest[]> => {
  const response = await axiosInstance.get<ApiResponse<{ swaps: SwapRequest[] }>>(
    "/swaps",
    { params: { box, status } },
  );
  return readData(response.data, "Getting swap requests").swaps;
};

const getSwapRequest = async (id: number): Promise<SwapRequest> => {
  const response = await axiosInstance.get<ApiResponse<{ swap: SwapRequest }>>(
    `/swaps/${id}`,
  );
  return readData(response.data, "Getting the swap request").swap;
};

const postSwapAction = async (
  id: number,
  action: "accept" | "decline" | "cancel" | "complete",
): Promise<SwapRequest> => {
  const response = await axiosInstance.post<ApiResponse<{ swap: SwapRequest }>>(
    `/swaps/${id}/${action}`,
  );
  return readData(response.data, "Updating the swap request").swap;
};

export const swapsApi = {
  createSwapRequest,
  getSwapRequests,
  getSwapRequest,
  acceptSwapRequest: (id: number) => postSwapAction(id, "accept"),
  declineSwapRequest: (id: number) => postSwapAction(id, "decline"),
  cancelSwapRequest: (id: number) => postSwapAction(id, "cancel"),
  completeSwapRequest: (id: number) => postSwapAction(id, "complete"),
};
