export type SwapStatus =
  | "PENDING"
  | "ACCEPTED"
  | "DECLINED"
  | "CANCELLED"
  | "EXPIRED"
  | "COMPLETED";

export type SwapParticipant = {
  id: number;
  firstName: string;
  lastName: string;
};

export type SwapBook = {
  id: number;
  title: string;
  author: string;
  genre: string | null;
  condition: string | null;
  imageUrl: string | null;
  status: string;
};

export type SwapRequest = {
  id: number;
  requesterId: number;
  ownerId: number;
  requestedBookId: number;
  offeredBookId: number | null;
  message: string | null;
  status: SwapStatus;
  expiresAt: string;
  requesterDoneAt: string | null;
  ownerDoneAt: string | null;
  createdAt: string;
  updatedAt: string;
  requester: SwapParticipant;
  owner: SwapParticipant;
  requestedBook: SwapBook;
  offeredBook: SwapBook | null;
  conversation?: { id: number } | null;
  meetingDetails?: { address: string | null } | null;
};

export type CreateSwapRequest = {
  requestedBookId: number;
  offeredBookId?: number;
  message?: string;
};
