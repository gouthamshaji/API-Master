/**
 * Unit tests for lib/auth.ts
 * Tests JWT operations and password hashing.
 * No DB access required.
 */

import {
  hashPassword,
  comparePassword,
  signToken,
  verifyToken,
  getTokenFromHeader,
} from '@/lib/auth';

// Use a fixed secret for deterministic JWT tests
process.env.JWT_SECRET = 'test-secret-for-jest-do-not-use-in-production';

describe('hashPassword / comparePassword', () => {
  it('hashes a password and produces a bcrypt hash', async () => {
    const hash = await hashPassword('mySecurePass123!');
    expect(hash).toMatch(/^\$2[aby]\$.{56}$/); // bcrypt format
  });

  it('hash is different from the original password', async () => {
    const password = 'hello-world';
    const hash = await hashPassword(password);
    expect(hash).not.toBe(password);
  });

  it('two hashes of the same password are different (random salt)', async () => {
    const password = 'samepassword';
    const hash1 = await hashPassword(password);
    const hash2 = await hashPassword(password);
    expect(hash1).not.toBe(hash2);
  });

  it('comparePassword returns true for the correct password', async () => {
    const password = 'correcthorse';
    const hash = await hashPassword(password);
    expect(await comparePassword(password, hash)).toBe(true);
  });

  it('comparePassword returns false for the wrong password', async () => {
    const hash = await hashPassword('rightpassword');
    expect(await comparePassword('wrongpassword', hash)).toBe(false);
  });

  it('comparePassword returns false for an empty string', async () => {
    const hash = await hashPassword('somepassword');
    expect(await comparePassword('', hash)).toBe(false);
  });
});

describe('signToken / verifyToken', () => {
  it('signs a token and returns a JWT string', () => {
    const token = signToken('user-123', 'USER');
    expect(typeof token).toBe('string');
    // JWT has 3 base64url segments separated by dots
    expect(token.split('.').length).toBe(3);
  });

  it('verifies a token and recovers the payload', () => {
    const token = signToken('user-abc', 'ADMIN');
    const payload = verifyToken(token);
    expect(payload.userId).toBe('user-abc');
    expect(payload.role).toBe('ADMIN');
  });

  it('includes iat and exp in the payload', () => {
    const token = signToken('user-xyz', 'USER');
    const payload = verifyToken(token);
    expect(payload.iat).toBeGreaterThan(0);
    expect(payload.exp).toBeGreaterThan(payload.iat!);
  });

  it('different users get different tokens', () => {
    const t1 = signToken('user-1', 'USER');
    const t2 = signToken('user-2', 'USER');
    expect(t1).not.toBe(t2);
  });

  it('throws on a tampered token', () => {
    const token = signToken('user-123', 'USER');
    const tampered = token.slice(0, -5) + 'XXXXX'; // corrupt signature
    expect(() => verifyToken(tampered)).toThrow();
  });

  it('throws on a completely invalid token', () => {
    expect(() => verifyToken('not.a.jwt')).toThrow();
    expect(() => verifyToken('')).toThrow();
    expect(() => verifyToken('eyJhbGciOiJIUzI1NiJ9.bad.sig')).toThrow();
  });
});

describe('getTokenFromHeader', () => {
  it('extracts the token from a Bearer header', () => {
    const result = getTokenFromHeader('Bearer mytoken123');
    expect(result).toBe('mytoken123');
  });

  it('returns null for a non-Bearer scheme', () => {
    expect(getTokenFromHeader('Basic dXNlcjpwYXNz')).toBeNull();
    expect(getTokenFromHeader('Token abc123')).toBeNull();
  });

  it('returns null for null input', () => {
    expect(getTokenFromHeader(null)).toBeNull();
  });

  it('returns null for an empty string', () => {
    expect(getTokenFromHeader('')).toBeNull();
  });

  it('handles Bearer with a multi-segment JWT token', () => {
    const token = signToken('user-999', 'USER');
    const header = `Bearer ${token}`;
    expect(getTokenFromHeader(header)).toBe(token);
  });
});
