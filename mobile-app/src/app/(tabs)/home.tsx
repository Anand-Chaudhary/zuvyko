import { SafeAreaView } from "react-native-safe-area-context";
import {
  Alert,
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  Platform,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { ReactNode, useCallback, useEffect, useState } from "react";
import { useRouter, type RelativePathString } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";

import {
  getAuthErrorMessage,
  getProfileImageUrl,
} from "@/services/api/auth.api";
import BookCover from "@/components/books/book-cover";
import { useBooksStore } from "@/store/books.store";
import type { Book } from "@/types/books.types";
import { useAuthStore } from "@/store/auth.store";
import { useWishlistStore } from "@/store/wishlist.store";
import { matchesApi } from "@/services/api/matches.api";
import { booksApi } from "@/services/api/books.api";
import type { MatchSuggestion } from "@/types/matches.types";

const CATEGORIES = [
  { label: "School textbooks", icon: "school-outline" },
  { label: "College books", icon: "library-outline" },
  { label: "Competitive exams", icon: "ribbon-outline" },
  { label: "Novels", icon: "book-outline" },
  { label: "Non-fiction", icon: "bulb-outline" },
  { label: "Children's books", icon: "happy-outline" },
] as const;

const DARK = "#0a1122";

/* ------------------------------------------------------------------ */
/* Helpers and small components                                       */
/* ------------------------------------------------------------------ */

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
};

function Avatar({ size = 44 }: { size?: number }) {
  const user = useAuthStore((state) => state.user);
  const imageUrl = getProfileImageUrl(user?.profileImageUrl);
  const initials =
    `${user?.firstName[0] ?? ""}${user?.lastName[0] ?? ""}`.toUpperCase() ||
    "R";

  return (
    <View
      style={{ width: size, height: size, borderRadius: size / 2 }}
      className="items-center justify-center overflow-hidden bg-primary"
    >
      {imageUrl ? (
        <Image
          source={{ uri: imageUrl }}
          resizeMode="cover"
          className="h-full w-full"
        />
      ) : (
        <Text className="text-base font-semibold text-secondary">
          {initials}
        </Text>
      )}
    </View>
  );
}

function SectionHeader({
  title,
  onSeeAll,
}: {
  title: string;
  onSeeAll?: () => void;
}) {
  return (
    <View className="flex-row items-center justify-between px-6">
      <Text className="text-xl font-bold text-primary">{title}</Text>
      {onSeeAll && (
        <TouchableOpacity onPress={onSeeAll} hitSlop={10} accessibilityRole="link">
          <Text className="text-sm font-semibold text-primary">See all</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

function BookCard({
  book,
  onPress,
  onWantThis,
  isOnWishlist,
  isSavingToWishlist,
}: {
  book: Book;
  onPress: () => void;
  onWantThis: (book: Book) => void;
  isOnWishlist: boolean;
  isSavingToWishlist: boolean;
}) {
  return (
    <View className="w-32 gap-2">
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${book.title} by ${book.author}`}
        className="gap-2"
      >
        <View>
          <BookCover imageUrl={book.imageUrl} style={{ width: 128, height: 160 }} />
          {book.exchangePreferences && (
            <View className="absolute left-2 top-2 flex-row items-center gap-1 rounded-full bg-primary px-2 py-1">
              <Ionicons name="swap-horizontal" size={12} color="#ffffff" />
              <Text className="text-xs font-medium text-white">Swap</Text>
            </View>
          )}
        </View>

        <View className="gap-0.5">
          <Text className="text-base font-semibold text-primary" numberOfLines={2}>
            {book.title}
          </Text>
          <Text className="text-sm text-zinc-500" numberOfLines={1}>
            {book.author}
          </Text>
          <Text className="mt-1 text-xs text-zinc-500" numberOfLines={1}>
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
        onPress={() => onWantThis(book)}
        disabled={isOnWishlist || isSavingToWishlist}
        accessibilityRole="button"
        accessibilityLabel={isOnWishlist ? `${book.title} is on your wishlist` : `Add ${book.title} to wishlist`}
        className={`min-h-9 flex-row items-center justify-center gap-1 rounded-lg ${
          isOnWishlist ? "bg-zinc-100" : "bg-secondary"
        }`}
      >
        {isSavingToWishlist ? (
          <ActivityIndicator size="small" color={DARK} />
        ) : (
          <Ionicons
            name={isOnWishlist ? "heart" : "heart-outline"}
            size={15}
            color={DARK}
          />
        )}
        <Text className="text-xs font-semibold text-primary">
          {isOnWishlist ? "Wanted" : isSavingToWishlist ? "Adding..." : "Want this"}
        </Text>
      </Pressable>
    </View>
  );
}

function BookRow({
  books,
  onPressBook,
  onWantThis,
  isOnWishlist,
  savingWishlistBookId,
}: {
  books: Book[];
  onPressBook: (book: Book) => void;
  onWantThis: (book: Book) => void;
  isOnWishlist: (book: Book) => boolean;
  savingWishlistBookId: number | null;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: 24, gap: 24 }}
    >
      {books.map((book) => (
        <BookCard
          key={book.id}
          book={book}
          onPress={() => onPressBook(book)}
          onWantThis={onWantThis}
          isOnWishlist={isOnWishlist(book)}
          isSavingToWishlist={savingWishlistBookId === book.id}
        />
      ))}
    </ScrollView>
  );
}

function QuickAction({
  icon,
  label,
  onPress,
  accent = false,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  accent?: boolean;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      accessibilityRole="button"
      className="flex-1 items-center gap-2 rounded-2xl border border-zinc-200 bg-white py-4"
    >
      <View
        className={`h-11 w-11 items-center justify-center rounded-full ${
          accent ? "bg-secondary" : "bg-primary"
        }`}
      >
        <Ionicons name={icon} size={22} color={accent ? DARK : "#ffffff"} />
      </View>
      <Text className="text-sm font-medium text-primary">{label}</Text>
    </TouchableOpacity>
  );
}

function Section({ children }: { children: ReactNode }) {
  return <View className="gap-4">{children}</View>;
}

/* ------------------------------------------------------------------ */
/* Screen                                                              */
/* ------------------------------------------------------------------ */

export default function HomeScreen() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const token = useAuthStore((state) => state.token);
  const logout = useAuthStore((state) => state.logout);
  const fetchProfile = useAuthStore((state) => state.fetchProfile);
  const books = useBooksStore((state) => state.books);
  const isLoadingBooks = useBooksStore((state) => state.isLoadingBooks);
  const booksError = useBooksStore((state) => state.error);
  const fetchBooks = useBooksStore((state) => state.fetchBooks);
  const fetchWishlist = useWishlistStore((state) => state.fetchWishlist);
  const wishlistItems = useWishlistStore((state) => state.items);
  const createWishlistItem = useWishlistStore((state) => state.createItem);
  const [query, setQuery] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [searchVisible, setSearchVisible] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<Book[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [radius, setRadius] = useState(5);
  const [savingWishlistBookId, setSavingWishlistBookId] = useState<number | null>(null);
  const [notificationsVisible, setNotificationsVisible] = useState(false);
  const [matches, setMatches] = useState<MatchSuggestion[]>([]);
  const [isLoadingMatches, setIsLoadingMatches] = useState(false);

  const isOnWishlist = (book: Book) =>
    wishlistItems.some(
      (item) =>
        item.title?.trim().toLowerCase() === book.title.trim().toLowerCase() &&
        item.author?.trim().toLowerCase() === book.author.trim().toLowerCase(),
    );

  const addToWishlist = async (book: Book) => {
    if (savingWishlistBookId !== null || isOnWishlist(book)) return;

    setSavingWishlistBookId(book.id);
    try {
      const currentItems = await fetchWishlist();
      const alreadySaved = currentItems.some(
        (item) =>
          item.title?.trim().toLowerCase() === book.title.trim().toLowerCase() &&
          item.author?.trim().toLowerCase() === book.author.trim().toLowerCase(),
      );
      if (alreadySaved) {
        Toast.show({ type: "success", text1: "This book is already on your wishlist" });
        return;
      }

      await createWishlistItem({
        title: book.title,
        author: book.author,
        genre: book.genre,
      });
      Toast.show({ type: "success", text1: "Added to your wishlist" });
    } catch (error) {
      Toast.show({
        type: "error",
        text1: "Couldn't add this book to your wishlist",
        text2: getAuthErrorMessage(error),
      });
    } finally {
      setSavingWishlistBookId(null);
    }
  };

  const loadBooks = useCallback(async () => {
    try {
      await fetchBooks({ radius });
    } catch (error) {
      Toast.show({
        type: "error",
        text1: "Couldn't load books",
        text2: getAuthErrorMessage(error),
      });
    }
  }, [fetchBooks, radius]);

  const loadMatches = useCallback(async () => {
    setIsLoadingMatches(true);
    try {
      setMatches(await matchesApi.getMatches(radius));
    } catch {
      setMatches([]);
    } finally {
      setIsLoadingMatches(false);
    }
  }, [radius]);

  useEffect(() => {
    void loadBooks();
  }, [loadBooks]);

  useEffect(() => {
    void loadMatches();
  }, [loadMatches]);

  useEffect(() => {
    if (!searchVisible) return;

    let active = true;
    const timeout = setTimeout(() => {
      setIsSearching(true);
      setSearchError(null);
      void booksApi
        .getBooks({
          q: query.trim() || undefined,
          genre: categoryFilter || undefined,
          radius,
          limit: 50,
        })
        .then((results) => {
          if (active) setSearchResults(results);
        })
        .catch((error: unknown) => {
          if (!active) return;
          setSearchResults([]);
          setSearchError(getAuthErrorMessage(error));
        })
        .finally(() => {
          if (active) setIsSearching(false);
        });
    }, 300);

    return () => {
      active = false;
      clearTimeout(timeout);
    };
  }, [categoryFilter, query, radius, searchVisible]);

  useEffect(() => {
    if (!token || user) {
      return;
    }

    fetchProfile().catch((error: unknown) => {
      Toast.show({
        type: "error",
        text1: "Couldn't load your profile",
        text2: getAuthErrorMessage(error),
      });
    });
  }, [fetchProfile, token, user]);

  const search = (
    params: { q?: string; category?: string } = {},
  ) => {
    const nextQuery = params.q ?? "";
    setQuery(nextQuery);
    setCategoryFilter(params.category ?? null);
    setSearchResults([]);
    setSearchError(null);
    setIsSearching(true);
    setSearchVisible(true);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await loadBooks();
      await loadMatches();
    } finally {
      setRefreshing(false);
    }
  };

  const confirmLogout = async () => {
    try {
      await logout();
      router.replace("/auth/login");
    } catch (error) {
      Toast.show({
        type: "error",
        text1: "Log out failed",
        text2: getAuthErrorMessage(error),
      });
    }
  };

  const handleLogout = () => {
    Alert.alert("Log out", "Are you sure you want to log out of ZuvyGo?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Log out",
        style: "destructive",
        onPress: () => void confirmLogout(),
      },
    ]);
  };

  const openBook = (book: Book) => {
    setSearchVisible(false);
    router.push({
      pathname: "/book/[id]",
      params: { id: String(book.id) },
    });
  };

  const openMatch = (match: MatchSuggestion) => {
    const requestedBook = match.books[0];
    if (!requestedBook) return;
    router.push({
      pathname: "/book/[id]",
      params: {
        id: String(requestedBook.id),
        offeredBookId: match.offeredBooks[0]
          ? String(match.offeredBooks[0].id)
          : "",
        openRequest: "true",
      },
    });
  };

  return (
    <SafeAreaView className="flex-1 bg-white" edges={["top"]}>
      {/* Header: profile and quick actions */}
      <View className="flex-row items-center justify-between px-6 pb-4 pt-2">
        <Pressable
          // Assumes a /profile route
          onPress={() => router.push("/profile")}
          accessibilityRole="button"
          accessibilityLabel="Open your profile"
          className="flex-row items-center gap-3"
        >
          <Avatar />
          <View>
            <Text className="text-sm text-zinc-500">{getGreeting()}</Text>
            <Text className="text-lg font-bold text-primary">
              {user?.firstName ?? "Reader"}
            </Text>
          </View>
        </Pressable>

        <View className="flex-row items-center gap-2">
          <Pressable
            onPress={() => router.push("/wishlist" as RelativePathString)}
            accessibilityRole="button"
            accessibilityLabel="Open your wishlist"
            className="h-11 w-11 items-center justify-center rounded-full bg-secondary"
          >
            <Ionicons name="heart-outline" size={21} color={DARK} />
          </Pressable>
          <Pressable
            onPress={() => setNotificationsVisible(true)}
            accessibilityRole="button"
            accessibilityLabel="Open notifications"
            className="h-11 w-11 items-center justify-center rounded-full border border-zinc-200 bg-white"
          >
            <Ionicons name="notifications-outline" size={21} color={DARK} />
          </Pressable>
          <Pressable
            onPress={handleLogout}
            accessibilityRole="button"
            accessibilityLabel="Log out"
            className="h-11 w-11 items-center justify-center rounded-full border border-zinc-200 bg-white"
          >
            <Ionicons name="log-out-outline" size={21} color={DARK} />
          </Pressable>
        </View>
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40, gap: 28 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
      >
        {/* Welcome + search */}
        <View className="mx-6 gap-4 rounded-3xl bg-primary p-5">
          <View className="gap-1">
            <View className="mb-1 self-start flex-row items-center gap-2 rounded-full bg-white/10 px-3 py-1.5">
              <View className="h-2 w-2 rounded-full bg-secondary" />
              <Text className="text-xs font-semibold tracking-wide text-secondary">
                BOOKS NEAR YOU
              </Text>
            </View>
            <Text className="text-2xl font-bold text-white">
              Welcome to ZuvyGo
            </Text>
            <Text className="text-base text-zinc-400">
              Find your next read, or give an old one a second life.
            </Text>
          </View>

          <TouchableOpacity
            onPress={() => search()}
            accessibilityRole="button"
            accessibilityLabel="Search books"
            className="flex-row items-center gap-3 rounded-xl bg-white px-4"
          >
            <Ionicons name="search" size={20} color="#71717a" />
            <Text className="flex-1 py-4 text-base text-zinc-500">
              Search by title, author or subject
            </Text>
          </TouchableOpacity>
        </View>

        {/* Quick actions */}
        <View className="flex-row gap-3 px-6">
          <QuickAction
            icon="add-circle-outline"
            label="List a book"
            onPress={() => router.push("/books/new")}
            accent
          />
          <QuickAction
            icon="swap-horizontal-outline"
            label="Swaps"
            onPress={() => router.push("/swaps" as RelativePathString)}
          />
          <QuickAction icon="library-outline" label="My books" onPress={() => router.push("/books/mine")} />
        </View>

        <View className="mx-6 flex-row items-center justify-between">
          <Text className="text-sm font-semibold text-primary">Nearby radius</Text>
          <View className="flex-row gap-2">
            {[5, 10, 25].map((option) => (
              <TouchableOpacity
                key={option}
                onPress={() => setRadius(option)}
                accessibilityRole="button"
                className={`rounded-full px-3 py-2 ${
                  radius === option ? "bg-secondary" : "border border-zinc-200 bg-white"
                }`}
              >
                <Text className="text-sm font-semibold text-primary">
                  {option} km
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <Section>
          <SectionHeader title="Matches for you" />
          {isLoadingMatches ? (
            <ActivityIndicator size="small" color={DARK} />
          ) : matches.length ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 24, gap: 12 }}
            >
              {matches.slice(0, 8).map((match) => {
                const requestedBook = match.books[0];
                return (
                  <Pressable
                    key={match.user.id}
                    onPress={() => openMatch(match)}
                    accessibilityRole="button"
                    className="w-64 rounded-2xl border border-zinc-200 bg-white p-4"
                  >
                    <View className="mb-3 flex-row items-center justify-between">
                      <Text className="text-base font-bold text-primary">
                        {match.user.firstName} {match.user.lastName}
                      </Text>
                      <Text className="rounded-full bg-secondary px-2 py-1 text-xs font-semibold text-primary">
                        {match.type === "DIRECT" ? "Direct" : "One-way"}
                      </Text>
                    </View>
                    <Text className="text-sm text-zinc-600" numberOfLines={2}>
                      {requestedBook?.title} by {requestedBook?.author}
                    </Text>
                    <Text className="mt-2 text-xs font-medium text-zinc-400">
                      {match.distanceKm} km away
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : (
            <Text className="px-6 text-sm text-zinc-500">
              No matches found nearby yet.
            </Text>
          )}
        </Section>

        {/* Categories */}
        <Section>
          <SectionHeader title="Browse by category" />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 24, gap: 10 }}
          >
            {CATEGORIES.map((category) => (
              <TouchableOpacity
                key={category.label}
                onPress={() => search({ category: category.label })}
                activeOpacity={0.8}
                accessibilityRole="button"
                className="flex-row items-center gap-2 rounded-full border border-zinc-200 px-4 py-2.5"
              >
                <Ionicons name={category.icon} size={18} color={DARK} />
                <Text className="text-sm font-medium text-primary">
                  {category.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </Section>

        {/* Recently listed */}
        <Section>
          <SectionHeader title="Recently listed" onSeeAll={() => search()} />
          {isLoadingBooks && books.length === 0 ? (
            <ActivityIndicator size="large" color={DARK} />
          ) : books.length ? (
            <BookRow
              books={books.slice(0, 8)}
              onPressBook={openBook}
              onWantThis={(book) => void addToWishlist(book)}
              isOnWishlist={isOnWishlist}
              savingWishlistBookId={savingWishlistBookId}
            />
          ) : (
            <View className="items-center gap-2 px-6 py-5">
              <Text className="text-center text-zinc-600">
                {booksError?.includes("location")
                  ? "Set your location to discover nearby books."
                  : booksError || "No books are nearby within this radius."}
              </Text>
              {booksError ? (
                <TouchableOpacity
                  onPress={() => void loadBooks()}
                  accessibilityRole="button"
                  className="rounded-lg bg-primary px-4 py-2"
                >
                  <Text className="font-semibold text-white">Try again</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          )}
        </Section>
      </ScrollView>

      <Modal
        visible={notificationsVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setNotificationsVisible(false)}
      >
        <View className="flex-1 justify-end bg-black/40">
          <View className="rounded-t-3xl bg-white px-6 pb-10 pt-5">
            <View className="mb-8 flex-row items-center justify-between">
              <Text className="text-xl font-bold text-primary">Notifications</Text>
              <Pressable
                onPress={() => setNotificationsVisible(false)}
                accessibilityRole="button"
                accessibilityLabel="Close notifications"
                className="h-9 w-9 items-center justify-center rounded-full bg-zinc-100"
              >
                <Ionicons name="close" size={19} color={DARK} />
              </Pressable>
            </View>
            <View className="items-center gap-3 pb-5">
              <View className="h-16 w-16 items-center justify-center rounded-full bg-secondary">
                <Ionicons name="notifications-outline" size={28} color={DARK} />
              </View>
              <Text className="text-lg font-bold text-primary">Notifications are coming soon</Text>
              <Text className="max-w-xs text-center leading-5 text-zinc-500">
                Swap and book updates will appear here when notifications are available.
              </Text>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={searchVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setSearchVisible(false)}
      >
        <KeyboardAvoidingView
          className="flex-1 justify-center bg-black/50 px-5"
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View
            className="rounded-3xl bg-white p-5"
            style={{ maxHeight: "82%" }}
          >
            <View className="mb-4 flex-row items-center justify-between">
              <Text className="text-xl font-bold text-primary">
                {categoryFilter ?? "Search books"}
              </Text>
              <Pressable
                onPress={() => setSearchVisible(false)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Close search"
                className="h-9 w-9 items-center justify-center rounded-full bg-zinc-100"
              >
                <Ionicons name="close" size={20} color={DARK} />
              </Pressable>
            </View>

            <View className="mb-4 flex-row items-center gap-3 rounded-xl bg-zinc-100 px-4">
              <Ionicons name="search" size={20} color="#71717a" />
              <TextInput
                autoFocus
                value={query}
                onChangeText={(value) => {
                  setQuery(value);
                  setSearchResults([]);
                  setIsSearching(true);
                  setSearchError(null);
                }}
                maxLength={100}
                placeholder="Title, author, genre or keywords"
                placeholderTextColor="#71717a"
                returnKeyType="search"
                autoCorrect={false}
                accessibilityLabel="Search books by title or author"
                className="flex-1 py-4 text-base text-black"
              />
              {query.length > 0 ? (
                <Pressable
                  onPress={() => setQuery("")}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel="Clear search"
                >
                  <Ionicons name="close-circle" size={20} color="#a1a1aa" />
                </Pressable>
              ) : null}
            </View>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ gap: 8 }}
            >
              {isSearching ? (
                <ActivityIndicator size="small" color={DARK} />
              ) : searchError ? (
                <Text className="py-6 text-center text-red-600">
                  Search failed: {searchError}
                </Text>
              ) : searchResults.length > 0 ? (
                searchResults.map((book) => (
                  <Pressable
                    key={book.id}
                    onPress={() => openBook(book)}
                    className="flex-row items-center justify-between rounded-xl bg-zinc-50 p-3"
                  >
                    <View className="mr-3 flex-1">
                      <Text
                        className="font-semibold text-primary"
                        numberOfLines={1}
                      >
                        {book.title}
                      </Text>
                      <Text className="text-sm text-zinc-500" numberOfLines={1}>
                        {book.author}
                      </Text>
                    </View>
                    <Text className="text-xs text-zinc-500">
                      {book.condition || book.genre || book.status}
                    </Text>
                  </Pressable>
                ))
              ) : (
                <Text className="py-6 text-center text-zinc-500">
                  {query.trim()
                    ? `No books match: ${query}`
                    : categoryFilter
                      ? `No books found for ${categoryFilter}.`
                      : "No books found nearby."}
                </Text>
              )}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}