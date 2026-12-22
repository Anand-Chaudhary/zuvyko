import type { ChatMessage } from "@/types/conversations.types";

export type ChatSocketEvent =
  | { type: "authenticated" }
  | { type: "joined"; conversationId: number }
  | {
      type: "message.new" | "message.updated" | "message.deleted";
      conversationId: number;
      message: ChatMessage;
    }
  | { type: "error"; message: string };

export function connectChatSocket(
  token: string,
  conversationId: number,
  onEvent: (event: ChatSocketEvent) => void,
): WebSocket {
  const url = process.env.EXPO_PUBLIC_WS_URL;
  if (!url) {
    throw new Error("WebSocket URL is not configured.");
  }

  const socket = new WebSocket(url);
  socket.addEventListener("open", () => {
    socket.send(JSON.stringify({ type: "auth", token }));
  });
  socket.addEventListener("message", (event) => {
    try {
      const payload = JSON.parse(String(event.data)) as ChatSocketEvent;
      onEvent(payload);
      if (payload.type === "authenticated" && socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: "join", conversationId }));
      }
    } catch {
      onEvent({ type: "error", message: "Received an invalid chat update." });
    }
  });
  socket.addEventListener("error", () => {
    onEvent({ type: "error", message: "The chat connection was interrupted." });
  });
  return socket;
}