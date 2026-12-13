import { createHash, randomBytes } from 'node:crypto';
import type { NextApiResponse } from 'next';
import { Schema, model, models, type ClientSession, type Model, type Types } from 'mongoose';
import dbConnect from './dbConnect';

interface SessionRecord {
  _id: string;
  user: Types.ObjectId;
  expiresAt: Date;
}

const schema = new Schema<SessionRecord>({
  _id: { type: String, required: true },
  user: { type: Schema.Types.ObjectId, required: true, index: true },
  expiresAt: { type: Date, required: true, expires: 0 },
}, { versionKey: false });
const Session = (models.Session as Model<SessionRecord> | undefined) ??
  model<SessionRecord>('Session', schema);

const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
export const sessionCookie = secure ? '__Host-par-session' : 'par-session';
const cookieAttributes = `Path=/; HttpOnly; SameSite=Lax${secure}`;
const sessionLifetime = 14 * 24 * 60 * 60;

function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

function sessionHash(token: string | undefined) {
  return token && /^[A-Za-z0-9_-]{43}$/.test(token) ? hashToken(token) : null;
}

function sendSessionCookie(res: NextApiResponse, token: string, age: number) {
  res.setHeader('Set-Cookie', [
    `${sessionCookie}=${token}; ${cookieAttributes}; Max-Age=${age}`,
    `token=; ${cookieAttributes}; Max-Age=0`,
    `username=; ${cookieAttributes}; Max-Age=0`,
  ]);
}

export async function getSession(token: string | undefined) {
  const hash = sessionHash(token);
  if (!hash) return null;
  await dbConnect();
  return Session.findOne({ _id: hash, expiresAt: { $gt: new Date() } })
    .select('user').lean();
}

export async function createSession(
  user: Types.ObjectId,
  previousToken: string | undefined,
  session: ClientSession
) {
  const token = randomBytes(32).toString('base64url');
  const previousHash = sessionHash(previousToken);

  await Session.init();
  await new Session({
    _id: hashToken(token),
    user,
    expiresAt: new Date(Date.now() + sessionLifetime * 1000),
  }).save({ session });
  if (previousHash) await Session.deleteOne({ _id: previousHash }, { session });
  return token;
}

export function attachSession(res: NextApiResponse, token: string) {
  sendSessionCookie(res, token, sessionLifetime);
}

export async function revokeUserSessions(user: Types.ObjectId, session: ClientSession) {
  await Session.deleteMany({ user }, { session });
}

export async function endSession(res: NextApiResponse, token: string | undefined) {
  const hash = sessionHash(token);
  if (hash) {
    await dbConnect();
    await Session.deleteOne({ _id: hash });
  }
  sendSessionCookie(res, '', 0);
}
