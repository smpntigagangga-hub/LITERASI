# LITERA QUEST — Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Identity & RBAC**: Every `/users/{uid}` document belongs strictly to `uid == request.auth.uid` on registration. Only the verified bootstrapped admin email (`indrawijayakusumaasli@gmail.com` with `email_verified == true`) can self-bootstrap with `role: 'ADMIN'`; every other new account MUST register with `role: 'SISWA'`. Only an existing `ADMIN` may promote roles or toggle `active`.
2. **PII Isolation**: `/users/{uid}` contains `email` and is readable strictly by the owner, an `ADMIN`, or a `GURU` querying documents where `resource.data.role == 'SISWA'`. Blanket `isSignedIn()` reads on `users` are strictly forbidden.
3. **Catalog Separation**: `/worlds`, `/competencies`, `/quests`, and `/gameSettings` are readable by verified signed-in users, but mutable exclusively by `ADMIN`. Answer keys and secrets are never stored in client-readable quest documents.
4. **Temporal & Schema Integrity**: Every document enforces required keys, strict allowed key allowlists (`hasOnly`), string length bounds, numeric ranges, enum domains, valid IDs (`^[a-zA-Z0-9_-]+$`), and server-assigned `request.time` timestamps.

## 2. "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Role Self-Escalation**: Non-admin creates `/users/{uid}` with `role: "ADMIN"`.
2. **Role Tampering**: Student updates own `/users/{uid}` changing `role` to `"GURU"`.
3. **Spoofed Unverified Email**: User claims `indrawijayakusumaasli@gmail.com` with `email_verified: false`.
4. **Cross-User Profile Read**: Student A calls `get` on `/users/studentB`.
5. **Blanket User List Scraping**: Student calls `list` on `/users` without owning/admin/teacher privilege.
6. **Shadow Field Injection**: Student updates `/users/{uid}` with extra field `isVerified: true`.
7. **ID Poisoning**: Creating `/classes/bad$id!...` or >128-char ID.
8. **Student Mutating Worlds**: Student tries `update` on `/worlds/world-1` to unlock a locked world.
9. **Student Mutating Settings**: Student tries `update` on `/gameSettings/global` to disable `antiCheatEnabled`.
10. **Forged Timestamp**: Creating `/aiInteractions/{id}` with client-side fake `createdAt` instead of `request.time`.
11. **XP Tampering / Type Poisoning**: Student updates `/studentProgress/{uid}` with `xp: "999999"` (string) or negative coins.
12. **Teacher Reading Admin Profile / Deleting Logs**: Teacher calls `delete` on `/securityLogs/{id}` or writes `/classes/{id}`.
