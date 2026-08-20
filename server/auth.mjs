import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

export const uid = (prefix) => `${prefix}_${randomBytes(16).toString('hex')}`;
export const hashSecret = (secret) => createHash('sha256').update(secret).digest('hex');
export const publicKey = (secret) => `${secret.slice(0, 12)}...${secret.slice(-4)}`;

export function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  const hash = createHash('sha256').update(`${salt}:${password}`).digest('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  const candidate = hashPassword(password, salt).split(':')[1];
  return timingSafeEqual(Buffer.from(hash), Buffer.from(candidate));
}
