export type BookUser = {
  id: number;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
};

export type BookImageUpload = {
  uri: string;
  name?: string;
  type?: string;
  file?: Blob;
};

export type Book = {
  id: number;
  title: string;
  author: string;
  description: string | null;
  genre: string | null;
  condition: string | null;
  imageUrl: string | null;
  exchangePreferences: string | null;
  status: string;
  userId: number;
  createdAt: string;
  updatedAt: string;
  user?: BookUser;
};

export type CreateBookRequest = {
  title: string;
  author: string;
  description?: string;
  genre?: string;
  condition?: string;
  exchangePreferences?: string;
  imageUrl?: string;
  image?: BookImageUpload;
};

export type UpdateBookRequest = Partial<
  Omit<CreateBookRequest, "image">
> & {
  image?: BookImageUpload;
};

export type GetBooksQuery = {
  search?: string;
  genre?: string;
  condition?: string;
  status?: string;
};
