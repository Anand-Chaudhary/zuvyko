import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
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
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editingMessage, setEditingMessage] = useState<ChatMessage | null>(null);
  const [selectedMessage, setSelectedMessage] = useState<ChatMessage | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);
  const [isDeletingMessage, setIsDeletingMessage] = useState(false);

  const addMessage = useCallback((message: ChatMessage) => {
    setMessages((current) =>
      current.some((item) => item.id === message.id) ? current : [...current, message],
    );
  }, []);

  const replaceMessage = useCallback((message: ChatMessage) => {
    setMessages((current) =>
      current.map((item) => (item.id === message.id ? message : item)),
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
              addMessage(event.message);
              if (event.message.senderId !== userId) {
                void conversationsApi.markRead(conversationId).catch(() => undefined);
              }
            }
            if (
              (event.type === "message.updated" || event.type === "message.deleted") &&
              event.conversationId === conversationId
            ) {
              replaceMessage(event.message);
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
  }, [addMessage, conversationId, replaceMessage, token, userId]);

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

  const saveEditedMessage = async () => {
    if (!editingMessage || isSending) return;
    const body = draft.trim();
    if (!body) return;

    setIsSending(true);
    try {
      const updated = await conversationsApi.editMessage(
        conversationId,
        editingMessage.id,
        body,
      );
      replaceMessage(updated);
      setDraft("");
      setEditingMessage(null);
    } catch (error) {
      Toast.show({
        type: "error",
        text1: "Couldn't edit message",
        text2: getAuthErrorMessage(error),
      });
    } finally {
      setIsSending(false);
    }
  };

  const sendMessage = async () => {
    if (editingMessage) {
      await saveEditedMessage();
      return;
    }
    const body = draft.trim();
    if (!body || isSending) return;
    setIsSending(true);
    try {
      const message = await conversationsApi.sendMessage(
        conversationId,
        body,
        replyTo?.id,
      );
      addMessage(message);
      setDraft("");
      setReplyTo(null);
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

  const deleteMessage = async (message: ChatMessage) => {
    setIsDeletingMessage(true);
    try {
      const deleted = await conversationsApi.deleteMessage(
        conversationId,
        message.id,
      );
      replaceMessage(deleted);
      if (editingMessage?.id === message.id) {
        setEditingMessage(null);
        setDraft("");
      }
    } catch (error) {
      Toast.show({
        type: "error",
        text1: "Couldn't delete message",
        text2: getAuthErrorMessage(error),
      });
    } finally {
      setIsDeletingMessage(false);
    }
  };

  const confirmDeleteMessage = (message: ChatMessage) => {
    setSelectedMessage(null);
    Alert.alert("Delete message?", "It will be removed for everyone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => void deleteMessage(message),
      },
    ]);
  };

  const cancelComposerAction = () => {
    setReplyTo(null);
    if (editingMessage) setDraft("");
    setEditingMessage(null);
  };

  const swap = conversation?.swapRequest;
  const otherParticipant = swap
    ? swap.requesterId === userId
      ? swap.owner
      : swap.requester
    : null;
  const messageForActions = selectedMessage;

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
                {message.replyTo ? (
                  <View
                    className={`mb-2 rounded-xl border-l-2 px-2 py-1 ${
                      mine ? "border-secondary bg-white/10" : "border-primary bg-zinc-50"
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold ${
                        mine ? "text-secondary" : "text-primary"
                      }`}
                    >
                      {message.replyTo.sender.firstName}
                    </Text>
                    <Text
                      className={`text-xs ${
                        mine ? "text-white" : "text-zinc-600"
                      }`}
                      numberOfLines={2}
                    >
                      {message.replyTo.deletedAt
                        ? "Message deleted"
                        : message.replyTo.body}
                    </Text>
                  </View>
                ) : null}
                <Text
                  className={`${mine ? "text-white" : "text-primary"} ${
                    message.deletedAt ? "italic opacity-70" : ""
                  }`}
                >
                  {message.deletedAt ? "This message was deleted" : message.body}
                </Text>
                <View className="mt-1 flex-row items-center justify-end gap-2">
                  {message.editedAt && !message.deletedAt ? (
                    <Text
                      className={`text-[10px] ${
                        mine ? "text-zinc-300" : "text-zinc-400"
                      }`}
                    >
                      edited
                    </Text>
                  ) : null}
                  <Text
                    className={`text-[10px] ${
                      mine ? "text-zinc-300" : "text-zinc-400"
                    }`}
                  >
                    {new Date(message.createdAt).toLocaleTimeString([], {
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </Text>
                  {!message.deletedAt ? (
                    <Pressable
                      onPress={() => setSelectedMessage(message)}
                      accessibilityRole="button"
                      accessibilityLabel="Message actions"
                      className="ml-1 h-6 w-6 items-center justify-center"
                    >
                      <Ionicons
                        name="ellipsis-horizontal"
                        size={15}
                        color={mine ? "#d4d4d8" : "#71717a"}
                      />
                    </Pressable>
                  ) : null}
                </View>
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

        {replyTo || editingMessage ? (
          <View className="flex-row items-center gap-3 border-t border-zinc-200 bg-white px-4 pb-2 pt-3">
            <View className="h-9 w-1 rounded-full bg-secondary" />
            <View className="flex-1">
              <Text className="text-xs font-bold text-primary">
                {editingMessage
                  ? "Editing message"
                  : `Replying to ${replyTo?.sender.firstName ?? "message"}`}
              </Text>
              <Text className="text-xs text-zinc-500" numberOfLines={1}>
                {editingMessage
                  ? editingMessage.body
                  : replyTo?.body}
              </Text>
            </View>
            <Pressable
              onPress={cancelComposerAction}
              accessibilityRole="button"
              accessibilityLabel="Cancel reply or edit"
              className="h-8 w-8 items-center justify-center rounded-full bg-zinc-100"
            >
              <Ionicons name="close" size={17} color={DARK} />
            </Pressable>
          </View>
        ) : null}

        <View className="flex-row items-end gap-2 border-t border-zinc-200 bg-white px-4 py-3">
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder={
              editingMessage
                ? "Edit your message..."
                : replyTo
                  ? "Write a reply..."
                  : "Write a message..."
            }
            placeholderTextColor="#a1a1aa"
            multiline
            maxLength={2000}
            textAlignVertical="center"
            className="max-h-28 min-h-11 flex-1 rounded-2xl bg-zinc-100 px-4 py-3 text-base text-primary"
          />
          <Pressable
            onPress={() => void sendMessage()}
            disabled={!draft.trim() || isSending || isDeletingMessage}
            accessibilityRole="button"
            accessibilityLabel={editingMessage ? "Save message" : "Send message"}
            className="h-11 w-11 items-center justify-center rounded-full bg-secondary"
          >
            {isSending ? (
              <ActivityIndicator size="small" color={DARK} />
            ) : (
              <Ionicons
                name={editingMessage ? "checkmark" : "send"}
                size={18}
                color={DARK}
              />
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      <Modal
        visible={messageForActions !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedMessage(null)}
      >
        <View className="flex-1 justify-end bg-black/40">
          <Pressable
            onPress={() => setSelectedMessage(null)}
            accessibilityRole="button"
            accessibilityLabel="Close message actions"
            className="absolute inset-0"
          />
          <View className="rounded-t-3xl bg-white px-5 pb-8 pt-4">
            <View className="mb-4 h-1 w-10 self-center rounded-full bg-zinc-300" />
            <Text className="mb-3 text-base font-bold text-primary">
              Message actions
            </Text>
            {messageForActions && !messageForActions.deletedAt ? (
              <Pressable
                onPress={() => {
                  if (editingMessage) setDraft("");
                  setEditingMessage(null);
                  setReplyTo(messageForActions);
                  setSelectedMessage(null);
                }}
                accessibilityRole="button"
                className="flex-row items-center gap-3 rounded-xl px-2 py-3"
              >
                <Ionicons name="return-down-back-outline" size={20} color={DARK} />
                <Text className="text-sm font-medium text-primary">Reply</Text>
              </Pressable>
            ) : null}
            {messageForActions &&
            messageForActions.senderId === userId &&
            !messageForActions.deletedAt ? (
              <>
                <Pressable
                  onPress={() => {
                    setReplyTo(null);
                    setEditingMessage(messageForActions);
                    setDraft(messageForActions.body);
                    setSelectedMessage(null);
                  }}
                  accessibilityRole="button"
                  className="flex-row items-center gap-3 rounded-xl px-2 py-3"
                >
                  <Ionicons name="create-outline" size={20} color={DARK} />
                  <Text className="text-sm font-medium text-primary">Edit</Text>
                </Pressable>
                <Pressable
                  onPress={() => confirmDeleteMessage(messageForActions)}
                  disabled={isDeletingMessage}
                  accessibilityRole="button"
                  className="flex-row items-center gap-3 rounded-xl px-2 py-3"
                >
                  <Ionicons name="trash-outline" size={20} color="#dc2626" />
                  <Text className="text-sm font-medium text-red-600">Delete</Text>
                </Pressable>
              </>
            ) : null}
            <Pressable
              onPress={() => setSelectedMessage(null)}
              accessibilityRole="button"
              className="mt-2 items-center rounded-xl bg-zinc-100 py-3"
            >
              <Text className="text-sm font-semibold text-primary">Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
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
