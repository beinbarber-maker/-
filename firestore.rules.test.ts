/**
 * Firestore Security Rules Test Suite ("Dirty Dozen" Payload Verification)
 * Target collections:
 *   - /users/{userId}
 *   - /users/{userId}/private/profile
 *   - /users/{userId}/earnings/{earningId}
 */

export interface AdversarialTestCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email_verified: boolean; email?: string } | null;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: AdversarialTestCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Create',
    operation: 'create',
    path: '/users/user1/earnings/e1',
    auth: null,
    payload: { ownerId: 'user1', amount: 50000, date: '2026-12-05' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified Email Create',
    operation: 'create',
    path: '/users/user1/earnings/e1',
    auth: { uid: 'user1', email_verified: false, email: 'user1@example.com' },
    payload: { ownerId: 'user1', amount: 50000, date: '2026-12-05' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Cross-Tenant List',
    operation: 'list',
    path: '/users/user1/earnings',
    auth: { uid: 'user2', email_verified: true, email: 'user2@example.com' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Identity Spoofing on Create',
    operation: 'create',
    path: '/users/user1/earnings/e1',
    auth: { uid: 'user1', email_verified: true, email: 'user1@example.com' },
    payload: { ownerId: 'user2', amount: 50000, date: '2026-12-05' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow / Ghost Field Injection',
    operation: 'create',
    path: '/users/user1/earnings/e1',
    auth: { uid: 'user1', email_verified: true, email: 'user1@example.com' },
    payload: { ownerId: 'user1', amount: 50000, date: '2026-12-05', isAdmin: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Negative Amount Injection',
    operation: 'create',
    path: '/users/user1/earnings/e1',
    auth: { uid: 'user1', email_verified: true, email: 'user1@example.com' },
    payload: { ownerId: 'user1', amount: -25000, date: '2026-12-05' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Invalid Amount Type (String Poisoning)',
    operation: 'create',
    path: '/users/user1/earnings/e1',
    auth: { uid: 'user1', email_verified: true, email: 'user1@example.com' },
    payload: { ownerId: 'user1', amount: '50000', date: '2026-12-05' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Invalid Date Format',
    operation: 'create',
    path: '/users/user1/earnings/e1',
    auth: { uid: 'user1', email_verified: true, email: 'user1@example.com' },
    payload: { ownerId: 'user1', amount: 50000, date: '05-12-2026' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Path Variable ID Poisoning',
    operation: 'create',
    path: '/users/user1/earnings/invalid$id!with*badchars',
    auth: { uid: 'user1', email_verified: true, email: 'user1@example.com' },
    payload: { ownerId: 'user1', amount: 50000, date: '2026-12-05' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Immortal Field Mutation (ownerId)',
    operation: 'update',
    path: '/users/user1/earnings/e1',
    auth: { uid: 'user1', email_verified: true, email: 'user1@example.com' },
    payload: { ownerId: 'user2', amount: 75000, date: '2026-12-05' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Client-Forged Timestamp',
    operation: 'create',
    path: '/users/user1/earnings/e1',
    auth: { uid: 'user1', email_verified: true, email: 'user1@example.com' },
    payload: { ownerId: 'user1', amount: 50000, date: '2026-12-05', createdAt: '1999-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Cross-Tenant Private Email Read (PII Leak)',
    operation: 'get',
    path: '/users/user1/private/profile',
    auth: { uid: 'user2', email_verified: true, email: 'user2@example.com' },
    expectedResult: 'PERMISSION_DENIED',
  },
];
