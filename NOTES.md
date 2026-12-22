# Zuvygo Development Notes

## Repository layout

- `backend/` is an Express 5 + TypeScript API using Prisma 6 with MySQL 8.4.
- `frontend/` is a Vite + React web app.
- `mobile-app/` is an Expo Router app using React Native and NativeWind.
- `compose.yml` runs MySQL 8.4 locally as the `mysql` service.

## Backend conventions

- API routes live in `backend/src/routes`, controllers in `backend/src/controllers`, and database logic in `backend/src/services`.
- Mount backend routers under `/api/v1`.
- Protected routes use `authMiddleware` from `backend/src/middleware/auth.middleware.ts`.
- File uploads use the Multer middleware under `backend/src/middleware/upload.middleware.ts`.
- Responses use `res.success(...)` and `buildResponse`/`sendResponse` helpers. Errors use `ApiError` and are converted to JSON by the final error middleware.
- Prisma access is centralized through `backend/src/lib/prisma.ts`.
- Validate input in service functions with `ApiError` for consistent HTTP errors.

## Book status

`BookStatus` is the Prisma enum with `AVAILABLE`, `RESERVED`, and `SWAPPED`. Use `BookStatus` rather than raw status strings in backend code.

## Database and migrations

- MySQL 8.4 is the compose database target. `ST_Distance_Sphere` is available on MySQL 8.4.
- Prisma schema changes must use migrations; do not edit the database manually.
- Migration commands run from `backend/`: `npm run prisma:migrate -- --name <name>` and `npm run prisma:generate`.
- Migration changes should be verified against a copy of data before deployment.

## Nearby discovery

- `PATCH /api/v1/me/location` saves a user's latitude, longitude, and optional address.
- `GET /api/v1/books/nearby` requires authentication and the user's saved location. It accepts `radius`, `q`, `genre`, `cursor`, and `limit`.
- Nearby results use a latitude/longitude bounding-box prefilter and MySQL `ST_Distance_Sphere`, with distances rounded to 0.5 km.
- Public book-owner selects expose only user ID, first name, and last name. Coordinates, address, phone, and email are not returned for other users.

## Wishlist

- `GET /api/v1/wishlist`, `POST /api/v1/wishlist`, `PATCH /api/v1/wishlist/:id`, and `DELETE /api/v1/wishlist/:id` manage the signed-in user's wishlist.
- Each item requires at least one of `title`, `author`, or `genre`. Users may keep at most 50 wishlist items.
- Wishlist items are owned exclusively by their `userId`; update and delete operations verify ownership before changing records.

## Swap requests

- `POST /api/v1/swaps` creates an authenticated request for an available book, with an optional available book to offer and optional message.
- `GET /api/v1/swaps?box=incoming|outgoing&status=` lists the current user's requests; `GET /api/v1/swaps/:id` is limited to participants.
- Accept, decline, cancel, and completion actions are under `/api/v1/swaps/:id`. Accept reserves available books transactionally and auto-declines pending requests that share a reserved book.
- Both participants must confirm completion before reserved books become `SWAPPED`. Cancelling an accepted swap releases its reservations.
- Pending requests expire after seven days; the backend runs an expiry sweep at startup and once per minute.
- Swap responses include participant names and book details only; they do not include participant contact details or locations.

## Match suggestions

- `GET /api/v1/matches?radius=` requires authentication and reuses nearby book discovery.
- Matching compares wishlist title, author, and genre fields against available book title, author, and genre using case-insensitive exact or contained-value comparisons.
- A match is `DIRECT` only when both users have available reciprocal matches; otherwise it is `ONE_WAY`. Blocked users are excluded in both directions.

## Chat

- Accepting a swap creates its unique conversation in the same transaction as the `ACCEPTED` state.
- `GET /api/v1/conversations`, `GET /api/v1/conversations/:id/messages`, `POST /api/v1/conversations/:id/messages`, and `POST /api/v1/conversations/:id/read` are authenticated and participant-scoped.
- Message history uses an ID cursor and is available to participants after completion. Sending is limited to 2,000 characters and 20 messages per user per minute, and is denied for terminal non-completed swaps or when either participant has blocked the other.
- The existing `ws` server authenticates via the first `{"type":"auth","token":"..."}` event. Clients then send `{"type":"join","conversationId":1}`; only swap participants in accepted/completed swaps are added to rooms. New REST-sent messages are broadcast as `message.new`.
- The mobile app has a Chats tab, unread counts, paginated history, a swap header, and live message updates.

## Test and lint setup

- Backend tests use Node's built-in test runner through `tsx`: `npm test`.
- Backend build check: `npm run build`.
- Frontend build: `npm run build`; lint: `npm run lint`.
- Mobile lint: `npm run lint` (Expo/ESLint).

## Milestone 8 hardening

- Search requests are limited to 60 per minute per authenticated user; swap creation to 10 per minute; chat sends to 20 per minute.
- API error responses include `status` and a machine-readable `code`. Rate-limit responses set `X-RateLimit-*` and `Retry-After`.
- Swap and chat service events use JSON structured logs for success and error paths.
- Nearby and match reads use the `users(latitude, longitude)`, `books(status, user_id, genre)`, and `wishlist_items(user_id, title, author, genre)` indexes.
- Endpoint shapes and manual end-to-end coverage are documented in `backend/API.md` and `backend/E2E_TEST.md`.
