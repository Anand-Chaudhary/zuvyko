import prisma from '../lib/prisma'
import { ApiError } from '../utils/error'

type PushPlatform = 'ios' | 'android' | 'web'

function normalizePlatform(value: unknown): PushPlatform {
  if (value === 'ios' || value === 'android' || value === 'web') return value
  throw new ApiError(400, 'Platform must be ios, android or web')
}

export async function registerPushToken(
  userId: number,
  input: unknown,
) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new ApiError(400, 'A request body is required')
  }

  const body = input as Record<string, unknown>
  const token = typeof body.token === 'string' ? body.token.trim() : ''
  if (!token) throw new ApiError(400, 'Push token is required')
  if (token.length > 255) throw new ApiError(400, 'Push token is too long')

  const platform = normalizePlatform(body.platform)
  return prisma.pushToken.upsert({
    where: { token },
    update: { userId, platform },
    create: { userId, token, platform },
  })
}

export async function removePushToken(userId: number, token?: unknown) {
  if (typeof token === 'string' && token.trim()) {
    return prisma.pushToken.deleteMany({
      where: { userId, token: token.trim() },
    })
  }
  return prisma.pushToken.deleteMany({ where: { userId } })
}

export async function setPushEnabled(userId: number, enabled: unknown) {
  if (typeof enabled !== 'boolean') {
    throw new ApiError(400, 'enabled must be a boolean')
  }
  return prisma.user.update({
    where: { id: userId },
    data: { pushEnabled: enabled },
    select: { id: true, pushEnabled: true },
  })
}

export async function getPushSetting(userId: number) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: { pushEnabled: true },
  })
}

export async function removeAllPushTokens(userId: number) {
  return prisma.pushToken.deleteMany({ where: { userId } })
}

export async function sendPushToUser(
  userId: number,
  title: string,
  body: string,
  data: Record<string, unknown> = {},
) {
  let user
  try {
    user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        pushEnabled: true,
        pushTokens: { select: { token: true } },
      },
    })
  } catch (error) {
    console.error('Push token lookup failed', error)
    return
  }
  if (!user?.pushEnabled || user.pushTokens.length === 0) return

  const messages = user.pushTokens
    .map(({ token }) => token)
    .filter((token) => token.startsWith('ExponentPushToken[') || token.startsWith('ExpoPushToken['))
    .map((token) => ({
      to: token,
      title,
      body,
      sound: 'default',
      data,
    }))

  if (messages.length === 0) return

  try {
    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Accept-encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(messages),
    })
  } catch (error) {
    console.error('Expo push delivery failed', error)
  }
}
