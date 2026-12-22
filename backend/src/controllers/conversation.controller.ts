import { NextFunction, Request, Response } from 'express'
import { ApiError } from '../utils/error'
import {
  getConversationMessages,
  getConversations,
  editConversationMessage,
  deleteConversationMessage,
  markConversationRead,
  sendConversationMessage,
} from '../services/conversation.services'

function requireUserId(req: Request) {
  if (!req.user?.id) throw new ApiError(401, 'Unauthorized')
  return req.user.id
}

function parseConversationId(req: Request) {
  const id = Number(req.params.id)
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new ApiError(400, 'Invalid conversation ID')
  }
  return id
}

function parseMessageId(req: Request) {
  const id = Number(req.params.messageId)
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new ApiError(400, 'Invalid message ID')
  }
  return id
}

export async function listConversations(req: Request, res: Response, next: NextFunction) {
  try {
    const conversations = await getConversations(requireUserId(req))
    return res.success({
      success: true,
      message: 'Conversations retrieved successfully',
      status: 200,
      data: { conversations },
    })
  } catch (error) {
    next(error)
  }
}

export async function listMessages(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await getConversationMessages(
      requireUserId(req),
      parseConversationId(req),
      { cursor: req.query.cursor, limit: req.query.limit },
    )
    return res.success({
      success: true,
      message: 'Messages retrieved successfully',
      status: 200,
      data: result,
    })
  } catch (error) {
    next(error)
  }
}

export async function createMessage(req: Request, res: Response, next: NextFunction) {
  try {
    const message = await sendConversationMessage(
      requireUserId(req),
      parseConversationId(req),
      req.body,
    )
    return res.success({
      success: true,
      message: 'Message sent successfully',
      status: 201,
      data: { message },
    })
  } catch (error) {
    next(error)
  }
}

export async function updateMessage(req: Request, res: Response, next: NextFunction) {
  try {
    const message = await editConversationMessage(
      requireUserId(req),
      parseConversationId(req),
      parseMessageId(req),
      req.body,
    )
    return res.success({
      success: true,
      message: 'Message updated successfully',
      status: 200,
      data: { message },
    })
  } catch (error) {
    next(error)
  }
}

export async function removeMessage(req: Request, res: Response, next: NextFunction) {
  try {
    const message = await deleteConversationMessage(
      requireUserId(req),
      parseConversationId(req),
      parseMessageId(req),
    )
    return res.success({
      success: true,
      message: 'Message deleted successfully',
      status: 200,
      data: { message },
    })
  } catch (error) {
    next(error)
  }
}

export async function markRead(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await markConversationRead(
      requireUserId(req),
      parseConversationId(req),
    )
    return res.success({
      success: true,
      message: 'Conversation marked as read',
      status: 200,
      data: { updatedCount: result.count },
    })
  } catch (error) {
    next(error)
  }
}
