import { useCallback, useEffect } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import Toast from "react-native-toast-message";

import BookCover from "@/components/books/book-cover";
import { getAuthErrorMessage } from "@/services/api/auth.api";
import { useBooksStore } from "@/store/books.store";

export default function MyBooksRoute() {
  const router = useRouter();
  const myBooks = useBooksStore((state) => state.myBooks);
  const isLoading = useBooksStore((state) => state.isLoadingMyBooks);
  const error = useBooksStore((state) => state.error);
  const fetchMyBooks = useBooksStore((state) => state.fetchMyBooks);

  const loadBooks = useCallback(async () => {
    try {
      await fetchMyBooks();
    } catch (loadError) {
      Toast.show({
        type: "error",
        text1: "Couldn't load your books",
        text2: getAuthErrorMessage(loadError),
      });
    }
  }, [fetchMyBooks]);

  useEffect(() => {
    void loadBooks();
  }, [loadBooks]);

  return (
    <SafeAreaView className="flex-1 bg-zinc-50" edges={["top"]}>
      <View className="flex-row items-center gap-3 border-b border-zinc-200 bg-white px-5 py-4">
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          className="h-10 w-10 items-center justify-center rounded-full bg-secondary"
        >
          <Ionicons name="arrow-back" size={20} color="#0a1122" />
        </Pressable>
        <View className="flex-1 gap-0.5">
          <Text className="text-xl font-bold text-primary">My books</Text>
          <Text className="text-xs text-zinc-500">
            {myBooks.length} {myBooks.length === 1 ? "book" : "books"} on your shelf
          </Text>
        </View>
        <Pressable
          onPress={() => router.push("/books/new")}
          accessibilityRole="button"
          accessibilityLabel="List a new book"
          className="h-10 flex-row items-center gap-1.5 rounded-xl bg-secondary px-3"
        >
          <Ionicons name="add" size={18} color="#0a1122" />
          <Text className="text-sm font-semibold text-primary">Add</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 36, flexGrow: 1 }}
        refreshControl={
          <RefreshControl refreshing={isLoading} onRefresh={() => void loadBooks()} />
        }
      >
        {isLoading && myBooks.length === 0 ? (
          <View className="flex-1 items-center justify-center py-16">
            <ActivityIndicator size="large" color="#0a1122" />
          </View>
        ) : error && myBooks.length === 0 ? (
          <View className="flex-1 items-center justify-center gap-3 py-16">
            <Text className="text-center text-zinc-600">{error}</Text>
            <Pressable
              onPress={() => void loadBooks()}
              accessibilityRole="button"
              className="rounded-xl bg-secondary px-5 py-3"
            >
              <Text className="font-semibold text-primary">Try again</Text>
            </Pressable>
          </View>
        ) : myBooks.length === 0 ? (
          <View className="flex-1 items-center justify-center gap-3 py-16">
            <View className="h-16 w-16 items-center justify-center rounded-full bg-secondary">
              <Ionicons name="library-outline" size={30} color="#0a1122" />
            </View>
            <Text className="text-xl font-bold text-primary">No books listed yet</Text>
            <Text className="text-center text-zinc-500">
              List a book and it will appear here.
            </Text>
            <Pressable
              onPress={() => router.push("/books/new")}
              accessibilityRole="button"
              className="mt-2 rounded-xl bg-secondary px-5 py-3"
            >
              <Text className="font-semibold text-primary">List a book</Text>
            </Pressable>
          </View>
        ) : (
          <View className="gap-3">
            {myBooks.map((book) => (
              <Pressable
                key={book.id}
                onPress={() =>
                  router.push({
                    pathname: "/book/[id]",
                    params: { id: String(book.id) },
                  })
                }
                accessibilityRole="button"
                className="flex-row gap-4 rounded-2xl border border-zinc-200 bg-white p-3"
              >
                <BookCover
                  imageUrl={book.imageUrl}
                  style={{ width: 78, height: 104 }}
                />
                <View className="flex-1 justify-center gap-1">
                  <Text
                    className="text-base font-bold text-primary"
                    numberOfLines={2}
                  >
                    {book.title}
                  </Text>
                  <Text className="text-sm text-zinc-500" numberOfLines={1}>
                    {book.author}
                  </Text>
                  {book.condition ? (
                    <Text className="text-xs text-zinc-500">
                      Condition: {book.condition}
                    </Text>
                  ) : null}
                  <View
                    className={`mt-1 self-start rounded-full px-2.5 py-1 ${
                      book.status === "AVAILABLE" ? "bg-secondary" : "bg-zinc-100"
                    }`}
                  >
                    <Text className="text-xs font-semibold text-primary">
                      {book.status.replaceAll("_", " ")}
                    </Text>
                  </View>
                </View>
                <View className="h-8 w-8 items-center justify-center self-center rounded-full bg-secondary">
                  <Ionicons name="chevron-forward" size={18} color="#0a1122" />
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
