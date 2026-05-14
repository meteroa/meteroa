import crypto from 'crypto';

const ITERATIONS = 120000;
const KEY_LENGTH = 32;
const DIGEST = 'sha256';

export function hashPassword(password: string, salt?: string): string {
  const realSalt = salt || crypto.randomBytes(16).toString('hex');
  const digest = crypto.pbkdf2Sync(
    password,
    realSalt,
    ITERATIONS,
    KEY_LENGTH,
    DIGEST
  );
  return `${realSalt}$${digest.toString('hex')}`;
}

export function verifyPassword(password: string, encoded: string): boolean {
  const [salt] = encoded.split('$', 2);
  if (!salt) return false;
  const expected = hashPassword(password, salt);
  try {
    return crypto.timingSafeEqual(
      Buffer.from(expected, 'utf8'),
      Buffer.from(encoded, 'utf8')
    );
  } catch {
    return false;
  }
}