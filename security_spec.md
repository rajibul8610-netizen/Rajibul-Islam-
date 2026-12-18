# Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. A `/users/{userId}` document may only be read, created, or updated by the verified authenticated user whose `request.auth.uid == userId` (or the bootstrapped admin with verified email).
2. A `/users/{userId}/topups/{trxId}` document cannot exist without a valid parent `/users/{userId}` document belonging to `request.auth.uid`, and `trxId` must be immutable once created.
3. All `createdAt` and `updatedAt` timestamps must match server `request.time`.
4. `uid`, `email`, and `createdAt` are immutable after creation; non-admin users cannot list `/users` or read another user's PII or balance.
5. `chatUsed`, `agentUsed`, and `credits` must remain non-negative integers within strict bounds.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read or write to `/users/u1`.
2. Signed-in user `u2` attempting to read `/users/u1` (PII leak test).
3. Signed-in user `u1` with `email_verified: false` attempting to create `/users/u1`.
4. Creating `/users/u1` with `uid: "u2"` (Identity spoofing).
5. Creating `/users/u1` with shadow field `isAdmin: true` or `role: "admin"`.
6. Creating `/users/u1` with client-forged `createdAt` not equal to `request.time`.
7. Updating `/users/u1` with invalid `dateKey` (`"not-a-date"`).
8. Updating `/users/u1` with negative `credits: -50` or string `credits: "999"`.
9. Attempting `list` on `/users` as a regular user (`u1`) to scrape all users' emails.
10. Creating `/users/u1/topups/TRX123` with a `10KB` junk `trxId` or mismatched `uid`.
11. Attempting to update or delete an existing `/users/u1/topups/TRX123` record.
12. Creating `/users/u1/topups/TRX123` with `creditsAdded: 9999999` exceeding package bounds.
