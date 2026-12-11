# MartiaPlanner Security Specification (`security_spec.md`)

## Phase 1: Architecture & Data Invariants
1. **Default-Deny Catch-All:** All unmatched paths under `/databases/{database}/documents/{document=**}` are denied (`allow read, write: if false`).
2. **Real Authentication Mandatory for Cloud Mode:** Every read/write to workspace resources requires `request.auth != null && request.auth.token.email_verified == true`.
3. **Workspace Isolation (Code is NOT a Credential):** Knowing a `workspaceId` (e.g. `MARTIA-7KX92P`) only permits reading `/workspaceDirectory/{workspaceId}` (non-PII existence check) to submit a `pending` join request. Reading `/workspaces/{workspaceId}` is strictly denied until a manager creates `/workspaces/{workspaceId}/members/{uid}` with `status == 'active'`.
4. **Server-Side RBAC Enforcement:**
   - `manager`: Full read/write to workspace data, metadata, members, join requests, invites, ownership transfer.
   - `student`: Read & sync study payload (`payloadJson`, `syncRevision`); cannot modify `ownerId`, `workspaceName`, members, roles, or invites.
   - `parent`: Strictly read-only on workspace data; any `update` on `/workspaces/{workspaceId}` is denied at Firestore level.
   - `counselor`: Read-only by default; may update study payload ONLY when `member.canEditPlans == true` (set by Manager).
5. **No Self-Privilege Escalation:** Non-manager members updating `/workspaces/{workspaceId}/members/{selfUid}` may ONLY touch `['displayName', 'updatedAt']`. Modifying `role`, `status`, `isOwner`, or `canEditPlans` is rejected.
6. **Sole-Owner Lock Prevention:** A manager cannot demote or disable a member with `isOwner == true`, nor delete the owner; ownership must be transferred first via an atomic batch.
7. **Immutable Append-Only Audit Logs:** `/workspaces/{workspaceId}/auditLogs/{logId}` allows `create` only with `actorUid == request.auth.uid` and `createdAt == request.time`; `update` and `delete` are permanently denied.

## Phase 2: The Dirty Dozen Adversarial Payloads
1. **Unauthenticated Workspace Read:** Anonymous client attempts `get /workspaces/MARTIA-7KX92P` -> **DENIED**.
2. **Code-Only Access Bypass:** Authenticated non-member attempts `get /workspaces/MARTIA-7KX92P` without an active member doc -> **DENIED**.
3. **Pending Joiner Read Bypass:** User with `joinRequests/{uid}` (`status: 'pending'`) attempts `get /workspaces/MARTIA-7KX92P` -> **DENIED**.
4. **Parent Write Attempt:** Active member with `role: 'parent'` attempts `update /workspaces/MARTIA-7KX92P` -> **DENIED**.
5. **Unapproved Counselor Write Attempt:** Active member with `role: 'counselor'` and `canEditPlans: false` attempts `update /workspaces/MARTIA-7KX92P` -> **DENIED**.
6. **Self Role Elevation:** Active `student` attempts `update /workspaces/MARTIA-7KX92P/members/{selfUid}` changing `role: 'manager'` -> **DENIED**.
7. **Self Join Approval:** User creates `joinRequests/{selfUid}` with `status: 'approved'` directly -> **DENIED**.
8. **Shadow Field Injection:** Authorized writer includes undocumented field `isAdmin: true` in workspace or member payload -> **DENIED** (`hasOnly` check).
9. **Immutable Field Tampering:** Student tries to mutate `ownerId`, `workspaceId`, or `createdAt` during sync -> **DENIED**.
10. **Owner Lockout Attack:** Secondary manager attempts to disable or delete `members/{ownerUid}` where `isOwner == true` -> **DENIED**.
11. **Cross-User Profile Scraping:** User A attempts `get /users/userB` or `list /users` -> **DENIED**.
12. **Audit Log Forgery / Erasure:** Member attempts `update` or `delete` on `/workspaces/MARTIA-7KX92P/auditLogs/{logId}`, or `create` with spoofed `actorUid` -> **DENIED**.
