# CONNECTO Security Specification

## 1. Data Invariants
- Public profiles (`profiles/{userId}`) contain zero PII (no email, phone, or credentials). Email and user preferences are strictly isolated in `privateUsers/{userId}`.
- Every create/update validates document ID format, required/allowed keys, string sizes, bounded array lengths, and immutable identity fields (`uid`, `authorId`, `ownerId`, `createdAt`).
- Only verified admins (`keldiyorovxurshid31@gmail.com` with `email_verified == true` or doc in `admins/{uid}`) may suspend users, manage reports, or delete arbitrary content.
- Community role mutations (appointing admins/moderators, removing content) strictly verify parent community ownership or membership role.
- Conversations and messages are strictly restricted to the 2 participant UIDs stored in `participantIds`.
- Notifications can only be read, marked read, or deleted by their `recipientId` (or admin).
- Likes, follows, blocks, and saved posts enforce sender UID integrity and deterministic IDs where applicable.

## 2. Adversarial Payloads ("Dirty Dozen")
1. Spoofed authorId on post create (`authorId: "other_uid"`). -> Denied.
2. Unverified admin email spoof (`email: "keldiyorovxurshid31@gmail.com", email_verified: false`). -> Denied.
3. Shadow field injection on profile update (`isSuspended: false` or `role: "admin"`). -> Denied.
4. Non-owner reading `privateUsers/{victimUid}`. -> Denied.
5. Non-participant reading or writing `conversations/{convId}/messages/{msgId}`. -> Denied.
6. Oversized bio/post string (>3000 chars) or junk document ID (>128 chars / invalid chars). -> Denied.
7. Mutating `createdAt` or `authorId` on existing post. -> Denied.
8. Non-owner deleting another user's project or post. -> Denied.
9. Reading another user's `notifications` via list query without matching `recipientId`. -> Denied.
10. Member escalating own community role from `member` to `owner` or `admin`. -> Denied.
11. Reading `reports` as a regular non-admin user. -> Denied.
12. Creating a like/comment with mismatched `userId` or invalid `parentId`. -> Denied.
