# Zuvyko API Reference

Base URL: `/api/v1`

All protected endpoints require `Authorization: Bearer <access-token>` or the `token` cookie.

## Response shape

Success:

```json
{
  "success": true,
  "message": "Description",
  "status": 200,
  "data": {}
}
```

Error:

```json
{
  "success": false,
  "message": "Description",
  "status": 400,
  "code": "API_ERROR",
  "data": null
}
```

Common codes: `API_ERROR`, `RATE_LIMITED`, `UNAUTHORIZED`, `NOT_FOUND`, `CONFLICT`, `INTERNAL_ERROR`. HTTP status is also provided.

## Authentication and location

- `POST /auth/register` - create a user.
- `POST /auth/login` - return an access token.
- `POST /auth/refresh-token` - refresh the access token.
- `POST /auth/logout` - remove push tokens and end the session.
- `PATCH /me/location` - body `{ "latitude": number, "longitude": number, "address?": string }`.
- `DELETE /account-deletion` - permanently delete the authenticated user's active account and data. A full snapshot of the account and related records is retained in the restricted `archived_users` table.
- `GET /account-deletion` - public account deletion webpage. Submit this URL (`https://<your-api-host>/api/v1/account-deletion`) as the account deletion URL in the app stores. Users can submit a request by confirming their email and password; attempts are rate limited.

The web form requires the account email, password, and explicit confirmation. Both deletion methods remove locally uploaded profile/book images from active storage. Mobile clients should call the authenticated `DELETE /account-deletion` endpoint.

## Books

- `GET /books/nearby?radius=5&q=&genre=&cursor=&limit=20` - search nearby available books.
- `GET /books/:id` - get a public book.
- `POST /books` - multipart create (`title`, `author`, optional fields, optional `image`).
- `PATCH /books/:id` - update the signed-in user's book.
- `DELETE /books/:id` - delete the signed-in user's book.

Nearby and match searches are limited to 60 requests per minute per user. Search radius is 1-50 km; limit is 1-50.

## Wishlist

- `GET /wishlist`
- `POST /wishlist` - body `{ "title?": string, "author?": string, "genre?": string, "note?": string }`; at least one of title, author, or genre is required.
- `PATCH /wishlist/:id`
- `DELETE /wishlist/:id`

Maximum: 50 items per user.

## Swaps

- `POST /swaps` - body `{ "requestedBookId": number, "offeredBookId?": number, "message?": string }`.
- `GET /swaps?box=incoming|outgoing&status=PENDING|ACCEPTED|DECLINED|CANCELLED|EXPIRED|COMPLETED`
- `GET /swaps/:id`
- `POST /swaps/:id/accept`
- `POST /swaps/:id/decline`
- `POST /swaps/:id/cancel`
- `POST /swaps/:id/complete`

Swap creation is limited to 10 requests per minute per user. Both participants must complete an accepted swap.

## Matches

- `GET /matches?radius=5` - return `DIRECT` or `ONE_WAY` match suggestions.

## Conversations

- `GET /conversations`
- `GET /conversations/:id/messages?cursor=&limit=30`
- `POST /conversations/:id/messages` - body `{ "body": string }`; maximum 2,000 characters.
- `POST /conversations/:id/read`

Messaging is limited to 20 sends per minute per user. Terminal swaps and blocked users cannot send messages.

WebSocket: connect to the HTTP server and send `{"type":"auth","token":"<access-token>"}`, then `{"type":"join","conversationId":<id>}`. Broadcast payload: `{"type":"message.new","conversationId":<id},"message":{...}}`.

## Notifications

- `GET /notifications` - return the latest 50 notifications and the total unread count.
- `PATCH /notifications/:id/read` - mark one of the signed-in user's notifications as read.
- `POST /notifications/read-all` - mark all of the signed-in user's notifications as read.

Swap requests, swap decisions, and new chat messages create in-app notifications. Notification records are private to the recipient.

## Push, blocks, and reports

- `PUT /push-tokens` and `DELETE /push-tokens/:token` - register/remove device push tokens.
- `POST /blocks/:blockedId`, `DELETE /blocks/:blockedId`, `GET /blocks`
- `POST /reports` - body `{ "targetUserId": number, "bookId?": number, "messageId?": number, "reason": string, "details?": string }`
