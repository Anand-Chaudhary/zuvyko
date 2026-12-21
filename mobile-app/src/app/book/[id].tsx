import { type ReactNode, useCallback, useEffect, useState } from "react";
import {
  Alert,
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import {
  useLocalSearchParams,
  useRouter,
  type RelativePathString,
} from "expo-router";
import Toast from "react-native-toast-message";

import BookCover from "@/components/books/book-cover";
import { getAuthErrorMessage } from "@/services/api/auth.api";
import { useBooksStore } from "@/store/books.store";
import { useAuthStore } from "@/store/auth.store";
import { useSwapsStore } from "@/store/swaps.store";
import { useWishlistStore } from "@/store/wishlist.store";
import { safetyApi } from "@/services/api/safety.api";

const DARK = "#0a1122";

export default function BookDetailsRoute() {
  const router = useRouter();
  const {
    id: rawId,
    offeredBookId,
    openRequest,
  } = useLocalSearchParams<{
    id: string;
    offeredBookId?: string;
    openRequest?: string;
  }>();
  const id = Number(rawId);
  const invalidId = !Number.isInteger(id) || id <= 0;
  const book = useBooksStore((state) => state.selectedBook);
  const isLoading = useBooksStore((state) => state.isLoadingBook);
  const isUpdatingBook = useBooksStore((state) => state.isUpdatingBook);
  const isDeletingBook = useBooksStore((state) => state.isDeletingBook);
  const error = useBooksStore((state) => state.error);
  const fetchBookById = useBooksStore((state) => state.fetchBookById);
  const deleteBook = useBooksStore((state) => state.deleteBook);
  const myBooks = useBooksStore((state) => state.myBooks);
  const isLoadingMyBooks = useBooksStore((state) => state.isLoadingMyBooks);
  const fetchMyBooks = useBooksStore((state) => state.fetchMyBooks);
  const userId = useAuthStore((state) => state.user?.id);
  const createSwap = useSwapsStore((state) => state.createRequest);
  const wishlistItems = useWishlistStore((state) => state.items);
  const isLoadingWishlist = useWishlistStore((state) => state.isLoading);
  const fetchWishlist = useWishlistStore((state) => state.fetchWishlist);
  const createWishlistItem = useWishlistStore((state) => state.createItem);
  const [isSavingToWishlist, setIsSavingToWishlist] = useState(false);
  const [requestModalVisible, setRequestModalVisible] = useState(false);
  const [selectedOfferId, setSelectedOfferId] = useState<number | null>(null);
  const [swapMessage, setSwapMessage] = useState("");
  const [isCreatingSwap, setIsCreatingSwap] = useState(false);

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
  useEffect(() => {
    if (openRequest !== "true" || !currentBook || isOwner) return;
    const offeredId = Number(offeredBookId);
    setSelectedOfferId(
      Number.isSafeInteger(offeredId) && offeredId > 0 ? offeredId : null,
    );
    setRequestModalVisible(true);
    void fetchMyBooks().catch((loadError: unknown) => {
      Toast.show({
        type: "error",
        text1: "Couldn't load your available books",
        text2: getAuthErrorMessage(loadError),
      });
    });
  }, [currentBook, fetchMyBooks, isOwner, offeredBookId, openRequest]);
  const isOnWishlist = currentBook
    ? wishlistItems.some(
        (item) =>
          item.title?.trim().toLowerCase() === currentBook.title.trim().toLowerCase() &&
          item.author?.trim().toLowerCase() === currentBook.author.trim().toLowerCase(),
      )
    : false;
  const availableMyBooks = myBooks.filter((item) => item.status === "AVAILABLE");

  const openRequestForm = () => {
    setSelectedOfferId(null);
    setSwapMessage("");
    setRequestModalVisible(true);
    void fetchMyBooks().catch((loadError: unknown) => {
      Toast.show({
        type: "error",
        text1: "Couldn't load your available books",
        text2: getAuthErrorMessage(loadError),
      });
    });
  };

  const submitSwapRequest = async () => {
    if (!currentBook || isCreatingSwap) return;

    setIsCreatingSwap(true);
    try {
      await createSwap({
        requestedBookId: currentBook.id,
        ...(selectedOfferId !== null ? { offeredBookId: selectedOfferId } : {}),
        ...(swapMessage.trim() ? { message: swapMessage.trim() } : {}),
      });
      setRequestModalVisible(false);
      Toast.show({ type: "success", text1: "Swap request sent" });
      router.push("/swaps" as RelativePathString);
    } catch (requestError) {
      Toast.show({
        type: "error",
        text1: "Couldn't send the swap request",
        text2: getAuthErrorMessage(requestError),
      });
    } finally {
      setIsCreatingSwap(false);
    }
  };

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

  const blockListedUser = () => {
    if (!currentBook?.user) return;
    Alert.alert(
      "Block this user?",
      "They will no longer appear in discoveries and cannot send swap requests or messages.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Block",
          style: "destructive",
          onPress: () => {
            void safetyApi.blockUser(currentBook.user!.id)
              .then(() => Toast.show({ type: "success", text1: "User blocked" }))
              .catch((blockError) =>
                Toast.show({
                  type: "error",
                  text1: "Couldn't block user",
                  text2: getAuthErrorMessage(blockError),
                }),
              );
          },
        },
      ],
    );
  };

  const reportListedUser = () => {
    if (!currentBook?.user) return;
    Alert.alert(
      "Report this listing?",
      "Choose a reason for the report.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Inappropriate",
          onPress: () => {
            void safetyApi.reportUser({
              targetUserId: currentBook.user!.id,
              bookId: currentBook.id,
              reason: "Inappropriate listing",
            })
              .then(() => Toast.show({ type: "success", text1: "Report submitted" }))
              .catch((reportError) =>
                Toast.show({
                  type: "error",
                  text1: "Couldn't submit report",
                  text2: getAuthErrorMessage(reportError),
                }),
              );
          },
        },
        {
          text: "Suspicious",
          onPress: () => {
            void safetyApi.reportUser({
              targetUserId: currentBook.user!.id,
              bookId: currentBook.id,
              reason: "Suspicious activity",
            })
              .then(() => Toast.show({ type: "success", text1: "Report submitted" }))
              .catch((reportError) =>
                Toast.show({
                  type: "error",
                  text1: "Couldn't submit report",
                  text2: getAuthErrorMessage(reportError),
                }),
              );
          },
        },
      ],
    );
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

          {!isOwner && currentBook.status === "AVAILABLE" ? (
            <Pressable
              onPress={openRequestForm}
              accessibilityRole="button"
              className="min-h-12 flex-row items-center justify-center gap-2 rounded-xl bg-secondary px-4"
            >
              <Ionicons name="swap-horizontal-outline" size={19} color={DARK} />
              <Text className="font-semibold text-primary">Request swap</Text>
            </Pressable>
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

          {!isOwner ? (
            <View className="flex-row gap-3">
              <Pressable
                onPress={blockListedUser}
                accessibilityRole="button"
                className="min-h-11 flex-1 flex-row items-center justify-center gap-2 rounded-xl border border-zinc-300 bg-white px-4"
              >
                <Ionicons name="ban-outline" size={17} color="#71717a" />
                <Text className="font-semibold text-zinc-700">Block user</Text>
              </Pressable>
              <Pressable
                onPress={reportListedUser}
                accessibilityRole="button"
                className="min-h-11 flex-1 flex-row items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-4"
              >
                <Ionicons name="flag-outline" size={17} color="#dc2626" />
                <Text className="font-semibold text-red-600">Report</Text>
              </Pressable>
            </View>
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

      <Modal
        visible={requestModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setRequestModalVisible(false)}
      >
        <View className="flex-1 justify-end bg-black/50">
          <View className="max-h-[88%] rounded-t-3xl bg-white px-5 pb-8 pt-5">
            <View className="mb-4 flex-row items-center justify-between">
              <View className="gap-0.5">
                <Text className="text-xl font-bold text-primary">Request this book</Text>
                <Text className="text-sm text-zinc-500">
                  Offer a book or leave your offer open.
                </Text>
              </View>
              <Pressable
                onPress={() => setRequestModalVisible(false)}
                accessibilityRole="button"
                accessibilityLabel="Close request form"
                className="h-9 w-9 items-center justify-center rounded-full bg-zinc-100"
              >
                <Ionicons name="close" size={20} color={DARK} />
              </Pressable>
            </View>

            <View className="mb-4 flex-row items-center gap-3 rounded-xl bg-secondary/20 p-3">
              <Ionicons name="book-outline" size={20} color={DARK} />
              <View className="flex-1">
                <Text className="text-xs text-zinc-600">You’re requesting</Text>
                <Text className="font-semibold text-primary" numberOfLines={1}>
                  {currentBook?.title}
                </Text>
              </View>
            </View>

            <Text className="mb-2 text-sm font-semibold text-primary">
              Your offer <Text className="font-normal text-zinc-500">(optional)</Text>
            </Text>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              className="max-h-52"
              contentContainerStyle={{ gap: 8 }}
            >
              <OfferOption
                title="No book yet"
                subtitle="Ask the owner what they would like"
                selected={selectedOfferId === null}
                onPress={() => setSelectedOfferId(null)}
              />
              {isLoadingMyBooks ? (
                <ActivityIndicator size="small" color={DARK} />
              ) : availableMyBooks.length ? (
                availableMyBooks.map((item) => (
                  <OfferOption
                    key={item.id}
                    title={item.title}
                    subtitle={item.author}
                    selected={selectedOfferId === item.id}
                    onPress={() => setSelectedOfferId(item.id)}
                  />
                ))
              ) : (
                <Text className="px-2 py-2 text-sm text-zinc-500">
                  You don’t have another available book to offer right now.
                </Text>
              )}
            </ScrollView>

            <Text className="mb-2 mt-4 text-sm font-semibold text-primary">
              Message <Text className="font-normal text-zinc-500">(optional)</Text>
            </Text>
            <TextInput
              value={swapMessage}
              onChangeText={setSwapMessage}
              placeholder="Add a short note for the owner"
              placeholderTextColor="#a1a1aa"
              maxLength={1000}
              multiline
              textAlignVertical="top"
              className="min-h-20 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-3 text-base text-primary"
            />
            <Pressable
              onPress={() => void submitSwapRequest()}
              disabled={isCreatingSwap}
              accessibilityRole="button"
              className={`mt-4 min-h-12 flex-row items-center justify-center gap-2 rounded-xl bg-secondary px-4 ${
                isCreatingSwap ? "opacity-60" : ""
              }`}
            >
              {isCreatingSwap ? (
                <ActivityIndicator size="small" color={DARK} />
              ) : (
                <Ionicons name="send-outline" size={18} color={DARK} />
              )}
              <Text className="font-semibold text-primary">
                {isCreatingSwap ? "Sending request..." : "Send request"}
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function OfferOption({
  title,
  subtitle,
  selected,
  onPress,
}: {
  title: string;
  subtitle: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      className={`min-h-14 flex-row items-center gap-3 rounded-xl border px-3 py-2 ${
        selected ? "border-secondary bg-secondary/20" : "border-zinc-200 bg-white"
      }`}
    >
      <Ionicons
        name={selected ? "radio-button-on" : "radio-button-off"}
        size={19}
        color={DARK}
      />
      <View className="flex-1 gap-0.5">
        <Text className="text-sm font-semibold text-primary">{title}</Text>
        <Text className="text-xs text-zinc-500">{subtitle}</Text>
      </View>
    </Pressable>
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
