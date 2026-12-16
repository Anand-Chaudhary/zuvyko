import { create } from "zustand";

import { booksApi } from "@/services/api/books.api";
import type {
  Book,
  CreateBookRequest,
  GetBooksQuery,
} from "@/types/books.types";

type BooksStore = {
  books: Book[];
  myBooks: Book[];
  selectedBook: Book | null;
  isLoadingBooks: boolean;
  isLoadingMyBooks: boolean;
  isLoadingBook: boolean;
  isCreatingBook: boolean;
  error: string | null;
  fetchBooks: (query?: GetBooksQuery) => Promise<Book[]>;
  fetchMyBooks: () => Promise<Book[]>;
  fetchBookById: (id: number) => Promise<Book>;
  createBook: (payload: CreateBookRequest) => Promise<Book>;
  clearError: () => void;
};

const getErrorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : "Something went wrong.";

export const useBooksStore = create<BooksStore>((set) => ({
  books: [],
  myBooks: [],
  selectedBook: null,
  isLoadingBooks: false,
  isLoadingMyBooks: false,
  isLoadingBook: false,
  isCreatingBook: false,
  error: null,

  fetchBooks: async (query) => {
    set({ isLoadingBooks: true, error: null });
    try {
      const books = await booksApi.getBooks(query);
      set({ books });
      return books;
    } catch (error) {
      set({ error: getErrorMessage(error) });
      throw error;
    } finally {
      set({ isLoadingBooks: false });
    }
  },

  fetchMyBooks: async () => {
    set({ isLoadingMyBooks: true, error: null });
    try {
      const myBooks = await booksApi.getMyBooks();
      set({ myBooks });
      return myBooks;
    } catch (error) {
      set({ error: getErrorMessage(error) });
      throw error;
    } finally {
      set({ isLoadingMyBooks: false });
    }
  },

  fetchBookById: async (id) => {
    set({ isLoadingBook: true, selectedBook: null, error: null });
    try {
      const selectedBook = await booksApi.getBookById(id);
      set({ selectedBook });
      return selectedBook;
    } catch (error) {
      set({ error: getErrorMessage(error) });
      throw error;
    } finally {
      set({ isLoadingBook: false });
    }
  },

  createBook: async (payload) => {
    set({ isCreatingBook: true, error: null });
    try {
      const book = await booksApi.createBook(payload);
      set((state) => ({
        books: [book, ...state.books.filter((item) => item.id !== book.id)],
        myBooks: [book, ...state.myBooks.filter((item) => item.id !== book.id)],
        selectedBook: book,
      }));
      return book;
    } catch (error) {
      set({ error: getErrorMessage(error) });
      throw error;
    } finally {
      set({ isCreatingBook: false });
    }
  },

  clearError: () => set({ error: null }),
}));