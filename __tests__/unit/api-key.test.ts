/**
 * Unit tests for lib/api-key.ts
 * These are pure function tests — no DB, no mocking required.
 */

import {
  generateApiKey,
  hashApiKey,
  validateApiKeyFormat,
  type GeneratedApiKey,
} from '@/lib/api-key';

describe('generateApiKey', () => {
  let key: GeneratedApiKey;

  beforeEach(() => {
    key = generateApiKey();
  });

  it('returns an object with the required fields', () => {
    expect(key).toHaveProperty('raw');
    expect(key).toHaveProperty('prefix');
    expect(key).toHaveProperty('hash');
    expect(key).toHaveProperty('lastFour');
  });

  it('raw key starts with amk_ prefix', () => {
    expect(key.raw).toMatch(/^amk_/);
  });

  it('raw key is exactly 68 characters (amk_ + 64 hex)', () => {
    // "amk_" = 4 chars, 32 bytes × 2 hex chars/byte = 64 chars → total 68
    expect(key.raw).toHaveLength(68);
  });

  it('raw key hex portion contains only lowercase hex characters', () => {
    const hexPart = key.raw.slice(4); // strip "amk_"
    expect(hexPart).toMatch(/^[0-9a-f]{64}$/);
  });

  it('prefix is the first 10 characters of raw key', () => {
    expect(key.prefix).toBe(key.raw.substring(0, 10));
    expect(key.prefix).toHaveLength(10);
  });

  it('lastFour is the last 4 characters of raw key', () => {
    expect(key.lastFour).toBe(key.raw.slice(-4));
    expect(key.lastFour).toHaveLength(4);
  });

  it('hash is a 64-character SHA-256 hex string', () => {
    expect(key.hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('hash is deterministic for the same raw key', () => {
    const reHash = hashApiKey(key.raw);
    expect(key.hash).toBe(reHash);
  });

  it('generates unique keys on each call', () => {
    const key2 = generateApiKey();
    expect(key.raw).not.toBe(key2.raw);
    expect(key.hash).not.toBe(key2.hash);
  });

  it('raw key is never the same as its hash', () => {
    expect(key.raw).not.toBe(key.hash);
  });
});

describe('hashApiKey', () => {
  it('produces a 64-char lowercase hex SHA-256 hash', () => {
    const hash = hashApiKey('amk_abc123test');
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('is deterministic — same input always produces same output', () => {
    const input = 'amk_someconstantvalue1234567890abcdef';
    expect(hashApiKey(input)).toBe(hashApiKey(input));
  });

  it('produces different hashes for different inputs', () => {
    expect(hashApiKey('amk_key1')).not.toBe(hashApiKey('amk_key2'));
  });
});

describe('validateApiKeyFormat', () => {
  it('accepts a correctly generated key', () => {
    const { raw } = generateApiKey();
    expect(validateApiKeyFormat(raw)).toBe(true);
  });

  it('rejects a key without the amk_ prefix', () => {
    expect(validateApiKeyFormat('sk_live_somekey')).toBe(false);
    expect(validateApiKeyFormat('Bearer token123')).toBe(false);
  });

  it('rejects a key that is too short', () => {
    expect(validateApiKeyFormat('amk_short')).toBe(false);
  });

  it('rejects a key that is too long', () => {
    const tooLong = 'amk_' + 'a'.repeat(65); // 65 hex instead of 64
    expect(validateApiKeyFormat(tooLong)).toBe(false);
  });

  it('rejects an empty string', () => {
    expect(validateApiKeyFormat('')).toBe(false);
  });

  it('rejects a hash (wrong length and no prefix)', () => {
    const { hash } = generateApiKey();
    expect(validateApiKeyFormat(hash)).toBe(false);
  });

  it('accepts a key with exactly 68 total chars (amk_ + 64)', () => {
    const validKey = 'amk_' + 'a'.repeat(64);
    expect(validateApiKeyFormat(validKey)).toBe(true);
  });
});
