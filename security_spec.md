# FacultyLedger Security Specification

## 1. Data Invariants
1. **Verified Identity**: Every write requires `request.auth != null && request.auth.token.email_verified == true`.
2. **Main Admin Authority**: Main Admin is strictly verified via `request.auth.token.email == 'nikhil130798@gmail.com' && request.auth.token.email_verified == true` OR a trusted `users/{uid}` document with `role == 'admin'`.
3. **No Self-Escalation**: Users creating or updating their own `users/{uid}` profile cannot assign or modify `role` to `'admin'` or `'dept_head'` unless pre-authorized as Main Admin or matched to a department's `headEmail` / `facultyMembers.email` by admin.
4. **Department Scoping (RBAC)**: A `dept_head` may only read faculty, goals, workLogs, and monthlyReports belonging to their assigned `departmentId`.
5. **2-Day Edit Lock Window**: Faculty (`role == 'faculty'` or non-admin) can only create, update, or delete `workLogs` whose `entryTimestamp` is within the past 72 hours (covering Today, Yesterday, and 2 Days Ago across timezones) and not in the future (> 24h ahead).
6. **PII Isolation**: User emails in `users/{uid}` and `facultyMembers/{id}` are never exposed via blanket `isSignedIn()` reads. Reads are restricted to the owner, their department head, or Main Admin.
7. **Immutable Lineage**: `createdAt`, `ownerUid`, `facultyMemberId`, and `departmentId` on `workLogs` cannot be modified after creation by non-admins.
8. **Strict Key & Type Enforcement**: Every `create` verifies required & allowed keys (`hasAll` + `hasOnly`). Every `update` wraps with `isValid[Entity]()` and scopes changes via `affectedKeys().hasOnly(...)`.

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated read of `/users/u1` -> DENIED
2. Unverified email spoofing `nikhil130798@gmail.com` (`email_verified: false`) writing `/departments/cs` -> DENIED
3. Faculty self-escalating `/users/{uid}` with `role: "admin"` on create -> DENIED
4. Faculty updating own `/users/{uid}` to change `role: "dept_head"` -> DENIED
5. Faculty creating `/workLogs/old1` with `entryTimestamp` 5 days ago -> DENIED
6. Faculty updating `/workLogs/old1` whose `existing().entryTimestamp` is 5 days ago -> DENIED
7. Faculty injecting shadow field `isVerified: true` into `/workLogs/new1` -> DENIED
8. Faculty reading another department's `/workLogs` via unscoped list query -> DENIED
9. Department Head reading `/monthlyReports` from a different department -> DENIED
10. Department Head creating `/kpis/k1` or deleting `/departments/cs` -> DENIED
11. Poisoned 1.5KB document ID on `/departments/{hugeId}` -> DENIED
12. Value poisoning: updating `workLogs.hours` to `"ten"` or `99` hours -> DENIED
