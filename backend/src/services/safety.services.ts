import prisma from '../lib/prisma'
import { ApiError } from '../utils/error'

export async function blockUser(blockerId: number, blockedId: number) {
  if (!Number.isSafeInteger(blockedId) || blockedId <= 0) {
    throw new ApiError(400, 'Invalid user ID')
  }
  if (blockerId === blockedId) {
    throw new ApiError(400, 'You cannot block yourself')
  }
  const target = await prisma.user.findUnique({
    where: { id: blockedId },
    select: { id: true },
  })
  if (!target) throw new ApiError(404, 'User not found')

  return prisma.block.upsert({
    where: { blockerId_blockedId: { blockerId, blockedId } },
    update: {},
    create: { blockerId, blockedId },
  })
}

export async function unblockUser(blockerId: number, blockedId: number) {
  if (!Number.isSafeInteger(blockedId) || blockedId <= 0) {
    throw new ApiError(400, 'Invalid user ID')
  }
  return prisma.block.deleteMany({ where: { blockerId, blockedId } })
}

export async function getBlockedUsers(userId: number) {
  return prisma.block.findMany({
    where: { blockerId: userId },
    include: {
      blocked: {
        select: { id: true, firstName: true, lastName: true },
      },
    },
    orderBy: { createdAt: 'desc' },
  })
}

export async function createReport(
  reporterId: number,
  input: unknown,
) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new ApiError(400, 'A request body is required')
  }
  const body = input as Record<string, unknown>
  const targetUserId = Number(body.targetUserId)
  if (!Number.isSafeInteger(targetUserId) || targetUserId <= 0) {
    throw new ApiError(400, 'A valid targetUserId is required')
  }
  if (targetUserId === reporterId) {
    throw new ApiError(400, 'You cannot report yourself')
  }

  const target = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true },
  })
  if (!target) throw new ApiError(404, 'User not found')

  const reason =
    typeof body.reason === 'string' ? body.reason.trim() : ''
  if (!reason || reason.length > 191) {
    throw new ApiError(400, 'Reason is required and must be 191 characters or fewer')
  }

  let details: string | null = null
  if (body.details !== undefined && body.details !== null) {
    if (typeof body.details !== 'string') {
      throw new ApiError(400, 'Details must be a string')
    }
    details = body.details.trim() || null
    if (details && details.length > 5000) {
      throw new ApiError(400, 'Details must be 5000 characters or fewer')
    }
  }

  const parseOptionalId = (value: unknown, name: string) => {
    if (value === undefined || value === null) return null
    const parsed = Number(value)
    if (!Number.isSafeInteger(parsed) || parsed <= 0) {
      throw new ApiError(400, `${name} must be a positive integer`)
    }
    return parsed
  }

  const bookId = parseOptionalId(body.bookId, 'bookId')
  const messageId = parseOptionalId(body.messageId, 'messageId')

  if (bookId !== null) {
    const book = await prisma.book.findUnique({
      where: { id: bookId },
      select: { id: true, userId: true },
    })
    if (!book || book.userId !== targetUserId) {
      throw new ApiError(400, 'bookId must belong to the reported user')
    }
  }

  if (messageId !== null) {
    const message = await prisma.message.findUnique({
      where: { id: messageId },
      select: { senderId: true },
    })
    if (!message || message.senderId !== targetUserId) {
      throw new ApiError(400, 'messageId must belong to the reported user')
    }
  }

  return prisma.report.create({
    data: {
      reporterId,
      targetUserId,
      bookId,
      messageId,
      reason,
      details,
    },
  })
}
