import { type ReactNode, useCallback, useEffect, useState } from "react";
import {
  Alert,
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import Toast from "react-native-toast-message";

import BookCover from "@/components/books/book-cover";
import { getAuthErrorMessage } from "@/services/api/auth.api";
import { useBooksStore } from "@/store/books.store";
import { useAuthStore } from "@/store/auth.store";
import { useWishlistStore } from "@/store/wishlist.store";

const DARK = "#0a1122";

export default function BookDetailsRoute() {
  const router = useRouter();
  const { id: rawId } = useLocalSearchParams<{ id: string }>();
  const id = Number(rawId);
  const invalidId = !Number.isInteger(id) || id <= 0;
  const book = useBooksStore((state) => state.selectedBook);
  const isLoading = useBooksStore((state) => state.isLoadingBook);
  const isUpdatingBook = useBooksStore((state) => state.isUpdatingBook);
  const isDeletingBook = useBooksStore((state) => state.isDeletingBook);
  const error = useBooksStore((state) => state.error);
  const fetchBookById = useBooksStore((state) => state.fetchBookById);
  const deleteBook = useBooksStore((state) => state.deleteBook);
  const userId = useAuthStore((state) => state.user?.id);
  const wishlistItems = useWishlistStore((state) => state.items);
  const isLoadingWishlist = useWishlistStore((state) => state.isLoading);
  const fetchWishlist = useWishlistStore((state) => state.fetchWishlist);
  const createWishlistItem = useWishlistStore((state) => state.createItem);
  const [isSavingToWishlist, setIsSavingToWishlist] = useState(false);

  useEffect(() => {
    void fetchWishlist().catch((error: unknown) => {
      Toast.show({
        type: "error",
        text1: "Couldn't check your wishlist",
        text2: getAuthErrorMessage(error),
      });
    });
  }, [fetchWishlist]);

  const loadBook = useCallback(async () => {
    if (invalidId) {
      return;
    }

    try {
      await fetchBookById(id);
    } catch (loadError) {
      Toast.show({
        type: "error",
        text1: "Couldn't load the book",
        text2: getAuthErrorMessage(loadError),
      });
    }
  }, [fetchBookById, id, invalidId]);

  useEffect(() => {
    void loadBook();
  }, [loadBook]);

  const currentBook = book?.id === id ? book : null;
  const isOwner = currentBook?.userId === userId;
  const isOnWishlist = currentBook
    ? wishlistItems.some(
        (item) =>
          item.title?.trim().toLowerCase() === currentBook.title.trim().toLowerCase() &&
          item.author?.trim().toLowerCase() === currentBook.author.trim().toLowerCase(),
      )
    : false;

  const saveToWishlist = async () => {
    if (!currentBook || isOnWishlist || isSavingToWishlist) return;

    setIsSavingToWishlist(true);
    try {
      await createWishlistItem({
        title: currentBook.title,
        author: currentBook.author,
        genre: currentBook.genre,
      });
      Toast.show({ type: "success", text1: "Added to your wishlist" });
    } catch (saveError) {
      Toast.show({
        type: "error",
        text1: "Couldn't add this book to your wishlist",
        text2: getAuthErrorMessage(saveError),
      });
    } finally {
      setIsSavingToWishlist(false);
    }
  };

  const confirmDelete = () => {
    Alert.alert(
      "Delete this book?",
      "This will permanently remove your listing.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            void (async () => {
              try {
                await deleteBook(id);
                Toast.show({ type: "success", text1: "Book deleted" });
                router.replace("/books/mine");
              } catch (deleteError) {
                Toast.show({
                  type: "error",
                  text1: "Couldn't delete the book",
                  text2: getAuthErrorMessage(deleteError),
                });
              }
            })();
          },
        },
      ],
    );
  };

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
        <Text className="text-xl font-bold text-primary">Book details</Text>
      </View>

      {invalidId ? (
        <View className="flex-1 items-center justify-center gap-3 px-8">
          <Ionicons name="alert-circle-outline" size={42} color="#71717a" />
          <Text className="text-center text-zinc-600">Invalid book link.</Text>
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            className="rounded-xl bg-secondary px-5 py-3"
          >
            <Text className="font-semibold text-primary">Go back</Text>
          </Pressable>
        </View>
      ) : isLoading && !currentBook ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#0a1122" />
        </View>
      ) : currentBook ? (
        <ScrollView
          refreshControl={
            <RefreshControl refreshing={isLoading} onRefresh={() => void loadBook()} />
          }
          contentContainerStyle={{ padding: 20, paddingBottom: 36, gap: 18 }}
        >
          <View className="items-center rounded-3xl bg-secondary/20 p-5">
            <BookCover
              imageUrl={currentBook.imageUrl}
              style={{ width: 205, height: 290 }}
            />
          </View>
          <View className="gap-2">
            <Text className="text-3xl font-bold text-primary">
              {currentBook.title}
            </Text>
            <Text className="text-base text-zinc-600">
              by {currentBook.author}
            </Text>
          </View>

          <View className="flex-row flex-wrap gap-2">
            {currentBook.genre ? (
              <InfoPill icon="pricetag-outline" label={currentBook.genre} />
            ) : null}
            {currentBook.condition ? (
              <InfoPill
                icon="sparkles-outline"
                label={currentBook.condition}
              />
            ) : null}
            <InfoPill
              icon="checkmark-circle-outline"
              label={currentBook.status.replaceAll("_", " ")}
              highlighted={currentBook.status === "AVAILABLE"}
            />
          </View>

          {isOwner ? (
            <View className="flex-row gap-3">
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: "/books/new",
                    params: { id: String(currentBook.id) },
                  })
                }
                disabled={isUpdatingBook || isDeletingBook}
                accessibilityRole="button"
                className="min-h-12 flex-1 flex-row items-center justify-center gap-2 rounded-xl bg-secondary px-4"
              >
                <Ionicons name="create-outline" size={18} color={DARK} />
                <Text className="font-semibold text-primary">Edit listing</Text>
              </Pressable>
              <Pressable
                onPress={confirmDelete}
                disabled={isUpdatingBook || isDeletingBook}
                accessibilityRole="button"
                className="min-h-12 flex-1 flex-row items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-4"
              >
                {isDeletingBook ? (
                  <ActivityIndicator size="small" color="#dc2626" />
                ) : (
                  <Ionicons name="trash-outline" size={18} color="#dc2626" />
                )}
                <Text className="font-semibold text-red-600">
                  {isDeletingBook ? "Deleting..." : "Delete"}
                </Text>
              </Pressable>
            </View>
          ) : null}

          {!isOwner ? (
            <Pressable
              onPress={() => void saveToWishlist()}
              disabled={isOnWishlist || isLoadingWishlist || isSavingToWishlist}
              accessibilityRole="button"
              className={`min-h-12 flex-row items-center justify-center gap-2 rounded-xl px-4 ${
                isOnWishlist ? "bg-zinc-100" : "bg-secondary"
              }`}
            >
              {isSavingToWishlist ? (
                <ActivityIndicator size="small" color={DARK} />
              ) : (
                <Ionicons
                  name={isOnWishlist ? "heart" : "heart-outline"}
                  size={18}
                  color={DARK}
                />
              )}
              <Text className="font-semibold text-primary">
                {isOnWishlist ? "On your wishlist" : isLoadingWishlist ? "Checking wishlist..." : "Want this"}
              </Text>
            </Pressable>
          ) : null}

          {currentBook.description ? (
            <DetailSection title="About this book">
              <Text className="text-base leading-6 text-zinc-600">
                {currentBook.description}
              </Text>
            </DetailSection>
          ) : null}

          {currentBook.exchangePreferences ? (
            <DetailSection title="Exchange preferences">
              <View className="flex-row items-start gap-2">
                <Ionicons
                  name="swap-horizontal-outline"
                  size={20}
                  color="#0a1122"
                />
                <Text className="flex-1 text-base leading-6 text-zinc-600">
                  {currentBook.exchangePreferences}
                </Text>
              </View>
            </DetailSection>
          ) : null}

          {currentBook.user ? (
            <DetailSection title="Listed by">
              <Text className="text-base font-semibold text-primary">
                {currentBook.user.firstName} {currentBook.user.lastName}
              </Text>
              {currentBook.user.address ? (
                <View className="mt-2 flex-row items-start gap-2">
                  <Ionicons
                    name="location-outline"
                    size={18}
                    color="#71717a"
                  />
                  <Text className="flex-1 text-sm leading-5 text-zinc-500">
                    {currentBook.user.address}
                  </Text>
                </View>
              ) : null}
            </DetailSection>
          ) : null}
        </ScrollView>
      ) : (
        <View className="flex-1 items-center justify-center gap-3 px-8">
          <Ionicons name="alert-circle-outline" size={42} color="#71717a" />
          <Text className="text-center text-zinc-600">
            {error || "This book could not be found."}
          </Text>
          <Pressable
            onPress={() => void loadBook()}
            accessibilityRole="button"
            className="rounded-xl bg-secondary px-5 py-3"
          >
            <Text className="font-semibold text-primary">Try again</Text>
          </Pressable>
        </View>
      )}
    </SafeAreaView>
  );
}

function InfoPill({
  icon,
  label,
  highlighted = false,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  highlighted?: boolean;
}) {
  return (
    <View
      className={`flex-row items-center gap-1.5 rounded-full px-3 py-2 ${
        highlighted ? "bg-secondary" : "bg-zinc-200"
      }`}
    >
      <Ionicons name={icon} size={15} color="#0a1122" />
      <Text className="text-xs font-medium text-primary">{label}</Text>
    </View>
  );
}

function DetailSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <View className="gap-2 rounded-2xl border border-zinc-200 bg-white p-4">
      <Text className="text-base font-bold text-primary">{title}</Text>
      {children}
    </View>
  );
}
