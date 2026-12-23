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

import { getAuthErrorMessage } from "@/services/api/auth.api";
import { useNotificationsStore } from "@/store/notifications.store";
import type { NotificationItem } from "@/types/notifications.types";

const DARK = "#0a1122";

function getIcon(type: string): keyof typeof Ionicons.glyphMap {
  if (type === "new_message") return "chatbubble-ellipses-outline";
  if (type === "swap_accepted" || type === "swap_completed") {
    return "checkmark-circle-outline";
  }
  if (type === "swap_declined" || type === "swap_cancelled") {
    return "close-circle-outline";
  }
  return "swap-horizontal-outline";
}

function formatTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const elapsed = Date.now() - date.getTime();
  if (elapsed < 60_000) return "Just now";
  if (elapsed < 3_600_000) return `${Math.floor(elapsed / 60_000)}m ago`;
  if (elapsed < 86_400_000) return `${Math.floor(elapsed / 3_600_000)}h ago`;
  return date.toLocaleDateString();
}

export default function NotificationsScreen() {
  const router = useRouter();
  const items = useNotificationsStore((state) => state.items);
  const unreadCount = useNotificationsStore((state) => state.unreadCount);
  const isLoading = useNotificationsStore((state) => state.isLoading);
  const error = useNotificationsStore((state) => state.error);
  const fetchNotifications = useNotificationsStore(
    (state) => state.fetchNotifications,
  );
  const markRead = useNotificationsStore((state) => state.markRead);
  const markAllRead = useNotificationsStore((state) => state.markAllRead);

  const loadNotifications = useCallback(async () => {
    try {
      await fetchNotifications();
    } catch (loadError) {
      Toast.show({
        type: "error",
        text1: "Couldn't load notifications",
        text2: getAuthErrorMessage(loadError),
      });
    }
  }, [fetchNotifications]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  const openNotification = async (item: NotificationItem) => {
    try {
      if (!item.readAt) await markRead(item.id);
    } catch (markError) {
      Toast.show({
        type: "error",
        text1: "Couldn't update notification",
        text2: getAuthErrorMessage(markError),
      });
    }

    if (item.data?.conversationId) {
      router.push({
        pathname: "/conversations/[id]",
        params: { id: String(item.data.conversationId) },
      });
    } else {
      router.push({
        pathname: "/swaps",
        params: { box: item.data?.box ?? "incoming" },
      });
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllRead();
    } catch (markError) {
      Toast.show({
        type: "error",
        text1: "Couldn't update notifications",
        text2: getAuthErrorMessage(markError),
      });
    }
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
          <Ionicons name="arrow-back" size={20} color={DARK} />
        </Pressable>
        <View className="flex-1">
          <Text className="text-xl font-bold text-primary">Notifications</Text>
          <Text className="text-xs text-zinc-500">
            Swap and chat updates for you
          </Text>
        </View>
        {unreadCount > 0 ? (
          <Pressable
            onPress={() => void handleMarkAllRead()}
            accessibilityRole="button"
            className="px-1 py-2"
          >
            <Text className="text-sm font-semibold text-primary">Mark all read</Text>
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          padding: 16,
          paddingBottom: 36,
          gap: 10,
        }}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={() => void loadNotifications()}
          />
        }
      >
        {isLoading && items.length === 0 ? (
          <View className="flex-1 items-center justify-center py-16">
            <ActivityIndicator size="large" color={DARK} />
          </View>
        ) : error && items.length === 0 ? (
          <View className="flex-1 items-center justify-center gap-3 py-16">
            <Text className="text-center text-zinc-600">{error}</Text>
            <Pressable
              onPress={() => void loadNotifications()}
              accessibilityRole="button"
              className="rounded-xl bg-secondary px-5 py-3"
            >
              <Text className="font-semibold text-primary">Try again</Text>
            </Pressable>
          </View>
        ) : items.length === 0 ? (
          <View className="flex-1 items-center justify-center gap-3 px-6 py-16">
            <View className="h-16 w-16 items-center justify-center rounded-full bg-secondary">
              <Ionicons name="notifications-outline" size={29} color={DARK} />
            </View>
            <Text className="text-xl font-bold text-primary">You&apos;re all caught up</Text>
            <Text className="text-center leading-5 text-zinc-500">
              Swap requests, decisions, and new chat messages will show up here.
            </Text>
          </View>
        ) : (
          items.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => void openNotification(item)}
              accessibilityRole="button"
              className={`flex-row items-start gap-3 rounded-2xl border p-4 ${
                item.readAt
                  ? "border-zinc-200 bg-white"
                  : "border-secondary bg-secondary/30"
              }`}
            >
              <View className="h-11 w-11 items-center justify-center rounded-full bg-white">
                <Ionicons name={getIcon(item.type)} size={21} color={DARK} />
              </View>
              <View className="flex-1 gap-1">
                <View className="flex-row items-start justify-between gap-2">
                  <Text className="flex-1 font-bold text-primary">{item.title}</Text>
                  <Text className="text-xs text-zinc-400">
                    {formatTime(item.createdAt)}
                  </Text>
                </View>
                <Text className="text-sm leading-5 text-zinc-600">{item.body}</Text>
              </View>
              {!item.readAt ? (
                <View className="mt-1 h-2 w-2 rounded-full bg-primary" />
              ) : null}
            </Pressable>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
