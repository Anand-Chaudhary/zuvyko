export type WishlistItem = {
  id: number;
  userId: number;
  title: string | null;
  author: string | null;
  genre: string | null;
  note: string | null;
  createdAt: string;
};

export type WishlistInput = {
  title?: string | null;
  author?: string | null;
  genre?: string | null;
  note?: string | null;
};
