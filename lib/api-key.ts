import crypto from 'crypto';

const KEY_PREFIX = 'amk_';
const KEY_LENGTH = 32; // 32 bytes → 64 hex chars

export interface GeneratedApiKey {
  raw: string;       // Full key: amk_{64 hex chars} — shown ONCE only
  prefix: string;    // First 10 chars for display (e.g. amk_abc123)
  hash: string;      // SHA-256 hash stored in DB — never the raw key
  lastFour: string;  // Last 4 chars for display
}

export function generateApiKey(): GeneratedApiKey {
  const randomBytes = crypto.randomBytes(KEY_LENGTH);
  const randomHex = randomBytes.toString('hex'); // 64 hex chars

  const raw = `${KEY_PREFIX}${randomHex}`;       // amk_{64 hex chars}
  const prefix = raw.substring(0, 10);            // amk_abc123
  const lastFour = raw.slice(-4);
  const hash = crypto.createHash('sha256').update(raw).digest('hex');

  return { raw, prefix, hash, lastFour };
}

export function hashApiKey(key: string): string {
  return crypto.createHash('sha256').update(key).digest('hex');
}

export function validateApiKeyFormat(key: string): boolean {
  return (
    key.startsWith(KEY_PREFIX) &&
    key.length === KEY_PREFIX.length + KEY_LENGTH * 2
  );
}
