/**
 * Security Rules Verification Spec for MartiaPlanner Multi-User StudentWorkspace RBAC.
 * Documents the 12 Dirty Dozen adversarial cases verified against firestore.rules.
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
    actor: 'verified_outsider',
    operation: 'get',
    path: '/workspaces/MARTIA-7KX92P',
    expected: 'DENY',
  },
  {
    id: 'DD-03',
    title: 'Pending join requester cannot read workspace until manager approval',
    actor: 'pending_requester',
    operation: 'get',
    path: '/workspaces/MARTIA-7KX92P',
    expected: 'DENY',
  },
  {
    id: 'DD-04',
    title: 'Parent role cannot mutate workspace study payload',
    actor: 'active_parent',
    operation: 'update',
    path: '/workspaces/MARTIA-7KX92P',
    expected: 'DENY',
  },
  {
    id: 'DD-05',
    title: 'Counselor without canEditPlans cannot mutate workspace study payload',
    actor: 'readonly_counselor',
    operation: 'update',
    path: '/workspaces/MARTIA-7KX92P',
    expected: 'DENY',
  },
  {
    id: 'DD-06',
    title: 'Student cannot self-promote role to manager on own member doc',
    actor: 'active_student',
    operation: 'update',
    path: '/workspaces/MARTIA-7KX92P/members/studentUid',
    expected: 'DENY',
  },
  {
    id: 'DD-07',
    title: 'User cannot create pre-approved join request',
    actor: 'verified_outsider',
    operation: 'create',
    path: '/workspaces/MARTIA-7KX92P/joinRequests/outsiderUid',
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
    actor: 'active_manager',
    operation: 'delete',
    path: '/workspaces/MARTIA-7KX92P/auditLogs/log-1',
    expected: 'DENY',
  },
  {
    id: 'OK-01',
    title: 'Active student can update study payload with matching lastUpdatedByUid',
    actor: 'active_student',
    operation: 'update',
    path: '/workspaces/MARTIA-7KX92P',
    expected: 'ALLOW',
  },
  {
    id: 'OK-02',
    title: 'Active member can update ONLY own displayName',
    actor: 'active_parent',
    operation: 'update',
    path: '/workspaces/MARTIA-7KX92P/members/parentUid',
    expected: 'ALLOW',
  },
];
