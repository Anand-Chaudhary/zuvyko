# Zuvygo Swap Feature: Milestones for the Coding Agent

This doc is a build plan for the core Zuvygo feature: swapping books with users near you (default 5 km), with chat unlocking only after a swap request is accepted. Work through the milestones in order. Each one lists the goal, schema changes, endpoints, app-side work and acceptance criteria.

## Context the agent must know

- **Stack:** Prisma + MySQL backend, Expo (expo-router, NativeWind) mobile app.
- **Already built:** auth (login, logout, refresh token, verify-otp) and book CRUD. Do not change auth behaviour.
- **Current models:** `User` (with optional `latitude`, `longitude`, `address`), `Otp`, `Book` (with `status` as a string defaulting to `"AVAILABLE"`, plus a free-text `exchangePreferences`).
- **Core idea:** users keep a *Have* list (their books) and a *Want* list (wishlist). A swap starts as a structured request, and chat opens only when the owner accepts. A swipe feed is an optional later layer, not the core.

## Working rules

1. Read the existing code first and follow its conventions (folder layout, error format, validation library, auth middleware). Do not introduce a new pattern when one exists.
2. One milestone per branch. Keep commits small and the app runnable after each one.
3. Every schema change goes through a Prisma migration. Never edit the database by hand, and never run destructive migrations without asking.
4. Write tests for each endpoint and for every state transition (see the acceptance criteria).
5. Authorization on every endpoint: a user may only read or change their own data and the swaps they take part in.
6. Never return another user’s coordinates, address, phone or email from any endpoint until the rules in Milestone 7 allow it.
7. If a requirement here conflicts with the codebase or is ambiguous, stop and ask rather than guessing.

## Milestone 0: Groundwork

**Goal:** make the codebase ready for the work below.

- Confirm the repo layout, test runner, lint setup and how routes, controllers and validation are organised. Summarise this in a short `NOTES.md` for later milestones.
- Replace the string literals for book status with a single source of truth. Either a Prisma enum `BookStatus { AVAILABLE RESERVED SWAPPED }` (migration must keep existing `AVAILABLE` rows valid) or a shared constants file. Prefer the enum if the migration is safe.
- Confirm the MySQL version and that the spatial function in Milestone 1 is available.

**Done when:** tests pass, the migration (if any) applies cleanly on a copy of the data, and `NOTES.md` exists.

## Milestone 1: Location and nearby discovery

**Goal:** show each user the available books from other users within a chosen radius.

**Backend**

- `PATCH /me/location` accepts `latitude`, `longitude` and an optional `address` and saves them on the user. Validate ranges (latitude -90 to 90, longitude -180 to 180).
- `GET /books/nearby` with query params `radius` (km, default 5, allowed 1 to 50), `q` (title/author search), `genre`, `cursor` and `limit`.
  - Uses the requesting user’s saved location. If none is saved, return a clear error the app can act on.
  - Excludes the user’s own books, books that are not `AVAILABLE`, and books owned by users with no location.
  - Returns book fields plus `distanceKm`, **rounded** (for example to the nearest 0.5 km). Never return the owner’s coordinates or address.
- Implement the distance query with `prisma.$queryRaw`, since Prisma has no native spatial support. Use a bounding-box prefilter on `users.latitude` and `users.longitude`, then an exact distance check. Suggested approach (verify it on the project’s MySQL version; note the longitude-first argument order):

```sql
SELECT b.id, b.title, b.author,
       ST_Distance_Sphere(POINT(u.longitude, u.latitude), POINT(:lng, :lat)) / 1000 AS distance_km
FROM books b
JOIN users u ON u.id = b.user_id
WHERE b.status = 'AVAILABLE'
  AND b.user_id <> :me
  AND u.latitude  BETWEEN :minLat AND :maxLat
  AND u.longitude BETWEEN :minLng AND :maxLng
HAVING distance_km <= :radius
ORDER BY distance_km
LIMIT :limit;
```

Bounding box: 1 degree of latitude is about 111 km; longitude delta is `radius / (111 * cos(latitude))`.

- Add a composite index on `users(latitude, longitude)` and an index on `books(status)`.
- Privacy note: exact distances from several vantage points can reveal someone’s location, so keep the rounding.

**App**

- Ask for location at the right moment (the register flow already does), and add a way to update it later.
- Home screen: replace the placeholder lists with `GET /books/nearby`. Add a radius selector (5, 10, 25 km) and empty states (no location saved, nobody nearby, no results).

**Done when:** tests cover radius filtering, exclusions, pagination and the missing-location error; a manual check with two test users confirms the 5 km boundary.

## Milestone 2: Wishlist

**Goal:** let users say what they want, so matching can work.

**Schema**

```prisma
model WishlistItem {
  id        Int      @id @default(autoincrement())
  userId    Int      @map("user_id")
  title     String?
  author    String?
  genre     String?
  note      String?
  createdAt DateTime @default(now()) @map("created_at")

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@map("wishlist_items")
}
```

At least one of `title`, `author` or `genre` must be present (validate in the API). Add `isbn` later if books gain ISBNs.

**Endpoints:** `GET /wishlist`, `POST /wishlist`, `PATCH /wishlist/:id`, `DELETE /wishlist/:id`, all scoped to the signed-in user, with a sensible cap per user (for example 50).

**App:** a Wishlist screen reachable from the home screen, with add, edit and delete. Also a “Want this” shortcut on a book’s detail screen that pre-fills the wishlist form.

**Done when:** CRUD tests pass, including that a user cannot read or edit another user’s items.

## Milestone 3: Swap requests and the state machine

**Goal:** let a user request a book, and let the owner accept or decline, without a book ever being promised twice.

**Schema**

```prisma
enum SwapStatus {
  PENDING
  ACCEPTED
  DECLINED
  CANCELLED
  EXPIRED
  COMPLETED
}

model SwapRequest {
  id              Int        @id @default(autoincrement())
  requesterId     Int        @map("requester_id")
  ownerId         Int        @map("owner_id")
  requestedBookId Int        @map("requested_book_id")
  offeredBookId   Int?       @map("offered_book_id")
  message         String?    @db.Text
  status          SwapStatus @default(PENDING)
  expiresAt       DateTime   @map("expires_at")
  requesterDoneAt DateTime?  @map("requester_done_at")
  ownerDoneAt     DateTime?  @map("owner_done_at")
  createdAt       DateTime   @default(now()) @map("created_at")
  updatedAt       DateTime   @updatedAt @map("updated_at")

  @@index([requesterId])
  @@index([ownerId])
  @@index([requestedBookId])
  @@map("swap_requests")
}
```

Add the relations to `User` and `Book` as needed. `offeredBookId` is optional so a request can be “I’d like this, what would you take?”.

**Rules**

- A requester cannot request their own book, a book that is not `AVAILABLE`, or a book from a user within a block (Milestone 7). The offered book, if given, must belong to the requester and be `AVAILABLE`.
- Limit duplicate open requests (same requester and requested book).
- Transitions: `PENDING` to `ACCEPTED`, `DECLINED`, `CANCELLED` (by requester) or `EXPIRED`; `ACCEPTED` to `COMPLETED` or `CANCELLED`. Anything else is rejected.
- On **accept**, in one database transaction: re-check both books are still `AVAILABLE`, set both to `RESERVED`, and set the request to `ACCEPTED`. Use conditional updates (`updateMany` with a `where` on the current status and check the affected count) so two simultaneous accepts cannot both win. If the check fails, return a conflict error and change nothing.
- Lock overlapping pending requests and books in a stable order during acceptance to avoid deadlocks between competing requests.
- On **decline, cancel or expire**, release any reserved books back to `AVAILABLE`.
- Other pending requests for a book that has just been reserved should be marked `DECLINED` or `EXPIRED` automatically.
- Expiry: a scheduled job marks `PENDING` requests past `expiresAt` as `EXPIRED` (suggested default: 7 days).
- Both participants must confirm completion through `POST /swaps/:id/complete`; only the second confirmation changes the request to `COMPLETED` and its reserved books to `SWAPPED`. This completion flow is included here by project decision, rather than deferred to Milestone 7.

**Endpoints:** `POST /swaps`, `GET /swaps?box=incoming|outgoing&status=`, `GET /swaps/:id`, `POST /swaps/:id/accept`, `POST /swaps/:id/decline`, `POST /swaps/:id/cancel`, `POST /swaps/:id/complete`.

**App:** a “Request swap” action on a book’s detail screen (choose one of your own books to offer, optional message); a Swaps screen with Incoming and Outgoing tabs and accept/decline/cancel/completion-confirmation actions.

**Done when:** tests cover every allowed and disallowed transition, double-accept races, reservation and release, and expiry; the migration applies cleanly and a manual two-user flow succeeds.

## Milestone 4: Match suggestions

**Goal:** proactively show people who can swap with each other.

- `GET /matches` returns nearby users where **the other user has an available book matching one of my wishlist items** and (for a direct swap) **I have an available book matching one of theirs**. Each result includes: the other user’s first name and rounded distance, the book(s) that match, and a `type` of `DIRECT` or `ONE_WAY`.
- Matching is a simple case-insensitive comparison of wishlist `title`, `author` and `genre` against book fields at first. Keep the matching logic in one module so it can be improved later (ISBN, fuzzy matching).
- Reuse the nearby query from Milestone 1 for the radius filter.
- A “Matches for you” section on the home screen. Tapping a match opens a prefilled swap request.

**Done when:** tests cover direct matches, one-way matches, radius limits and exclusion of unavailable books and blocked users.

## Milestone 5: Chat after acceptance

**Goal:** let two users talk once a swap is accepted, and not before.

**Schema:** `Conversation` (one per `SwapRequest`, unique on `swapRequestId`) and `Message` (`conversationId`, `senderId`, `body`, `createdAt`, `readAt?`), with indexes on `conversationId` and `createdAt`.

**Backend**

- Create the conversation automatically when a request becomes `ACCEPTED`.
- REST: `GET /conversations`, `GET /conversations/:id/messages` (cursor pagination), `POST /conversations/:id/messages`, `POST /conversations/:id/read`.
- Real time: add WebSocket support (Socket.IO is a reasonable choice) authenticated with the same access token. Only the two participants may join a conversation’s room.
- Sending is blocked if the swap is `DECLINED`, `CANCELLED` or `EXPIRED`, or if either user has blocked the other. Reading history after completion is allowed.
- Basic abuse limits: maximum message length and a per-user rate limit.

**App:** a Chats tab with a conversation list, a chat screen with live updates, unread badges, and a header that shows the swap (both books and status).

**Done when:** tests confirm a non-participant cannot read or send, and chat is unavailable before acceptance.

## Milestone 6: Push notifications

**Goal:** tell users when something needs them.

- Table for device push tokens (`userId`, `token`, `platform`, `createdAt`), with an endpoint to register and remove a token (call remove on logout).
- Send pushes through Expo’s push service for: new swap request, request accepted or declined, new message (when the app is not in the foreground), and new match.
- Respect a per-user on/off setting. Do not include sensitive details in the notification text.

**Done when:** a test device receives each notification type, and logging out stops pushes to that device.

## Milestone 7: Completion, privacy and safety

**Goal:** finish a swap safely and protect users.

- **Address reveal:** the detailed address (and phone, if you decide to share it) becomes visible to the other participant only while the swap is `ACCEPTED`, and only the detailed street line the user chose to share, never raw coordinates.
- Completion confirmation and accepted-swap cancellation are implemented in Milestone 3; do not reimplement them here.
- **Blocking:** a `Block` table (`blockerId`, `blockedId`). Blocked users cannot see each other’s books in nearby results or matches, send requests, or message.
- **Reporting:** a `Report` table (`reporterId`, `targetUserId`, optional `bookId` or `messageId`, `reason`, `details`, `createdAt`, `status`) and endpoints to create reports. Admin review can come later.
- **Safety hints in the app:** suggest meeting in public places and show a short reminder in the chat when a swap is accepted.

**Done when:** tests prove addresses are hidden outside an accepted swap, block rules apply everywhere, and completion updates book states correctly.

## Milestone 8: Hardening and release

- Rate limits on search, swap creation and messaging; input validation everywhere.
- Check query plans for the nearby and match queries against realistic data volume, and adjust indexes.
- Structured logging and error reporting for the swap and chat flows.
- A short API reference (endpoints, request and response shapes, error codes) in the repo.
- Manual end-to-end test script: two users, nearby books, wishlist, request, accept, chat, complete.

## Optional later milestones

- **Swipe discovery:** a card stack of nearby books matching the wishlist, where a right swipe sends a swap request or saves the book. Only worth building if there are enough users near each other to keep the stack full.
- **Credits:** earn a credit when you give a book and spend one when you take a book, so swaps do not need exact pairs. This needs its own design for abuse prevention before building.
- **ISBN scanning** to fill in book details and improve matching.
- **Ratings** after a completed swap.

## Open decisions to settle before or during the work

- Default and maximum search radius, and whether to allow changing it per search.
- Request expiry time (suggested 7 days).
- Whether phone numbers are ever shared, or all contact stays inside chat.
- Whether to add counter-offers (the owner proposes a different book) or keep accept/decline only for the first release.
- Whether to build credits and swipe discovery at all, based on how dense the user base turns out to be.
