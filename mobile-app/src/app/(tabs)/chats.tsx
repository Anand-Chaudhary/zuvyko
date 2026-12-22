import { useCallback } from "react";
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
import { useFocusEffect, useRouter, type RelativePathString } from "expo-router";
import Toast from "react-native-toast-message";

import { getAuthErrorMessage } from "@/services/api/auth.api";
import { useConversationsStore } from "@/store/conversations.store";
import { useAuthStore } from "@/store/auth.store";

const DARK = "#0a1122";

export default function ChatsRoute() {
  const router = useRouter();
  const userId = useAuthStore((state) => state.user?.id);
  const conversations = useConversationsStore((state) => state.conversations);
  const isLoading = useConversationsStore((state) => state.isLoading);
  const fetchConversations = useConversationsStore((state) => state.fetchConversations);

  const loadConversations = useCallback(async () => {
    try {
      await fetchConversations();
    } catch (error) {
      Toast.show({
        type: "error",
        text1: "Couldn't load chats",
        text2: getAuthErrorMessage(error),
      });
    }
  }, [fetchConversations]);

  useFocusEffect(
    useCallback(() => {
      void loadConversations();
    }, [loadConversations]),
  );

  return (
    <SafeAreaView className="flex-1 bg-zinc-50" edges={["top"]}>
      <View className="flex-row items-center gap-3 border-b border-zinc-200 bg-white px-5 py-4">
        <View className="h-10 w-10 items-center justify-center rounded-full bg-secondary">
          <Ionicons name="chatbubbles-outline" size={21} color={DARK} />
        </View>
        <View>
          <Text className="text-xl font-bold text-primary">Chats</Text>
          <Text className="text-xs text-zinc-500">Conversations for accepted swaps</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ flexGrow: 1, padding: 16, gap: 10 }}
        refreshControl={
          <RefreshControl refreshing={isLoading} onRefresh={() => void loadConversations()} />
        }
      >
        {isLoading && conversations.length === 0 ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator size="large" color={DARK} />
          </View>
        ) : conversations.length === 0 ? (
          <View className="flex-1 items-center justify-center gap-3 px-8">
            <Ionicons name="chatbubbles-outline" size={42} color="#a1a1aa" />
            <Text className="text-center text-lg font-bold text-primary">No chats yet</Text>
            <Text className="text-center leading-5 text-zinc-500">
              Accepting a swap request opens a private chat with the other reader.
            </Text>
          </View>
        ) : (
          conversations.map((conversation) => {
            const swap = conversation.swapRequest;
            const other = swap.requesterId === userId ? swap.owner : swap.requester;
            return (
              <Pressable
                key={conversation.id}
                onPress={() =>
                  router.push({
                    pathname: `/conversations/${conversation.id}` as RelativePathString,
                  })
                }
                accessibilityRole="button"
                className="flex-row items-center gap-3 rounded-2xl border border-zinc-200 bg-white p-4"
              >
                <View className="h-12 w-12 items-center justify-center rounded-full bg-secondary">
                  <Text className="text-base font-bold text-primary">
                    {other.firstName.slice(0, 1).toUpperCase()}
                  </Text>
                </View>
                <View className="flex-1 gap-1">
                  <View className="flex-row items-center justify-between gap-2">
                    <Text className="flex-1 font-bold text-primary" numberOfLines={1}>
                      {other.firstName} {other.lastName}
                    </Text>
                    <Text className="text-xs text-zinc-400">{swap.status.toLowerCase()}</Text>
                  </View>
                  <Text className="text-sm text-zinc-500" numberOfLines={1}>
                    {conversation.lastMessage?.deletedAt
                      ? "Message deleted"
                      : conversation.lastMessage?.body ?? `Swap: ${swap.requestedBook.title}`}
                  </Text>
                </View>
                {conversation.unreadCount > 0 ? (
                  <View className="min-w-6 items-center rounded-full bg-secondary px-2 py-1">
                    <Text className="text-xs font-bold text-primary">
                      {conversation.unreadCount}
                    </Text>
                  </View>
                ) : null}
                <Ionicons name="chevron-forward" size={18} color="#a1a1aa" />
              </Pressable>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
