# Security Specification & Payload-First TDD (`أرباح مشروعي`)

## 1. Data Invariants
1. **Strict Ownership**: Every document under `/users/{userId}`, `/users/{userId}/private/{profileDocId}`, and `/users/{userId}/earnings/{earningId}` can only be read, created, updated, or deleted by the authenticated, email-verified user whose `request.auth.uid == userId` and `data.ownerId == request.auth.uid`.
2. **Parent Existence (Master Gate)**: An earning entry under `/users/{userId}/earnings/{earningId}` cannot be created unless the parent `/users/{userId}` document exists and belongs to `request.auth.uid`.
3. **Financial Integrity**: `amount` MUST be an `int` or `float` (`number`) strictly greater than `0` and bounded (`<= 1000000000000` IQD) to prevent negative/zero injection or overflow.
4. **Calendar Date Integrity**: `date` MUST be a 10-character string matching `^[0-9]{4}-[0-9]{2}-[0-9]{2}$`.
5. **PII Isolation**: User email is isolated inside `/users/{userId}/private/profile` and strictly restricted to `userId == request.auth.uid`. No `list` access is granted on `/users` or `/users/{userId}/private`.
6. **Immutable Fields & Server Timestamps**: `ownerId` and `createdAt` are immutable after creation; `createdAt == request.time` on create, `updatedAt == request.time` on create and update.
7. **Strict Schema Enforcement**: `keys().hasAll(...) && keys().hasOnly(...)` on create, and `affectedKeys().hasOnly(...)` on update, rejecting any shadow/ghost fields.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Create**: `auth: null` attempts `create` on `/users/u1/earnings/e1`. Expected: `PERMISSION_DENIED`.
2. **Unverified Email Create**: `auth: { uid: 'u1', token: { email_verified: false } }` attempts `create` on `/users/u1/earnings/e1`. Expected: `PERMISSION_DENIED`.
3. **Cross-Tenant Read**: `auth: { uid: 'u2', token: { email_verified: true } }` attempts `get` or `list` on `/users/u1/earnings`. Expected: `PERMISSION_DENIED`.
4. **Identity Spoofing on Create**: `u1` sends `{ ownerId: 'u2', amount: 50000, date: '2026-12-05', createdAt: serverTimestamp(), updatedAt: serverTimestamp() }` to `/users/u1/earnings/e1`. Expected: `PERMISSION_DENIED`.
5. **Shadow / Ghost Field Injection**: `u1` sends `{ ownerId: 'u1', amount: 50000, date: '2026-12-05', isAdmin: true, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }`. Expected: `PERMISSION_DENIED`.
6. **Negative or Zero Amount**: `u1` sends `{ ownerId: 'u1', amount: -5000, date: '2026-12-05', createdAt: serverTimestamp(), updatedAt: serverTimestamp() }`. Expected: `PERMISSION_DENIED`.
7. **Invalid Amount Type (String Poisoning)**: `u1` sends `{ ownerId: 'u1', amount: "50000", date: '2026-12-05', createdAt: serverTimestamp(), updatedAt: serverTimestamp() }`. Expected: `PERMISSION_DENIED`.
8. **Invalid Date Format**: `u1` sends `{ ownerId: 'u1', amount: 50000, date: '12/05/2026', createdAt: serverTimestamp(), updatedAt: serverTimestamp() }`. Expected: `PERMISSION_DENIED`.
9. **Path Variable ID Poisoning**: `u1` creates doc at `/users/u1/earnings/invalid$id!with*badchars`. Expected: `PERMISSION_DENIED`.
10. **Immortal Field Mutation (`ownerId` / `createdAt`)**: `u1` updates `/users/u1/earnings/e1` changing `ownerId` or `createdAt`. Expected: `PERMISSION_DENIED`.
11. **Client-Forged Timestamp**: `u1` creates `/users/u1/earnings/e1` with `createdAt: Timestamp.fromMillis(1000)` instead of `request.time`. Expected: `PERMISSION_DENIED`.
12. **Email Spoofing / PII Leak**: `u2` attempts `get` on `/users/u1/private/profile` or `list` on `/users`. Expected: `PERMISSION_DENIED`.
