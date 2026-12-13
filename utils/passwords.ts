import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import bcrypt from 'bcryptjs';

const scryptOptions = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const keyLength = 32;
const dummySalt = Buffer.alloc(16);
const dummyHash = Buffer.alloc(keyLength);

function deriveKey(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, keyLength, scryptOptions, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await deriveKey(password, salt);
  return `scrypt$${salt.toString('hex')}$${key.toString('hex')}`;
}

export async function verifyPassword(password: string, encoded: string | undefined) {
  const legacy = encoded && /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(encoded);
  if (legacy && await bcrypt.compare(password, encoded)) {
    return { valid: true, upgrade: Buffer.byteLength(password) <= 72 };
  }

  const parts = encoded?.match(/^scrypt\$([a-f0-9]{32})\$([a-f0-9]{64})$/);
  const key = await deriveKey(password, parts ? Buffer.from(parts[1], 'hex') : dummySalt);
  const matches = timingSafeEqual(key, parts ? Buffer.from(parts[2], 'hex') : dummyHash);
  return { valid: Boolean(parts && matches), upgrade: false };
}
