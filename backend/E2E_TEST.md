# Manual two-user end-to-end test

Use two registered users (`A` and `B`) and replace `<TOKEN_A>`, `<TOKEN_B>`, and IDs as you go.

1. Start MySQL and run `npm run prisma:generate && npm run prisma:migrate -- --name milestone_8_hardening` from `backend/`.
2. Start the backend with `npm run dev`.
3. Register and log in both users.
4. Update each user's location:

   ```bash
   curl -H "Authorization: Bearer <TOKEN_A>" -H "Content-Type: application/json" \
     -d '{"latitude":27.7172,"longitude":85.324,"address":"Public meeting area"}' \
     http://localhost:5000/api/v1/me/location
   ```

5. Create one available book for A and one available book for B.
6. Add one wishlist item to B matching A's book.
7. Call `GET /api/v1/books/nearby?radius=5` as B and confirm A's book appears.
8. Call `GET /api/v1/matches?radius=5` as B and confirm the match data.
9. B creates a swap request for A's book:

   ```bash
   curl -H "Authorization: Bearer <TOKEN_B>" -H "Content-Type: application/json" \
     -d '{"requestedBookId":<A_BOOK_ID>,"offeredBookId":<B_BOOK_ID>,"message":"Would you like to swap?"}' \
     http://localhost:5000/api/v1/swaps
   ```

10. Confirm that B cannot read/send chat before acceptance:
    `GET /api/v1/conversations` must not include the swap.
11. A accepts: `POST /api/v1/swaps/<SWAP_ID>/accept`.
12. Confirm both books become `RESERVED` and a conversation is created.
13. Both users open `GET /api/v1/conversations`, then exchange messages with `POST /api/v1/conversations/<CONVERSATION_ID>/messages`.
14. A and B complete:
    `POST /api/v1/swaps/<SWAP_ID>/complete` from A, then B.
15. Confirm the swap becomes `COMPLETED` and both books become `SWAPPED`.
16. Confirm chat history remains readable after completion.
