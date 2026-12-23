import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import Toast from "react-native-toast-message";

import BookCover from "@/components/books/book-cover";
import { getAuthErrorMessage, getProfileImageUrl } from "@/services/api/auth.api";
import { booksApi, getBookImageUrl } from "@/services/api/books.api";
import { useAuthStore } from "@/store/auth.store";
import { useWishlistStore } from "@/store/wishlist.store";
import type { Book } from "@/types/books.types";

const CATEGORIES = [
  { label: "All books", genre: null, icon: "grid-outline" },
  { label: "Fiction", genre: "fiction", icon: "book-outline" },
  { label: "Non-fiction", genre: "non-fiction", icon: "bulb-outline" },
  { label: "Textbooks", genre: "textbook", icon: "school-outline" },
  { label: "Exam prep", genre: "exam", icon: "ribbon-outline" },
  { label: "Children", genre: "children", icon: "happy-outline" },
] as const;

const DARK = "#0a1122";

export default function ExplorePage() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const imageUrl = getProfileImageUrl(user?.profileImageUrl);
  const items = useWishlistStore((state) => state.items);
  const fetchWishlist = useWishlistStore((state) => state.fetchWishlist);
  const createWishlistItem = useWishlistStore((state) => state.createItem);
  const [query, setQuery] = useState("");
  const [selectedGenre, setSelectedGenre] = useState<string | null>(null);
  const [books, setBooks] = useState<Book[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savingBookId, setSavingBookId] = useState<number | null>(null);

  useEffect(() => {
    void fetchWishlist().catch((wishlistError: unknown) => {
      Toast.show({
        type: "error",
        text1: "Couldn't load your wishlist",
        text2: getAuthErrorMessage(wishlistError),
      });
    });
  }, [fetchWishlist]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setIsLoading(true);
      setError(null);
      void booksApi
        .getBooks({
          q: query.trim() || undefined,
          genre: selectedGenre || undefined,
          radius: 50,
          limit: 50,
        })
        .then((results) => {
          if (active) setBooks(results);
        })
        .catch((loadError: unknown) => {
          if (!active) return;
          setBooks([]);
          setError(getAuthErrorMessage(loadError));
        })
        .finally(() => {
          if (active) setIsLoading(false);
        });
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, selectedGenre]);

  const wishlistKeys = useMemo(
    () =>
      new Set(
        items.map(
          (item) =>
            `${item.title?.trim().toLowerCase()}|${item.author?.trim().toLowerCase()}`,
        ),
      ),
    [items],
  );

  const isWishlisted = (book: Book) =>
    wishlistKeys.has(`${book.title.trim().toLowerCase()}|${book.author.trim().toLowerCase()}`);

  const openBook = (book: Book) =>
    router.push({ pathname: "/book/[id]", params: { id: String(book.id) } });

  const toggleWishlist = async (book: Book) => {
    if (isWishlisted(book) || savingBookId !== null) return;
    setSavingBookId(book.id);
    try {
      const currentItems = await fetchWishlist();
      const exists = currentItems.some(
        (item) =>
          item.title?.trim().toLowerCase() === book.title.trim().toLowerCase() &&
          item.author?.trim().toLowerCase() === book.author.trim().toLowerCase(),
      );
      if (exists) {
        Toast.show({ type: "success", text1: "This book is already on your wishlist" });
        return;
      }
      await createWishlistItem({
        title: book.title,
        author: book.author,
        genre: book.genre,
      });
      Toast.show({ type: "success", text1: "Added to your wishlist" });
    } catch (saveError) {
      Toast.show({
        type: "error",
        text1: "Couldn't add this book to your wishlist",
        text2: getAuthErrorMessage(saveError),
      });
    } finally {
      setSavingBookId(null);
    }
  };

  const refreshBooks = async () => {
    setRefreshing(true);
    try {
      setError(null);
      setBooks(
        await booksApi.getBooks({
          q: query.trim() || undefined,
          genre: selectedGenre || undefined,
          radius: 50,
          limit: 50,
        }),
      );
    } catch (loadError) {
      setError(getAuthErrorMessage(loadError));
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-zinc-50" edges={["top"]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: 36 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => void refreshBooks()} />
        }
      >
        <View className="bg-white px-5 pb-5 pt-3">
          <View className="mb-5 flex-row items-center justify-between">
            <View>
              <Text className="text-sm font-medium text-zinc-500">Find your next read</Text>
              <Text className="text-3xl font-bold text-primary">Explore</Text>
            </View>
            <Pressable
              onPress={() => router.push("/profile")}
              accessibilityRole="button"
              accessibilityLabel="Open your profile"
              className="h-11 w-11 items-center justify-center overflow-hidden rounded-full bg-primary"
            >
              {imageUrl ? (
                <Image source={{ uri: imageUrl }} className="h-full w-full" />
              ) : (
                <Text className="font-semibold text-secondary">
                  {`${user?.firstName[0] ?? ""}${user?.lastName[0] ?? ""}`.toUpperCase() || "R"}
                </Text>
              )}
            </Pressable>
          </View>

          <View className="flex-row items-center gap-3 rounded-2xl border border-zinc-200 bg-zinc-50 px-4">
            <Ionicons name="search-outline" size={20} color="#7e8795" />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search titles, authors, or genres"
              placeholderTextColor="#9ca3af"
              returnKeyType="search"
              maxLength={100}
              className="h-12 flex-1 text-sm text-primary"
              accessibilityLabel="Search books"
            />
            {query ? (
              <Pressable
                onPress={() => setQuery("")}
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                hitSlop={8}
              >
                <Ionicons name="close-circle" size={19} color="#9ca3af" />
              </Pressable>
            ) : null}
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 16, gap: 8 }}
        >
          {CATEGORIES.map((category) => {
            const selected = selectedGenre === category.genre;
            return (
              <Pressable
                key={category.label}
                onPress={() => setSelectedGenre(category.genre)}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                className={`flex-row items-center gap-2 rounded-full px-4 py-2.5 ${
                  selected ? "bg-primary" : "border border-zinc-200 bg-white"
                }`}
              >
                <Ionicons
                  name={category.icon}
                  size={16}
                  color={selected ? "#ffffff" : DARK}
                />
                <Text
                  className={`text-sm font-semibold ${
                    selected ? "text-white" : "text-primary"
                  }`}
                >
                  {category.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View className="mb-4 flex-row items-end justify-between px-5">
          <View>
            <Text className="text-xl font-bold text-primary">
              {selectedGenre ? "Books for you" : "Available nearby"}
            </Text>
            <Text className="mt-1 text-sm text-zinc-500">
              {books.length > 0
                ? `${books.length} ${books.length === 1 ? "book" : "books"} within 50 km`
                : "Discover books shared by readers around you"}
            </Text>
          </View>
          <Ionicons name="location-outline" size={19} color="#7e8795" />
        </View>

        {isLoading && books.length === 0 ? (
          <View className="items-center justify-center py-16">
            <ActivityIndicator size="large" color={DARK} />
            <Text className="mt-3 text-sm text-zinc-500">Finding books nearby...</Text>
          </View>
        ) : error ? (
          <View className="mx-5 items-center gap-3 rounded-2xl bg-white px-6 py-10">
            <Ionicons name="cloud-offline-outline" size={32} color="#7e8795" />
            <Text className="text-center leading-5 text-zinc-600">
              {error.toLowerCase().includes("location")
                ? "Add your location to discover books shared by readers nearby."
                : error}
            </Text>
            <Pressable
              onPress={() => void refreshBooks()}
              accessibilityRole="button"
              className="rounded-xl bg-secondary px-5 py-3"
            >
              <Text className="font-semibold text-primary">Try again</Text>
            </Pressable>
          </View>
        ) : books.length === 0 ? (
          <View className="mx-5 items-center gap-3 rounded-2xl bg-white px-6 py-10">
            <View className="h-14 w-14 items-center justify-center rounded-full bg-secondary">
              <Ionicons name="book-outline" size={26} color={DARK} />
            </View>
            <Text className="text-lg font-bold text-primary">No books found yet</Text>
            <Text className="text-center leading-5 text-zinc-500">
              Try another search or category. New books from nearby readers will appear here.
            </Text>
          </View>
        ) : (
          <View className="flex-row flex-wrap justify-between gap-y-5 px-5">
            {books.map((book) => {
              const saved = isWishlisted(book);
              const saving = savingBookId === book.id;
              return (
                <View key={book.id} className="w-[48%] overflow-hidden rounded-2xl bg-white">
                  <Pressable
                    onPress={() => openBook(book)}
                    accessibilityRole="button"
                    accessibilityLabel={`${book.title} by ${book.author}`}
                  >
                    <View className="relative items-center bg-zinc-100 p-3">
                      <BookCover
                        imageUrl={getBookImageUrl(book.imageUrl)}
                        style={{ width: "100%", height: 190 }}
                      />
                      {book.exchangePreferences ? (
                        <View className="absolute left-5 top-5 flex-row items-center gap-1 rounded-full bg-primary px-2.5 py-1.5">
                          <Ionicons name="swap-horizontal" size={12} color="#ffffff" />
                          <Text className="text-xs font-semibold text-white">Swap</Text>
                        </View>
                      ) : null}
                    </View>
                    <View className="gap-1 px-3 pb-2 pt-3">
                      <Text className="font-bold text-primary" numberOfLines={2}>
                        {book.title}
                      </Text>
                      <Text className="text-sm text-zinc-500" numberOfLines={1}>
                        {book.author}
                      </Text>
                      <Text className="text-xs text-zinc-400" numberOfLines={1}>
                        {[book.genre, book.condition].filter(Boolean).join(" · ") || "Available"}
                      </Text>
                      {book.distanceKm !== undefined ? (
                        <Text className="text-xs font-medium text-zinc-400">
                          {book.distanceKm} km away
                        </Text>
                      ) : null}
                    </View>
                  </Pressable>
                  <Pressable
                    onPress={() => void toggleWishlist(book)}
                    disabled={saved || saving}
                    accessibilityRole="button"
                    accessibilityLabel={saved ? `${book.title} is wanted` : `Want ${book.title}`}
                    className="mx-3 mb-3 mt-1 min-h-10 flex-row items-center justify-center gap-2 rounded-xl bg-secondary"
                  >
                    {saving ? (
                      <ActivityIndicator size="small" color={DARK} />
                    ) : (
                      <Ionicons name={saved ? "heart" : "heart-outline"} size={16} color={DARK} />
                    )}
                    <Text className="text-sm font-semibold text-primary">
                      {saved ? "On wishlist" : "Want this"}
                    </Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
