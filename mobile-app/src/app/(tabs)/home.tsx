import { SafeAreaView } from "react-native-safe-area-context";
import {
  Alert,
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
import { ReactNode, useState } from "react";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";

import { getAuthErrorMessage } from "@/services/api/auth.api";
import { useAuthStore } from "@/store/auth.store";

/* ------------------------------------------------------------------ */
/* Placeholder data: replace with your auth state and API responses    */
/* ------------------------------------------------------------------ */

type Book = {
  id: string;
  title: string;
  author: string;
  price: number;
  condition: "Like new" | "Good" | "Fair";
  exchange: boolean; // can be swapped, not only bought
  coverColor: string;
  categories: string[];
};

// TODO: set to your real currency
const CURRENCY = "Rs.";

// TODO: fetch from the API
const TOP_SELLERS: Book[] = [
  { id: "1", title: "Atomic Habits", author: "James Clear", price: 450, condition: "Good", exchange: true, coverColor: "#fde68a", categories: ["Non-fiction"] },
  { id: "2", title: "Concepts of Physics", author: "H. C. Verma", price: 600, condition: "Like new", exchange: false, coverColor: "#bfdbfe", categories: ["College books", "School textbooks"] },
  { id: "3", title: "The Alchemist", author: "Paulo Coelho", price: 250, condition: "Good", exchange: true, coverColor: "#fbcfe8", categories: ["Novels"] },
  { id: "4", title: "Rich Dad Poor Dad", author: "Robert Kiyosaki", price: 300, condition: "Fair", exchange: true, coverColor: "#bbf7d0", categories: ["Non-fiction"] },
];

// TODO: fetch from the API
const RECENT: Book[] = [
  { id: "5", title: "Sapiens", author: "Yuval Noah Harari", price: 550, condition: "Like new", exchange: true, coverColor: "#ddd6fe", categories: ["Non-fiction"] },
  { id: "6", title: "Wings of Fire", author: "A. P. J. Abdul Kalam", price: 200, condition: "Good", exchange: true, coverColor: "#fed7aa", categories: ["Non-fiction"] },
  { id: "7", title: "Organic Chemistry", author: "Morrison & Boyd", price: 700, condition: "Fair", exchange: false, coverColor: "#a5f3fc", categories: ["College books", "Competitive exams", "School textbooks"] },
  { id: "8", title: "Ikigai", author: "Héctor García", price: 280, condition: "Good", exchange: true, coverColor: "#fecaca", categories: ["Non-fiction"] },
];

const ALL_BOOKS = [...TOP_SELLERS, ...RECENT];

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
  const initials =
    `${user?.firstName[0] ?? ""}${user?.lastName[0] ?? ""}`.toUpperCase() ||
    "R";

  return (
    <View
      style={{ width: size, height: size, borderRadius: size / 2 }}
      className="items-center justify-center overflow-hidden bg-primary"
    >
      <Text className="text-base font-semibold text-secondary">{initials}</Text>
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
          <Text className="text-sm font-semibold text-zinc-500">See all</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

function BookCard({ book, onPress }: { book: Book; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${book.title} by ${book.author}, ${CURRENCY} ${book.price}`}
      className="w-40 gap-2"
    >
      <View
        style={{ backgroundColor: book.coverColor }}
        className="h-48 items-center justify-center rounded-2xl"
      >
        <Ionicons name="book" size={44} color="rgba(10,17,34,0.35)" />
        {book.exchange && (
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
        <View className="mt-1 flex-row items-center justify-between">
          <Text className="text-base font-bold text-primary">
            {CURRENCY} {book.price}
          </Text>
          <Text className="text-xs text-zinc-500">{book.condition}</Text>
        </View>
      </View>
    </Pressable>
  );
}

function BookRow({
  books,
  onPressBook,
}: {
  books: Book[];
  onPressBook: (book: Book) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: 24, gap: 16 }}
    >
      {books.map((book) => (
        <BookCard key={book.id} book={book} onPress={() => onPressBook(book)} />
      ))}
    </ScrollView>
  );
}

function QuickAction({
  icon,
  label,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      accessibilityRole="button"
      className="flex-1 items-center gap-2 rounded-2xl border border-zinc-200 bg-white py-4"
    >
      <View className="h-11 w-11 items-center justify-center rounded-full bg-primary">
        <Ionicons name={icon} size={22} color="#ffffff" />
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
  const logout = useAuthStore((state) => state.logout);
  const [query, setQuery] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [searchVisible, setSearchVisible] = useState(false);
  const [exchangeOnly, setExchangeOnly] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);

  const search = (
    params: { q?: string; category?: string; exchangeOnly?: boolean } = {},
  ) => {
    setQuery(params.q ?? "");
    setExchangeOnly(Boolean(params.exchangeOnly));
    setCategoryFilter(params.category ?? null);
    setSearchVisible(true);
  };

  const normalizedQuery = query.trim().toLowerCase();
  const searchResults = ALL_BOOKS.filter((book) => {
    const matchesQuery =
      !normalizedQuery ||
      `${book.title} ${book.author}`.toLowerCase().includes(normalizedQuery);
    const matchesCategory =
      !categoryFilter || book.categories.includes(categoryFilter);
    return (
      matchesQuery &&
      matchesCategory &&
      (!exchangeOnly || book.exchange)
    );
  });

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      // TODO: refetch top sellers and recent listings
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
    Alert.alert("Log out", "Are you sure you want to log out of Zuvygo?", [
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
    router.push({ pathname: "/book/[id]", params: { id: book.id } });
  };

  return (
    <SafeAreaView className="flex-1 bg-white" edges={["top"]}>
      {/* Header: avatar (opens profile) and logout */}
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

        <Pressable
          onPress={handleLogout}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Log out"
          className="h-11 w-11 items-center justify-center rounded-full border border-zinc-200"
        >
          <Ionicons name="log-out-outline" size={22} color={DARK} />
        </Pressable>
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
            <Text className="text-2xl font-bold text-white">
              Welcome to Zuvygo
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
          <QuickAction icon="add-circle-outline" label="List a book" onPress={() => router.push("/books/new")} />
          <QuickAction
            icon="swap-horizontal-outline"
            label="Swap"
            onPress={() => search({ exchangeOnly: true })}
          />
          <QuickAction icon="library-outline" label="My books" onPress={() => router.push("/books/mine")} />
        </View>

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

        {/* Top sellers */}
        <Section>
          <SectionHeader title="Top sellers" onSeeAll={() => search()} />
          <BookRow books={TOP_SELLERS} onPressBook={openBook} />
        </Section>

        {/* Recently listed */}
        <Section>
          <SectionHeader title="Recently listed" onSeeAll={() => search()} />
          <BookRow books={RECENT} onPressBook={openBook} />
        </Section>
      </ScrollView>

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
                onChangeText={setQuery}
                placeholder="Title or author"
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
              {searchResults.length > 0 ? (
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
                    <Text className="font-semibold text-primary">
                      {CURRENCY} {book.price}
                    </Text>
                  </Pressable>
                ))
              ) : (
                <Text className="py-6 text-center text-zinc-500">
                  No books match "{query}".
                </Text>
              )}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}