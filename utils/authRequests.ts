import { createHash } from 'node:crypto';
import { isIP } from 'node:net';
import type { NextApiRequest, NextApiResponse } from 'next';
import { Schema, model, models, type Model } from 'mongoose';
import { ApiError, objectBody } from './api';
import { maximumPasswordBytes, minimumPasswordLength } from './passwordPolicy';

interface AttemptCounter {
  _id: string;
  count: number;
  expiresAt: Date;
}

const schema = new Schema<AttemptCounter>({
  _id: { type: String, required: true },
  count: { type: Number, required: true },
  expiresAt: { type: Date, required: true, expires: 0 },
}, { versionKey: false });
const Attempts = (models.AuthAttempt as Model<AttemptCounter> | undefined) ??
  model<AttemptCounter>('AuthAttempt', schema);

export function credentials(req: NextApiRequest, registering = false) {
  const { username, password } = objectBody(req.body);
  if (typeof username !== 'string' || typeof password !== 'string' ||
      !username.trim() || !password || username.length > 256 ||
      Buffer.byteLength(password) > maximumPasswordBytes ||
      (registering && (username.length > 64 || password.length < minimumPasswordLength))) {
    throw new ApiError(400, 'Invalid username or password');
  }
  return { username, password };
}

export function isDuplicateKey(error: unknown) {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000;
}

export async function limitAuthAttempts(
  req: NextApiRequest,
  res: NextApiResponse,
  action: 'login' | 'register' | 'password'
) {
  const forwardedIp = process.env.VERCEL ? req.headers['x-vercel-forwarded-for'] : undefined;
  const ip = typeof forwardedIp === 'string' && isIP(forwardedIp)
    ? forwardedIp : req.socket.remoteAddress ?? 'unknown';
  const windowSize = action === 'login' ? 60_000 : 600_000;
  const limit = action === 'login' ? 20 : 8;
  const window = Math.floor(Date.now() / windowSize);
  const expiresAt = new Date((window + 1) * windowSize);
  const hash = createHash('sha256').update(ip).digest('hex');
  const filter = { _id: `${action}:${window}:${hash}` };
  const counter = await Attempts.findOneAndUpdate(filter, {
    $inc: { count: 1 }, $setOnInsert: { expiresAt },
  }, { upsert: true, returnDocument: 'after' }).catch((error: unknown) => {
    if (!isDuplicateKey(error)) throw error;
    return Attempts.findOneAndUpdate(filter, { $inc: { count: 1 } }, { returnDocument: 'after' });
  });

  if (!counter || counter.count > limit) {
    res.setHeader('Retry-After', Math.max(1, Math.ceil((expiresAt.getTime() - Date.now()) / 1000)));
    throw new ApiError(429, 'Too many attempts. Try again later.');
  }
}
