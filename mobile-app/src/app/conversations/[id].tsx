import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import Toast from "react-native-toast-message";

import { getAuthErrorMessage } from "@/services/api/auth.api";
import { conversationsApi } from "@/services/api/conversations.api";
import { connectChatSocket, type ChatSocketEvent } from "@/services/ws";
import { useAuthStore } from "@/store/auth.store";
import type { ChatConversation, ChatMessage } from "@/types/conversations.types";

const DARK = "#0a1122";

export default function ConversationRoute() {
  const router = useRouter();
  const { id: rawId } = useLocalSearchParams<{ id: string }>();
  const conversationId = Number(rawId);
  const token = useAuthStore((state) => state.token);
  const userId = useAuthStore((state) => state.user?.id);
  const [conversation, setConversation] = useState<ChatConversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [nextCursor, setNextCursor] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);

  const addMessage = useCallback((message: ChatMessage) => {
    setMessages((current) =>
      current.some((item) => item.id === message.id) ? current : [...current, message],
    );
  }, []);

  useEffect(() => {
    if (!Number.isSafeInteger(conversationId) || conversationId <= 0) {
      return;
    }

    let active = true;
    let socket: WebSocket | null = null;
    const initialize = async () => {
      try {
        const [conversations, page] = await Promise.all([
          conversationsApi.getConversations(),
          conversationsApi.getMessages(conversationId),
        ]);
        if (!active) return;
        const selected = conversations.find((item) => item.id === conversationId);
        if (!selected) throw new Error("Conversation not found.");
        setConversation(selected);
        setMessages(page.messages);
        setNextCursor(page.nextCursor);
        await conversationsApi.markRead(conversationId);
        if (token) {
          socket = connectChatSocket(token, conversationId, (event: ChatSocketEvent) => {
            if (event.type === "message.new" && event.conversationId === conversationId) {
              const incoming = event.message as ChatMessage;
              addMessage(incoming);
              if (incoming.senderId !== userId) {
                void conversationsApi.markRead(conversationId).catch(() => undefined);
              }
            }
            if (event.type === "error") {
              Toast.show({ type: "error", text1: "Chat connection issue", text2: event.message });
            }
          });
        }
      } catch (error) {
        if (active) {
          Toast.show({
            type: "error",
            text1: "Couldn't open this chat",
            text2: getAuthErrorMessage(error),
          });
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };

    void initialize();
    return () => {
      active = false;
      socket?.close();
    };
  }, [addMessage, conversationId, token, userId]);

  const loadOlder = async () => {
    if (!nextCursor || isLoadingOlder) return;
    setIsLoadingOlder(true);
    try {
      const page = await conversationsApi.getMessages(conversationId, { cursor: nextCursor });
      setMessages((current) => [
        ...page.messages.filter((message) => !current.some((item) => item.id === message.id)),
        ...current,
      ]);
      setNextCursor(page.nextCursor);
    } catch (error) {
      Toast.show({
        type: "error",
        text1: "Couldn't load earlier messages",
        text2: getAuthErrorMessage(error),
      });
    } finally {
      setIsLoadingOlder(false);
    }
  };

  const sendMessage = async () => {
    const body = draft.trim();
    if (!body || isSending) return;
    setIsSending(true);
    try {
      const message = await conversationsApi.sendMessage(conversationId, body);
      addMessage(message);
      setDraft("");
    } catch (error) {
      Toast.show({
        type: "error",
        text1: "Couldn't send message",
        text2: getAuthErrorMessage(error),
      });
    } finally {
      setIsSending(false);
    }
  };

  const swap = conversation?.swapRequest;
  const otherParticipant = swap
    ? swap.requesterId === userId
      ? swap.owner
      : swap.requester
    : null;

  return (
    <SafeAreaView className="flex-1 bg-zinc-50" edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={0}
      >
      <View className="flex-row items-center gap-3 border-b border-zinc-200 bg-white px-4 py-3">
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          className="h-10 w-10 items-center justify-center rounded-full bg-secondary"
        >
          <Ionicons name="arrow-back" size={20} color={DARK} />
        </Pressable>
        <View className="flex-1">
          <Text className="font-bold text-primary">
            {otherParticipant
              ? `${otherParticipant.firstName} ${otherParticipant.lastName}`
              : "Chat"}
          </Text>
          <Text className="text-xs text-zinc-500">
            {swap ? `${swap.requestedBook.title} · ${swap.status.toLowerCase()}` : "Swap chat"}
          </Text>
        </View>
      </View>

      {swap ? (
        <View className="flex-row flex-wrap gap-2 border-b border-zinc-200 bg-white px-4 pb-3">
          <BookTag title={swap.requestedBook.title} />
          {swap.offeredBook ? <BookTag title={swap.offeredBook.title} /> : null}
          <Text className="self-center text-xs text-zinc-500">
            {swap.requester.firstName} and {swap.owner.firstName}
          </Text>
        </View>
      ) : null}

      {swap?.status === "ACCEPTED" ? (
        <View className="gap-1 border-b border-amber-200 bg-amber-50 px-4 py-3">
          <Text className="text-xs font-bold text-amber-800">Safety reminder</Text>
          <Text className="text-xs leading-4 text-amber-800">
            Meet in a public place and tell someone you trust before the swap.
          </Text>
          {swap.meetingDetails?.address ? (
            <Text className="mt-1 text-xs font-medium text-amber-900">
              Meeting address: {swap.meetingDetails.address}
            </Text>
          ) : null}
        </View>
      ) : null}

        <FlatList
          inverted
          data={[...messages].reverse()}
          keyExtractor={(message) => String(message.id)}
          contentContainerStyle={{ flexGrow: 1, padding: 16, gap: 10 }}
          renderItem={({ item: message }) => {
            const mine = message.senderId === userId;
            return (
              <View
                className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                  mine ? "self-end bg-primary" : "self-start bg-white"
                }`}
              >
                <Text className={mine ? "text-white" : "text-primary"}>{message.body}</Text>
                <Text className={`mt-1 text-right text-[10px] ${mine ? "text-zinc-300" : "text-zinc-400"}`}>
                  {new Date(message.createdAt).toLocaleTimeString([], {
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </Text>
              </View>
            );
          }}
          ListEmptyComponent={
            <View className="flex-1 items-center justify-center">
              {!Number.isSafeInteger(conversationId) || conversationId <= 0 ? (
                <Text className="text-sm text-zinc-500">Invalid conversation link.</Text>
              ) : isLoading ? (
                <ActivityIndicator size="large" color={DARK} />
              ) : !conversation ? (
                <Text className="text-sm text-zinc-500">This conversation is unavailable.</Text>
              ) : (
                <Text className="text-sm text-zinc-500">Start the conversation.</Text>
              )}
            </View>
          }
          ListFooterComponent={
            nextCursor ? (
              <Pressable
                onPress={() => void loadOlder()}
                disabled={isLoadingOlder}
                className="items-center py-2"
              >
                {isLoadingOlder ? (
                  <ActivityIndicator size="small" color={DARK} />
                ) : (
                  <Text className="text-sm font-semibold text-zinc-500">Load earlier messages</Text>
                )}
              </Pressable>
            ) : undefined
          }
        />

        <View className="flex-row items-end gap-2 border-t border-zinc-200 bg-white px-4 py-3">
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="Write a message..."
            placeholderTextColor="#a1a1aa"
            multiline
            maxLength={2000}
            textAlignVertical="center"
            className="max-h-28 min-h-11 flex-1 rounded-2xl bg-zinc-100 px-4 py-3 text-base text-primary"
          />
          <Pressable
            onPress={() => void sendMessage()}
            disabled={!draft.trim() || isSending}
            accessibilityRole="button"
            accessibilityLabel="Send message"
            className="h-11 w-11 items-center justify-center rounded-full bg-secondary"
          >
            {isSending ? (
              <ActivityIndicator size="small" color={DARK} />
            ) : (
              <Ionicons name="send" size={18} color={DARK} />
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function BookTag({ title }: { title: string }) {
  return (
    <View className="flex-row items-center gap-1 rounded-full bg-zinc-100 px-3 py-1.5">
      <Ionicons name="book-outline" size={13} color={DARK} />
      <Text className="max-w-40 text-xs font-medium text-primary" numberOfLines={1}>
        {title}
      </Text>
    </View>
  );
}
