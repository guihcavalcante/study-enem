# ENEM Master AI — Firestore Security Specification

## 1. Data Invariants
1. **Strict Ownership & Verified Identity**: Only an authenticated user with `email_verified == true` and `request.auth.uid == userId` may read or write under `/users/{userId}`, `/users/{userId}/attempts/{attemptId}`, `/users/{userId}/savedErrors/{errorId}`, `/users/{userId}/masteredTopics/{topicId}`, `/users/{userId}/weeklyFocus/{topicId}`, `/users/{userId}/reviewRadar/{topicId}`, or `/users/{userId}/preferences/{prefId}`.
2. **Master Gate**: Every write to user subcollections (`attempts`, `savedErrors`, `masteredTopics`, `weeklyFocus`, `reviewRadar`, `preferences`) requires the parent `/users/{userId}` document to exist.
3. **Immutable Audit Fields**: `uid`, `topicId` (where present), and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
4. **Volumetric & Schema Guardrails**: All document IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), all strings enforce explicit `.size()` bounds matching `firebase-blueprint.json`, enums (`sisuProfile`, `area`, `discipline`, `nivelTri`) and numeric ranges (`cycleStage` 1–3, `intervalDays` 1–30, `lastAccuracy` -1..100) are strictly bounded, and shadow fields are blocked via `hasOnly()`.
5. **No Blanket Collection Reads**: `allow list` on `/users`, `/users/{userId}/preferences`, `/shared_lessons`, and `/shared_diagnoses` is strictly denied (`allow list: if false`); `allow list` on user subcollections explicitly enforces `resource.data.uid == request.auth.uid`.
6. **Shared Sustainable Knowledge Cache (`shared_lessons` & `shared_diagnoses`)**: Non-PII educational documents may be retrieved individually by exact validated ID (`allow get`), created once by verified authenticated users (`email_verified == true`, `createdByUid == request.auth.uid`) with strict volumetric/schema validation, and are immutable (`allow update: if false; allow delete: if false`) to prevent vandalism or overwrites.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated read** on `/users/u1/attempts/a1`.
2. **Unverified email write** (`email_verified: false`) creating `/users/u1` or `/shared_lessons/eletroquimica`.
3. **Cross-user read** (`auth.uid = 'u2'`) reading `/users/u1/savedErrors/e1`.
4. **Cross-user list** (`auth.uid = 'u2'`) listing `/users/u1/attempts` or bulk-listing `/shared_lessons` / `/shared_diagnoses`.
5. **Identity spoofing** (`auth.uid = 'u1'`, payload `uid: 'u2'` or `createdByUid: 'u2'`) on `/users/u1/attempts/a1` or `/shared_diagnoses/2023-146-C`.
6. **Shadow/Ghost field injection** (`isAdmin: true`) on `/users/u1` or `/shared_lessons/eletroquimica`.
7. **Orphaned subcollection write** creating `/users/u1/attempts/a1` when `/users/u1` does not exist.
8. **ID poisoning** creating `/shared_diagnoses/invalid-key` (violating `^[0-9]{4}-[0-9]{1,3}-[A-E]$`) or `> 128` chars.
9. **Client-forged timestamp** (`createdAt: 12345` instead of `request.time`).
10. **Immutable document tampering** updating or deleting `/shared_lessons/eletroquimica` or `/shared_diagnoses/2023-146-C`.
11. **Value poisoning on allowlisted update key** setting `diagAnaliseErro` to a boolean or `> 4000` char string.
12. **Unbounded array / invalid enum injection** setting `discipline: 'unknown'` or `resolucao_passo_a_passo` with `> 10` items.
