import { useCallback, useEffect } from "react";
import {
  ActivityIndicator,
  Alert,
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

import { getAuthErrorMessage } from "@/services/api/auth.api";
import { useWishlistStore } from "@/store/wishlist.store";
import type { WishlistItem } from "@/types/wishlist.types";

export default function WishlistRoute() {
  const router = useRouter();
  const items = useWishlistStore((state) => state.items);
  const isLoading = useWishlistStore((state) => state.isLoading);
  const isSaving = useWishlistStore((state) => state.isSaving);
  const fetchWishlist = useWishlistStore((state) => state.fetchWishlist);
  const deleteItem = useWishlistStore((state) => state.deleteItem);

  const loadWishlist = useCallback(async () => {
    try {
      await fetchWishlist();
    } catch (error) {
      Toast.show({
        type: "error",
        text1: "Couldn't load your wishlist",
        text2: getAuthErrorMessage(error),
      });
    }
  }, [fetchWishlist]);

  useEffect(() => {
    void loadWishlist();
  }, [loadWishlist]);

  const removeItem = (item: WishlistItem) => {
    Alert.alert("Remove from wishlist?", "This book will be removed from your saved list.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () => {
          void deleteItem(item.id).then(
            () => Toast.show({ type: "success", text1: "Removed from wishlist" }),
            (error: unknown) =>
              Toast.show({
                type: "error",
                text1: "Couldn't remove the book",
                text2: getAuthErrorMessage(error),
              }),
          );
        },
      },
    ]);
  };

  return (
    <SafeAreaView className="flex-1 bg-zinc-50" edges={["top"]}>
      <View className="flex-row items-center gap-3 border-b border-zinc-200 bg-white px-5 py-4">
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          className="h-10 w-10 items-center justify-center rounded-full bg-zinc-100"
        >
          <Ionicons name="arrow-back" size={20} color="#0a1122" />
        </Pressable>
        <Text className="text-xl font-bold text-primary">My Wishlist</Text>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 36, flexGrow: 1, gap: 12 }}
        refreshControl={
          <RefreshControl refreshing={isLoading} onRefresh={() => void loadWishlist()} />
        }
      >
        {isLoading && items.length === 0 ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator size="large" color="#0a1122" />
          </View>
        ) : items.length === 0 ? (
          <View className="flex-1 items-center justify-center gap-3 px-6">
            <View className="h-16 w-16 items-center justify-center rounded-full bg-zinc-200">
              <Ionicons name="heart-outline" size={30} color="#0a1122" />
            </View>
            <Text className="text-center text-lg font-bold text-primary">
              Your wishlist is empty
            </Text>
            <Text className="text-center leading-5 text-zinc-500">
              Browse books and tap “Want this” on a book you’d like to save.
            </Text>
            <Pressable
              onPress={() => router.replace("/(tabs)/home")}
              accessibilityRole="button"
              className="mt-2 rounded-xl bg-secondary px-5 py-3"
            >
              <Text className="font-semibold text-primary">Browse books</Text>
            </Pressable>
          </View>
        ) : (
          items.map((item) => (
            <View
              key={item.id}
              className="flex-row items-center gap-3 rounded-2xl border border-zinc-200 bg-white p-4"
            >
              <View className="h-11 w-11 items-center justify-center rounded-full bg-rose-50">
                <Ionicons name="heart" size={20} color="#e11d48" />
              </View>
              <View className="flex-1 gap-1">
                <Text className="text-base font-bold text-primary">
                  {item.title || item.author || item.genre}
                </Text>
                {[item.author, item.genre].filter(Boolean).length > 0 ? (
                  <Text className="text-sm text-zinc-500">
                    {[item.author, item.genre].filter(Boolean).join(" · ")}
                  </Text>
                ) : null}
                {item.note ? (
                  <Text className="text-sm leading-5 text-zinc-600">{item.note}</Text>
                ) : null}
              </View>
              <Pressable
                onPress={() => removeItem(item)}
                disabled={isSaving}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${item.title || item.author || "book"} from wishlist`}
                className="h-10 w-10 items-center justify-center rounded-full"
              >
                <Ionicons name="trash-outline" size={19} color="#dc2626" />
              </Pressable>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
