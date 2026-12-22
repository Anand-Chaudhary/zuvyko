import http from 'http'
import jwt from 'jsonwebtoken'
import { WebSocket, WebSocketServer } from 'ws'
import prisma, { SwapStatus } from './prisma'

type ClientState = {
  userId: number | null
  conversations: Set<number>
}

const rooms = new Map<number, Set<WebSocket>>()

function send(ws: WebSocket, payload: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload))
  }
}

function removeFromRooms(ws: WebSocket, state: ClientState) {
  for (const conversationId of state.conversations) {
    const room = rooms.get(conversationId)
    room?.delete(ws)
    if (room?.size === 0) rooms.delete(conversationId)
  }
}

async function authenticate(ws: WebSocket, state: ClientState, token: unknown) {
  if (typeof token !== 'string' || !token) {
    send(ws, { type: 'error', message: 'A valid access token is required' })
    ws.close(1008, 'Authentication required')
    return
  }

  let userId: number
  try {
    const secret = process.env.JWT_SECRET || 'zuvyko_secret_key_2026'
    const payload = jwt.verify(token, secret) as { userId: number }
    if (!Number.isSafeInteger(payload.userId) || payload.userId <= 0) {
      throw new Error('Invalid token subject')
    }
    userId = payload.userId
  } catch {
    send(ws, { type: 'error', message: 'Invalid or expired authentication token' })
    ws.close(1008, 'Authentication failed')
    return
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true },
  })
  if (!user) {
    send(ws, { type: 'error', message: 'User no longer exists' })
    ws.close(1008, 'Authentication failed')
    return
  }
  state.userId = user.id
  send(ws, { type: 'authenticated' })
}

async function joinConversation(ws: WebSocket, state: ClientState, conversationId: unknown) {
  if (state.userId === null) {
    send(ws, { type: 'error', message: 'Authenticate before joining a conversation' })
    return
  }
  if (!Number.isSafeInteger(conversationId) || Number(conversationId) <= 0) {
    send(ws, { type: 'error', message: 'Invalid conversation ID' })
    return
  }

  const conversation = await prisma.conversation.findFirst({
    where: {
      id: Number(conversationId),
      swapRequest: {
        status: { in: [SwapStatus.ACCEPTED, SwapStatus.COMPLETED] },
        OR: [{ requesterId: state.userId }, { ownerId: state.userId }],
      },
    },
    select: { id: true },
  })
  if (!conversation) {
    send(ws, { type: 'error', message: 'Conversation not found or unavailable' })
    return
  }

  const room = rooms.get(conversation.id) ?? new Set<WebSocket>()
  room.add(ws)
  rooms.set(conversation.id, room)
  state.conversations.add(conversation.id)
  send(ws, { type: 'joined', conversationId: conversation.id })
}

export function initializeChatWebSocket(server: http.Server) {
  const wsServer = new WebSocketServer({ server, maxPayload: 16 * 1024 })

  wsServer.on('connection', (ws) => {
    const state: ClientState = { userId: null, conversations: new Set() }

    ws.on('message', (raw, isBinary) => {
      void (async () => {
        if (isBinary) {
          send(ws, { type: 'error', message: 'Binary messages are not supported' })
          return
        }

        let payload: unknown
        try {
          payload = JSON.parse(raw.toString())
        } catch {
          send(ws, { type: 'error', message: 'Invalid message format' })
          return
        }

        if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
          send(ws, { type: 'error', message: 'Invalid message format' })
          return
        }

        const event = payload as Record<string, unknown>
        if (event.type === 'auth') {
          if (state.userId !== null) {
            send(ws, { type: 'error', message: 'Connection is already authenticated' })
            return
          }
          await authenticate(ws, state, event.token)
          return
        }
        if (event.type === 'join') {
          await joinConversation(ws, state, event.conversationId)
          return
        }
        send(ws, { type: 'error', message: 'Unsupported WebSocket event' })
      })().catch((error: unknown) => {
        console.error('WebSocket chat event failed:', error)
        send(ws, { type: 'error', message: 'Unable to process chat event' })
      })
    })

    ws.on('close', () => {
      removeFromRooms(ws, state)
    })
  })

  return wsServer
}

export function publishConversationMessage(
  conversationId: number,
  message: unknown,
  type: 'message.new' | 'message.updated' | 'message.deleted' = 'message.new',
) {
  const room = rooms.get(conversationId)
  if (!room) return
  const payload = JSON.stringify({ type, conversationId, message })
  for (const client of room) {
    if (client.readyState === WebSocket.OPEN) client.send(payload)
  }
}
