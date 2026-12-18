import type { ApiResponse } from "@/types/apiResponse.types";
import type {
  Book,
  CreateBookRequest,
  GetBooksQuery,
  UpdateBookRequest,
} from "@/types/books.types";
import axiosInstance from "../axiosInstance";

type NativeImageFile = {
  uri: string;
  name: string;
  type: string;
};

type NativeFormData = FormData & {
  append(name: string, value: NativeImageFile): void;
};

const readData = <T>(response: ApiResponse<T>, action: string): T => {
  if (!response.success || response.data === null) {
    throw new Error(response.message || `${action} failed.`);
  }

  return response.data;
};

const getBooks = async (query?: GetBooksQuery): Promise<Book[]> => {
  const response = await axiosInstance.get<ApiResponse<{ books: Book[] }>>(
    "/books/nearby",
    { params: query },
  );
  return readData(response.data, "Getting books").books;
};

const createBook = async (payload: CreateBookRequest): Promise<Book> => {
  const { image, ...bookData } = payload;

  if (!image) {
    const response = await axiosInstance.post<ApiResponse<{ book: Book }>>(
      "/books",
      bookData,
    );
    return readData(response.data, "Creating the book").book;
  }

  const formData = new FormData();
  Object.entries(bookData).forEach(([key, value]) => {
    if (value !== undefined) {
      formData.append(key, value);
    }
  });
  if (image.file) {
    formData.append("image", image.file, image.name);
  } else {
    (formData as NativeFormData).append("image", {
      uri: image.uri,
      name: image.name ?? image.uri.split("/").pop() ?? "book-image.jpg",
      type: image.type ?? "image/jpeg",
    });
  }

  const response = await axiosInstance.post<ApiResponse<{ book: Book }>>(
    "/books",
    formData,
    { headers: { "Content-Type": "multipart/form-data" } },
  );
  return readData(response.data, "Creating the book").book;
};

const updateBook = async (
  id: number,
  payload: UpdateBookRequest,
): Promise<Book> => {
  const { image, ...bookData } = payload;

  if (!image) {
    const response = await axiosInstance.patch<ApiResponse<{ book: Book }>>(
      `/books/${id}`,
      bookData,
    );
    return readData(response.data, "Updating the book").book;
  }

  const formData = new FormData();
  Object.entries(bookData).forEach(([key, value]) => {
    if (value !== undefined) {
      formData.append(key, value);
    }
  });
  if (image.file) {
    formData.append("image", image.file, image.name);
  } else {
    (formData as NativeFormData).append("image", {
      uri: image.uri,
      name: image.name ?? image.uri.split("/").pop() ?? "book-image.jpg",
      type: image.type ?? "image/jpeg",
    });
  }

  const response = await axiosInstance.patch<ApiResponse<{ book: Book }>>(
    `/books/${id}`,
    formData,
    { headers: { "Content-Type": "multipart/form-data" } },
  );
  return readData(response.data, "Updating the book").book;
};

const deleteBook = async (id: number): Promise<Book> => {
  const response = await axiosInstance.delete<ApiResponse<{ book: Book }>>(
    `/books/${id}`,
  );
  return readData(response.data, "Deleting the book").book;
};

const getMyBooks = async (): Promise<Book[]> => {
  const response = await axiosInstance.get<ApiResponse<{ books: Book[] }>>(
    "/books/my-books",
  );
  return readData(response.data, "Getting your books").books;
};

const getBookById = async (id: number): Promise<Book> => {
  const response = await axiosInstance.get<ApiResponse<{ book: Book }>>(
    `/books/${id}`,
  );
  return readData(response.data, "Getting the book").book;
};

export const booksApi = {
  getBooks,
  createBook,
  updateBook,
  deleteBook,
  getMyBooks,
  getBookById,
};

export const getBookImageUrl = (
  imageUrl: string | null | undefined,
): string | null => {
  if (!imageUrl) {
    return null;
  }

  if (/^(https?:|file:|content:|blob:|data:)/i.test(imageUrl)) {
    return imageUrl;
  }

  const apiUrl = axiosInstance.defaults.baseURL?.replace(/\/+$/, "");
  if (!apiUrl) {
    return null;
  }

  const serverUrl = apiUrl.replace(/\/api\/v1$/i, "");
  return `${serverUrl}${imageUrl.startsWith("/") ? "" : "/"}${imageUrl}`;
};