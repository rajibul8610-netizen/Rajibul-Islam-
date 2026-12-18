// Payload-First Security TDD specification checks against Firestore rules.
// Evaluates the 12 Dirty Dozen attack payloads documented in security_spec.md.

export interface DirtyDozenCase {
  id: number;
  description: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    description: 'Reject unauthenticated read on user quota doc',
    operation: 'get',
    path: '/users/u1',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    description: 'Reject cross-user PII read on /users/u1 by u2',
    operation: 'get',
    path: '/users/u1',
    auth: { uid: 'u2', email: 'other@gmail.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    description: 'Reject unverified email write on /users/u1',
    operation: 'create',
    path: '/users/u1',
    auth: { uid: 'u1', email: 'u1@gmail.com', email_verified: false },
    payload: { uid: 'u1', email: 'u1@gmail.com', credits: 0 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    description: 'Reject uid spoofing in payload',
    operation: 'create',
    path: '/users/u1',
    auth: { uid: 'u1', email: 'u1@gmail.com', email_verified: true },
    payload: { uid: 'u2', email: 'u1@gmail.com', credits: 0 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    description: 'Reject shadow privilege field isAdmin in user profile',
    operation: 'create',
    path: '/users/u1',
    auth: { uid: 'u1', email: 'u1@gmail.com', email_verified: true },
    payload: { uid: 'u1', email: 'u1@gmail.com', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    description: 'Reject forged client createdAt timestamp',
    operation: 'create',
    path: '/users/u1',
    auth: { uid: 'u1', email: 'u1@gmail.com', email_verified: true },
    payload: { uid: 'u1', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    description: 'Reject malformed dateKey on update',
    operation: 'update',
    path: '/users/u1',
    auth: { uid: 'u1', email: 'u1@gmail.com', email_verified: true },
    payload: { dateKey: 'invalid-date' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    description: 'Reject negative or string credits value',
    operation: 'update',
    path: '/users/u1',
    auth: { uid: 'u1', email: 'u1@gmail.com', email_verified: true },
    payload: { credits: -50 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    description: 'Reject blanket list query on /users by non-admin',
    operation: 'list',
    path: '/users',
    auth: { uid: 'u1', email: 'u1@gmail.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    description: 'Reject oversized trxId or mismatched uid on topup create',
    operation: 'create',
    path: '/users/u1/topups/TRX123',
    auth: { uid: 'u1', email: 'u1@gmail.com', email_verified: true },
    payload: { uid: 'u2', trxId: 'TRX123' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    description: 'Reject topup mutation after creation',
    operation: 'update',
    path: '/users/u1/topups/TRX123',
    auth: { uid: 'u1', email: 'u1@gmail.com', email_verified: true },
    payload: { creditsAdded: 5000 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    description: 'Reject out-of-bounds creditsAdded in topup',
    operation: 'create',
    path: '/users/u1/topups/TRX123',
    auth: { uid: 'u1', email: 'u1@gmail.com', email_verified: true },
    payload: { uid: 'u1', trxId: 'TRX123', creditsAdded: 9999999 },
    expected: 'PERMISSION_DENIED',
  },
];
