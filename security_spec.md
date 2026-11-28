# ENEM Master AI — Firestore Security Specification

## 1. Data Invariants
1. **Strict Ownership & Verified Identity**: Only an authenticated user with `email_verified == true` and `request.auth.uid == userId` may read or write under `/users/{userId}`, `/users/{userId}/attempts/{attemptId}`, or `/users/{userId}/savedErrors/{errorId}`.
2. **Master Gate**: Every write to `attempts` or `savedErrors` requires the parent `/users/{userId}` document to exist.
3. **Immutable Audit Fields**: `uid` and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
4. **Volumetric & Schema Guardrails**: All document IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), all strings enforce explicit `.size()` bounds matching `firebase-blueprint.json`, arrays enforce `.size()` bounds and index-0 type guards, and shadow fields are blocked via `hasOnly()`.
5. **No Blanket Collection Reads**: `allow list` on `/users` is denied; `allow list` on subcollections explicitly enforces `resource.data.uid == request.auth.uid`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated read** on `/users/u1/attempts/a1`.
2. **Unverified email write** (`email_verified: false`) creating `/users/u1`.
3. **Cross-user read** (`auth.uid = 'u2'`) reading `/users/u1/savedErrors/e1`.
4. **Cross-user list** (`auth.uid = 'u2'`) listing `/users/u1/attempts`.
5. **Identity spoofing** (`auth.uid = 'u1'`, payload `uid: 'u2'`) on `/users/u1/attempts/a1`.
6. **Shadow/Ghost field injection** (`isAdmin: true`) on `/users/u1` create or update.
7. **Orphaned subcollection write** creating `/users/u1/attempts/a1` when `/users/u1` does not exist.
8. **ID poisoning** creating `/users/u1/attempts/invalid$id!with*badchars` or `> 128` chars.
9. **Client-forged timestamp** (`createdAt: 12345` instead of `request.time`).
10. **Immutable field tampering** changing `createdAt` or `uid` during `/users/u1/savedErrors/e1` update.
11. **Value poisoning on allowlisted update key** setting `diagAnaliseErro` to a boolean or `> 4000` char string.
12. **Unbounded array / invalid enum injection** setting `discipline: 'unknown'` or `diagResolucao` with `> 10` items.
