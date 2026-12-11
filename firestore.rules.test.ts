/**
 * Security Rules Verification Spec for MartiaPlanner Multi-User StudentWorkspace RBAC
 * (Anonymous Auth + Optional Google/Email Linking + Atomic Invite Redemption).
 */
export interface RulesTestCase {
  id: string;
  title: string;
  actor: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  expected: 'ALLOW' | 'DENY';
}

export const MARTIA_FIRESTORE_RULES_TEST_MATRIX: RulesTestCase[] = [
  {
    id: 'DD-01',
    title: 'Unauthenticated workspace read is denied',
    actor: 'unauthenticated',
    operation: 'get',
    path: '/workspaces/MARTIA-7KX92P',
    expected: 'DENY',
  },
  {
    id: 'DD-02',
    title: 'Authenticated non-member knowing workspace code cannot read workspace data',
    actor: 'anonymous_outsider',
    operation: 'get',
    path: '/workspaces/MARTIA-7KX92P',
    expected: 'DENY',
  },
  {
    id: 'DD-03',
    title: 'Listing /workspaceInvites to enumerate codes is strictly denied',
    actor: 'anonymous_outsider',
    operation: 'list',
    path: '/workspaceInvites',
    expected: 'DENY',
  },
  {
    id: 'DD-04',
    title: 'Parent role (default canEditPlans=false) cannot mutate workspace study payload',
    actor: 'active_parent_readonly',
    operation: 'update',
    path: '/workspaces/MARTIA-7KX92P',
    expected: 'DENY',
  },
  {
    id: 'DD-05',
    title: 'Invited parent cannot self-escalate role to manager during invite redemption',
    actor: 'anonymous_redeemer',
    operation: 'create',
    path: '/workspaces/MARTIA-7KX92P/members/redeemerUid',
    expected: 'DENY',
  },
  {
    id: 'DD-06',
    title: 'Revoked or expired invite code cannot be redeemed to create membership',
    actor: 'anonymous_redeemer',
    operation: 'update',
    path: '/workspaceInvites/MP-REVOKED-1234',
    expected: 'DENY',
  },
  {
    id: 'DD-07',
    title: 'Student cannot self-promote role to manager on own member doc',
    actor: 'active_student',
    operation: 'update',
    path: '/workspaces/MARTIA-7KX92P/members/studentUid',
    expected: 'DENY',
  },
  {
    id: 'DD-08',
    title: 'Shadow field injection on workspace update is denied',
    actor: 'active_student',
    operation: 'update',
    path: '/workspaces/MARTIA-7KX92P',
    expected: 'DENY',
  },
  {
    id: 'DD-09',
    title: 'Student cannot alter immutable ownerId or createdAt fields',
    actor: 'active_student',
    operation: 'update',
    path: '/workspaces/MARTIA-7KX92P',
    expected: 'DENY',
  },
  {
    id: 'DD-10',
    title: 'Manager cannot demote or delete workspace owner without transfer',
    actor: 'secondary_manager',
    operation: 'delete',
    path: '/workspaces/MARTIA-7KX92P/members/ownerUid',
    expected: 'DENY',
  },
  {
    id: 'DD-11',
    title: 'Cross-user private profile read is denied',
    actor: 'user_a',
    operation: 'get',
    path: '/users/user_b',
    expected: 'DENY',
  },
  {
    id: 'DD-12',
    title: 'Audit log modification or deletion is permanently denied',
    actor: 'active_owner',
    operation: 'delete',
    path: '/workspaces/MARTIA-7KX92P/auditLogs/log-1',
    expected: 'DENY',
  },
  {
    id: 'OK-01',
    title: 'Anonymous student owner can bootstrap workspace and sync study payload',
    actor: 'anonymous_student_owner',
    operation: 'update',
    path: '/workspaces/MARTIA-7KX92P',
    expected: 'ALLOW',
  },
  {
    id: 'OK-02',
    title: 'Anonymous parent can redeem active invite atomically with exact invite role',
    actor: 'anonymous_parent',
    operation: 'create',
    path: '/workspaces/MARTIA-7KX92P/members/parentUid',
    expected: 'ALLOW',
  },
  {
    id: 'OK-03',
    title: 'Non-owner member can self-leave workspace without deleting workspace data',
    actor: 'active_parent_readonly',
    operation: 'delete',
    path: '/workspaces/MARTIA-7KX92P/members/parentUid',
    expected: 'ALLOW',
  },
  {
    id: 'OK-04',
    title: 'Parent with explicit Owner canEditPlans=true grant can sync study data',
    actor: 'active_parent_editor',
    operation: 'update',
    path: '/workspaces/MARTIA-7KX92P',
    expected: 'ALLOW',
  },
];
