import type { ApiResponse } from "@/types/apiResponse.types";
import type { MatchSuggestion } from "@/types/matches.types";
import axiosInstance from "../axiosInstance";

export const matchesApi = {
  getMatches: async (radius = 5): Promise<MatchSuggestion[]> => {
    const response = await axiosInstance.get<ApiResponse<{ matches: MatchSuggestion[] }>>(
      "/matches",
      { params: { radius } },
    );
    if (!response.data.success || response.data.data === null) {
      throw new Error(response.data.message || "Getting matches failed.");
    }
    return response.data.data.matches;
  },
};
