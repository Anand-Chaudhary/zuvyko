import { unlink } from 'node:fs/promises'
import path from 'node:path'
import prisma from '../lib/prisma'
import { ApiError } from '../utils/error'

const userDeletionSnapshot = {
  include: {
    otps: true,
    books: {
      include: {
        requestedSwapRequests: {
          include: { conversation: { include: { messages: true } } },
        },
        offeredSwapRequests: {
          include: { conversation: { include: { messages: true } } },
        },
      },
    },
    wishlistItems: true,
    outgoingSwapRequests: {
      include: { conversation: { include: { messages: true } } },
    },
    incomingSwapRequests: {
      include: { conversation: { include: { messages: true } } },
    },
    blockedUsers: true,
    blockingUsers: true,
    sentMessages: true,
    pushTokens: true,
    notifications: true,
    reportsMade: true,
    reportsReceived: true,
  },
}

export async function deleteUserAccount(userId: number) {
  const uploadedFiles: string[] = []
  const result = await prisma.$transaction(async (transaction) => {
    const user = await transaction.user.findUnique({
      where: { id: userId },
      ...userDeletionSnapshot,
    })

    if (!user) {
      throw new ApiError(404, 'User not found')
    }

    const imageUrls = [
      user.profileImageUrl,
      ...user.books.map((book) => book.imageUrl),
    ]
    for (const imageUrl of imageUrls) {
      const match = imageUrl?.match(/^\/uploads\/(books|profiles)\/([A-Za-z0-9._-]+)$/)
      if (match && match[2] !== '.' && match[2] !== '..') {
        uploadedFiles.push(path.join(process.cwd(), 'uploads', match[1], match[2]))
      }
    }

    const data = JSON.parse(JSON.stringify(user))
    const archive = await transaction.archivedUser.create({
      data: {
        originalUserId: userId,
        data,
      },
      select: { id: true },
    })

    await transaction.swapRequest.deleteMany({
      where: {
        OR: [
          { requesterId: userId },
          { ownerId: userId },
          { requestedBook: { is: { userId } } },
        ],
      },
    })

    await transaction.user.delete({ where: { id: userId } })
    return { archiveId: archive.id }
  })

  const cleanupResults = await Promise.all(
    uploadedFiles.map(async (filePath) => {
      try {
        await unlink(filePath)
        return null
      } catch (error) {
        if (
          typeof error === 'object' &&
          error !== null &&
          'code' in error &&
          error.code === 'ENOENT'
        ) {
          return null
        }
        return { filePath, error }
      }
    }),
  )
  const cleanupFailures = cleanupResults.filter((result) => result !== null)
  for (const failure of cleanupFailures) {
    console.error('Account deletion upload cleanup failed', failure)
  }

  return { ...result, cleanupComplete: cleanupFailures.length === 0 }
}
