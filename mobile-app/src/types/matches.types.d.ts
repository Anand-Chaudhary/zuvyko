import type { Book } from "./books.types";

export type MatchType = "DIRECT" | "ONE_WAY";

export type MatchUser = {
  id: number;
  firstName: string;
  lastName: string;
};

export type MatchSuggestion = {
  user: MatchUser;
  distanceKm: number;
  type: MatchType;
  books: Book[];
  offeredBooks: Book[];
};
