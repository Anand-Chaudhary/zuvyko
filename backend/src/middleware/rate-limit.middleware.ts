import { NextFunction, Request, RequestHandler, Response } from 'express'

type RateLimitOptions = {
  windowMs: number
  limit: number
  name: string
}

type Entry = {
  timestamps: number[]
}

export function createRateLimiter(options: RateLimitOptions): RequestHandler {
  const entries = new Map<string, Entry>()

  return (req: Request, res: Response, next: NextFunction) => {
    const key = req.user?.id ? `user:${req.user.id}:${options.name}` : `ip:${req.ip}:${options.name}`
    const now = Date.now()
    const entry = entries.get(key) ?? { timestamps: [] }
    entry.timestamps = entry.timestamps.filter((timestamp) => now - timestamp < options.windowMs)

    res.setHeader('X-RateLimit-Limit', String(options.limit))
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, options.limit - entry.timestamps.length)))
    res.setHeader('X-RateLimit-Reset', String(Math.ceil((now + options.windowMs) / 1000)))

    if (entry.timestamps.length >= options.limit) {
      res.setHeader('Retry-After', String(Math.ceil(options.windowMs / 1000)))
      res.status(429).json({
        success: false,
        message: 'Too many requests',
        status: 429,
        code: 'RATE_LIMITED',
        data: null,
      })
      return
    }

    entry.timestamps.push(now)
    entries.set(key, entry)
    next()
  }
}

export const searchRateLimit = createRateLimiter({
  windowMs: 60_000,
  limit: 60,
  name: 'search',
})

export const swapCreationRateLimit = createRateLimiter({
  windowMs: 60_000,
  limit: 10,
  name: 'swap-create',
})

export const messageRateLimit = createRateLimiter({
  windowMs: 60_000,
  limit: 20,
  name: 'message',
})
