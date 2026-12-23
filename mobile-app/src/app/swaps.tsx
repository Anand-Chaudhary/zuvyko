import { useCallback, useEffect, useState } from "react";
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
import {
  useLocalSearchParams,
  useRouter,
  type RelativePathString,
} from "expo-router";
import Toast from "react-native-toast-message";

import BookCover from "@/components/books/book-cover";
import { getAuthErrorMessage } from "@/services/api/auth.api";
import { type SwapBox } from "@/services/api/swaps.api";
import { useAuthStore } from "@/store/auth.store";
import { useSwapsStore } from "@/store/swaps.store";
import type { SwapRequest, SwapStatus } from "@/types/swaps.types";

const DARK = "#0a1122";

export default function SwapsRoute() {
  const router = useRouter();
  const { box: requestedBox } = useLocalSearchParams<{ box?: string }>();
  const userId = useAuthStore((state) => state.user?.id);
  const incoming = useSwapsStore((state) => state.incoming);
  const outgoing = useSwapsStore((state) => state.outgoing);
  const isLoading = useSwapsStore((state) => state.isLoading);
  const isMutating = useSwapsStore((state) => state.isMutating);
  const error = useSwapsStore((state) => state.error);
  const fetchSwaps = useSwapsStore((state) => state.fetchSwaps);
  const acceptRequest = useSwapsStore((state) => state.acceptRequest);
  const declineRequest = useSwapsStore((state) => state.declineRequest);
  const cancelRequest = useSwapsStore((state) => state.cancelRequest);
  const completeRequest = useSwapsStore((state) => state.completeRequest);
  const [box, setBox] = useState<SwapBox>(
    requestedBox === "outgoing" ? "outgoing" : "incoming",
  );
  const swaps = box === "incoming" ? incoming : outgoing;

  useEffect(() => {
    if (requestedBox === "incoming" || requestedBox === "outgoing") {
      setBox(requestedBox);
    }
  }, [requestedBox]);

  const loadSwaps = useCallback(async () => {
    try {
      await fetchSwaps(box);
    } catch (loadError) {
      Toast.show({
        type: "error",
        text1: "Couldn't load swaps",
        text2: getAuthErrorMessage(loadError),
      });
    }
  }, [box, fetchSwaps]);

  useEffect(() => {
    void loadSwaps();
  }, [loadSwaps]);

  const performAction = async (
    action: "accept" | "decline" | "cancel" | "complete",
    request: SwapRequest,
  ) => {
    try {
      if (action === "accept") await acceptRequest(request.id);
      if (action === "decline") await declineRequest(request.id);
      if (action === "cancel") await cancelRequest(request.id);
      if (action === "complete") await completeRequest(request.id);

      const messages = {
        accept: "Swap accepted",
        decline: "Request declined",
        cancel: "Swap cancelled",
        complete: "Completion recorded",
      };
      Toast.show({ type: "success", text1: messages[action] });
    } catch (actionError) {
      Toast.show({
        type: "error",
        text1: "Couldn't update the swap",
        text2: getAuthErrorMessage(actionError),
      });
    }
  };

  const confirmAction = (
    action: "decline" | "cancel",
    request: SwapRequest,
  ) => {
    const isDecline = action === "decline";
    Alert.alert(
      isDecline ? "Decline this request?" : "Cancel this swap?",
      isDecline
        ? "The requester will be notified that you passed."
        : "Any books reserved for this swap will become available again.",
      [
        { text: "Keep it", style: "cancel" },
        {
          text: isDecline ? "Decline" : "Cancel swap",
          style: "destructive",
          onPress: () => void performAction(action, request),
        },
      ],
    );
  };

  const handleRefresh = async () => {
    await loadSwaps();
  };

  const retry = () => {
    void loadSwaps();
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
        <View className="flex-1 gap-0.5">
          <Text className="text-xl font-bold text-primary">Swaps</Text>
          <Text className="text-xs text-zinc-500">
            Requests and exchanges with readers
          </Text>
        </View>
        <View className="h-10 w-10 items-center justify-center rounded-full bg-secondary">
          <Ionicons name="swap-horizontal" size={21} color={DARK} />
        </View>
      </View>

      <View className="mx-5 mt-4 flex-row rounded-2xl bg-zinc-200/70 p-1">
        <SwapTab
          label="Incoming"
          count={incoming.length}
          selected={box === "incoming"}
          onPress={() => setBox("incoming")}
        />
        <SwapTab
          label="Outgoing"
          count={outgoing.length}
          selected={box === "outgoing"}
          onPress={() => setBox("outgoing")}
        />
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 36, flexGrow: 1, gap: 12 }}
        refreshControl={
          <RefreshControl refreshing={isLoading} onRefresh={() => void handleRefresh()} />
        }
      >
        {isLoading && swaps.length === 0 ? (
          <View className="flex-1 items-center justify-center py-16">
            <ActivityIndicator size="large" color={DARK} />
          </View>
        ) : error && swaps.length === 0 ? (
          <View className="flex-1 items-center justify-center gap-3 py-16">
            <Text className="text-center text-zinc-600">{error}</Text>
            <Pressable
              onPress={retry}
              accessibilityRole="button"
              className="rounded-xl bg-secondary px-5 py-3"
            >
              <Text className="font-semibold text-primary">Try again</Text>
            </Pressable>
          </View>
        ) : swaps.length === 0 ? (
          <View className="flex-1 items-center justify-center gap-3 px-6 py-16">
            <View className="h-16 w-16 items-center justify-center rounded-full bg-secondary">
              <Ionicons name="swap-horizontal-outline" size={30} color={DARK} />
            </View>
            <Text className="text-xl font-bold text-primary">
              No {box} swaps yet
            </Text>
            <Text className="text-center leading-5 text-zinc-500">
              {box === "incoming"
                ? "Requests from other readers will appear here."
                : "When you request a book, you can follow it here."}
            </Text>
            {box === "outgoing" ? (
              <Pressable
                onPress={() => router.replace("/(tabs)/home")}
                accessibilityRole="button"
                className="mt-2 rounded-xl bg-secondary px-5 py-3"
              >
                <Text className="font-semibold text-primary">Browse books</Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          swaps.map((request) => (
            <SwapCard
              key={request.id}
              request={request}
              box={box}
              userId={userId}
              disabled={isMutating}
              onAccept={() => void performAction("accept", request)}
              onDecline={() => confirmAction("decline", request)}
              onCancel={() => confirmAction("cancel", request)}
              onComplete={() => void performAction("complete", request)}
              onChat={() => {
                if (!request.conversation?.id) {
                  Toast.show({ type: "error", text1: "Chat is not ready yet" });
                  return;
                }
                router.push({
                  pathname: `/conversations/${request.conversation.id}` as RelativePathString,
                });
              }}
            />
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function SwapTab({
  label,
  count,
  selected,
  onPress,
}: {
  label: string;
  count: number;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      className={`min-h-11 flex-1 flex-row items-center justify-center gap-2 rounded-xl ${
        selected ? "bg-secondary" : "bg-transparent"
      }`}
    >
      <Text className="text-sm font-semibold text-primary">{label}</Text>
      <View className={`min-w-6 items-center rounded-full px-1.5 py-0.5 ${selected ? "bg-white/60" : "bg-white"}`}>
        <Text className="text-xs font-bold text-primary">{count}</Text>
      </View>
    </Pressable>
  );
}

function SwapCard({
  request,
  box,
  userId,
  disabled,
  onAccept,
  onDecline,
  onCancel,
  onComplete,
  onChat,
}: {
  request: SwapRequest;
  box: SwapBox;
  userId?: number;
  disabled: boolean;
  onAccept: () => void;
  onDecline: () => void;
  onCancel: () => void;
  onComplete: () => void;
  onChat: () => void;
}) {
  const otherParticipant =
    box === "incoming" ? request.requester : request.owner;
  const hasConfirmed =
    userId === request.requesterId
      ? request.requesterDoneAt !== null
      : request.ownerDoneAt !== null;

  return (
    <View className="gap-4 rounded-2xl border border-zinc-200 bg-white p-4">
      <View className="flex-row items-start justify-between gap-3">
        <View className="flex-1 gap-1">
          <Text className="text-sm text-zinc-500">
            {box === "incoming" ? "Request from" : "You requested a book from"}
          </Text>
          <Text className="text-base font-bold text-primary">
            {otherParticipant.firstName} {otherParticipant.lastName}
          </Text>
        </View>
        <StatusBadge status={request.status} />
      </View>

      <BookLine label="Requested book" book={request.requestedBook} />
      {request.offeredBook ? (
        <BookLine label={box === "incoming" ? "Offered to you" : "Your offer"} book={request.offeredBook} />
      ) : (
        <View className="flex-row items-center gap-2 rounded-xl bg-zinc-50 px-3 py-2.5">
          <Ionicons name="chatbubble-ellipses-outline" size={17} color="#71717a" />
          <Text className="flex-1 text-sm text-zinc-600">
            {box === "incoming"
              ? "They haven't offered a book yet."
              : "You left your offer open."}
          </Text>
        </View>
      )}

      {request.message ? (
        <View className="gap-1 rounded-xl bg-zinc-50 p-3">
          <Text className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
            Message
          </Text>
          <Text className="text-sm leading-5 text-zinc-700">{request.message}</Text>
        </View>
      ) : null}

      {request.status === "PENDING" ? (
        <Text className="text-xs text-zinc-500">
          Expires {new Date(request.expiresAt).toLocaleDateString()}
        </Text>
      ) : null}

      {request.status === "PENDING" && box === "incoming" ? (
        <View className="flex-row gap-2">
          <ActionButton
            label="Accept"
            icon="checkmark"
            onPress={onAccept}
            disabled={disabled}
            accent
          />
          <ActionButton
            label="Decline"
            icon="close"
            onPress={onDecline}
            disabled={disabled}
            destructive
          />
        </View>
      ) : null}

      {request.status === "PENDING" && box === "outgoing" ? (
        <ActionButton
          label="Cancel request"
          icon="close"
          onPress={onCancel}
          disabled={disabled}
          destructive
        />
      ) : null}

      {request.status === "ACCEPTED" ? (
        <View className="gap-2">
          <ActionButton
            label="Open chat"
            icon="chatbubble-ellipses-outline"
            onPress={onChat}
            disabled={disabled}
            accent
          />
          {hasConfirmed ? (
            <View className="flex-row items-center justify-center gap-2 rounded-xl bg-zinc-100 py-3">
              <Ionicons name="time-outline" size={17} color={DARK} />
              <Text className="text-sm font-semibold text-primary">
                Waiting for the other person to confirm
              </Text>
            </View>
          ) : (
            <ActionButton
              label="Mark swap complete"
              icon="checkmark-done-outline"
              onPress={onComplete}
              disabled={disabled}
              accent
            />
          )}
          <ActionButton
            label="Cancel accepted swap"
            icon="close"
            onPress={onCancel}
            disabled={disabled}
            destructive
          />
        </View>
      ) : null}

      {request.status === "COMPLETED" && request.conversation?.id ? (
        <ActionButton
          label="View chat"
          icon="chatbubble-ellipses-outline"
          onPress={onChat}
          disabled={disabled}
          accent
        />
      ) : null}
    </View>
  );
}

function BookLine({
  label,
  book,
}: {
  label: string;
  book: SwapRequest["requestedBook"];
}) {
  return (
    <View className="flex-row items-center gap-3 rounded-xl bg-zinc-50 p-3">
      <BookCover imageUrl={book.imageUrl} style={{ width: 48, height: 64 }} />
      <View className="flex-1 gap-1">
        <Text className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
          {label}
        </Text>
        <Text className="text-sm font-bold text-primary" numberOfLines={2}>
          {book.title}
        </Text>
        <Text className="text-xs text-zinc-500" numberOfLines={1}>
          {book.author}
        </Text>
      </View>
    </View>
  );
}

function StatusBadge({ status }: { status: SwapStatus }) {
  const accent = status === "ACCEPTED" || status === "COMPLETED";
  return (
    <View className={`rounded-full px-3 py-1.5 ${accent ? "bg-secondary" : "bg-zinc-100"}`}>
      <Text className="text-xs font-bold text-primary">
        {status.toLowerCase()}
      </Text>
    </View>
  );
}

function ActionButton({
  label,
  icon,
  onPress,
  disabled,
  accent = false,
  destructive = false,
}: {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  disabled: boolean;
  accent?: boolean;
  destructive?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      className={`min-h-11 flex-1 flex-row items-center justify-center gap-2 rounded-xl px-3 ${
        accent
          ? "bg-secondary"
          : destructive
            ? "border border-red-200 bg-white"
            : "bg-zinc-100"
      } ${disabled ? "opacity-50" : ""}`}
    >
      <Ionicons
        name={icon}
        size={17}
        color={destructive ? "#dc2626" : DARK}
      />
      <Text className={`text-sm font-semibold ${destructive ? "text-red-600" : "text-primary"}`}>
        {label}
      </Text>
    </Pressable>
  );
}
