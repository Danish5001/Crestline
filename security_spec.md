# Security Specification — Crestline Firestore Rules

## 1. Data Invariants
1. **No PII in Firestore**: `/users/{userId}` stores only `uid`, `displayName`, `activeSkin`, and `updatedAt`. Emails, phones, and addresses are never stored.
2. **Ownership Integrity**: Every write to `/users/{userId}`, `/users/{userId}/skins/{skinId}`, and `/users/{userId}/records/{levelId}` requires `request.auth.uid == userId` and `email_verified == true`.
3. **Immutable Ownership & Timestamps**: `ownerId`, `uid`, and `createdAt` cannot be modified on update. Timestamps must equal `request.time`.
4. **Public Level Queries Enforced by Rules**: `allow list` on `/levels` explicitly restricts to `resource.data.isPublic == true || (isSignedIn() && resource.data.ownerId == request.auth.uid)`.
5. **Atomic Likes Sync**: Creating or deleting `/levels/{levelId}/likes/{userId}` must atomically increment or decrement `likesCount` on the parent `/levels/{levelId}` doc inside the same batch (`getAfter`).
6. **Strict Schema & Size Bounds**: Every string, color hex, enum, integer range, and array length is strictly checked via standalone `isValid*` helper functions on both `create` and `update`. No shadow/ghost keys are allowed.

## 2. Dirty Dozen Payloads (All Must Return PERMISSION_DENIED)
1. Unauthenticated write to `/levels/lvl1` with valid schema.
2. Authenticated write to `/levels/lvl1` with spoofed `ownerId` != `request.auth.uid`.
3. Authenticated write to `/levels/lvl1` with `isVerified: true` ghost field.
4. Authenticated write to `/levels/lvl1` with `title` length > 48 chars.
5. Authenticated write to `/levels/lvl1` with forged `createdAt` timestamp != `request.time`.
6. Authenticated write to `/levels/lvl1` with `rows.size() == 50` (exceeds max 32).
7. Non-owner update to `/levels/lvl1` modifying `title` or `rows`.
8. Authenticated user reading `/users/{otherUserId}/skins/{skinId}`.
9. Authenticated user writing `/users/{userId}/skins/{skinId}` with invalid hex color `"red"`.
10. Authenticated user creating `/levels/lvl1/likes/{uid}` without atomically incrementing parent `likesCount`.
11. Authenticated user listing private levels (`isPublic: false`) owned by another user.
12. Document ID injection with 200-char ID or invalid characters `../bad$id`.
