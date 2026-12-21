import prisma, { BookStatus } from '../lib/prisma'
import { ApiError } from '../utils/error'
import { getNearbyBooks, type GetNearbyBooksQuery } from './book.services'
import { sendPushToUser } from './push.services'

type WishlistMatchInput = {
  title?: string | null
  author?: string | null
  genre?: string | null
}

type BookMatchInput = {
  id: number
  title: string
  author: string
  genre?: string | null
  condition?: string | null
  imageUrl?: string | null
  status?: string
  userId?: number
}

function normalize(value: string | null | undefined) {
  return value?.trim().toLowerCase() || ''
}

function valueMatches(wishlistValue: string | null | undefined, bookValue: string | null | undefined) {
  const wanted = normalize(wishlistValue)
  const available = normalize(bookValue)
  if (!wanted || !available) return false
  return available === wanted || available.includes(wanted) || wanted.includes(available)
}

export function wishlistMatchesBook(wishlist: WishlistMatchInput, book: BookMatchInput) {
  return (
    valueMatches(wishlist.title, book.title) ||
    valueMatches(wishlist.author, book.author) ||
    valueMatches(wishlist.genre, book.genre)
  )
}

export function findMatchingBooks(wishlist: WishlistMatchInput[], books: BookMatchInput[]) {
  return books.filter((book) =>
    wishlist.some((item) => wishlistMatchesBook(item, book)),
  )
}

export async function getMatches(userId: number, query: GetNearbyBooksQuery = {}) {
  const radius = query.radius === undefined ? 5 : Number(query.radius)
  if (!Number.isInteger(radius) || radius < 1 || radius > 50) {
    throw new ApiError(400, 'Radius must be a whole number between 1 and 50 km')
  }

  const [myWishlist, myAvailableBooks, nearby, blocks] = await Promise.all([
    prisma.wishlistItem.findMany({
      where: { userId },
      select: { title: true, author: true, genre: true },
    }),
    prisma.book.findMany({
      where: { userId, status: BookStatus.AVAILABLE },
      select: { id: true, title: true, author: true, genre: true, condition: true, imageUrl: true, status: true, userId: true },
    }),
    getNearbyBooks(userId, { ...query, radius: String(radius), limit: '50' }),
    prisma.block.findMany({
      where: {
        OR: [{ blockerId: userId }, { blockedId: userId }],
      },
      select: { blockerId: true, blockedId: true },
    }),
  ])

  if (myWishlist.length === 0) return { matches: [] }

  const blockedIds = new Set(blocks.map((block) =>
    block.blockerId === userId ? block.blockedId : block.blockerId,
  ))

  const nearbyByUser = new Map<number, {
    id: number
    firstName: string
    lastName: string
    distanceKm: number
    books: Array<BookMatchInput & { distanceKm?: number }>
  }>()

  for (const book of nearby.books) {
    if (blockedIds.has(book.user.id)) continue
    const existing = nearbyByUser.get(book.user.id)
    if (existing) {
      existing.books.push(book)
      existing.distanceKm = Math.min(existing.distanceKm, book.distanceKm)
    } else {
      nearbyByUser.set(book.user.id, {
        id: book.user.id,
        firstName: book.user.firstName,
        lastName: book.user.lastName,
        distanceKm: book.distanceKm,
        books: [book],
      })
    }
  }

  const matches = await Promise.all([...nearbyByUser.entries()].map(async ([otherId, other]) => {
    const theirWishlist = await prisma.wishlistItem.findMany({
      where: { userId: otherId },
      select: { title: true, author: true, genre: true },
    })

    const matchedTheirBooks = findMatchingBooks(myWishlist, other.books)
    const matchedMyBooks = findMatchingBooks(theirWishlist, myAvailableBooks)

    if (matchedTheirBooks.length === 0) return null

    return {
      user: {
        id: other.id,
        firstName: other.firstName,
        lastName: other.lastName,
      },
      distanceKm: other.distanceKm,
      type: matchedMyBooks.length > 0 ? 'DIRECT' as const : 'ONE_WAY' as const,
      books: matchedTheirBooks,
      offeredBooks: matchedMyBooks,
    }
  }))

  const filteredMatches = matches
      .filter((match): match is NonNullable<typeof match> => match !== null)
      .sort((left, right) => left.distanceKm - right.distanceKm)

  if (filteredMatches.length > 0) {
    await sendPushToUser(
      userId,
      'New match',
      'There are people nearby with books you might want.',
      { type: 'new_match' },
    )
  }

  return { matches: filteredMatches }
}
