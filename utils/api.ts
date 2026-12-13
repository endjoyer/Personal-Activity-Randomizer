import type { NextApiHandler, NextApiRequest, NextApiResponse } from 'next';
import type { Types } from 'mongoose';
import { getSession, sessionCookie } from './auth';

export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

function isSameOrigin(req: NextApiRequest) {
  const { host, origin, 'sec-fetch-site': site } = req.headers;
  if (site && site !== 'same-origin') return false;
  if (!origin) return !site;
  const https = process.env.VERCEL || ('encrypted' in req.socket && req.socket.encrypted);
  return origin === `${https ? 'https' : 'http'}://${host}`;
}

export function api(methods: readonly string[], handler: NextApiHandler): NextApiHandler {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    if (!req.method || !methods.includes(req.method)) {
      res.setHeader('Allow', methods.join(', '));
      return res.status(405).json({ message: 'Method not allowed' });
    }
    if (req.method !== 'GET') {
      if (!isSameOrigin(req)) return res.status(403).json({ message: 'Forbidden origin' });
      if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
        return res.status(415).json({ message: 'Use application/json' });
      }
    }
    try {
      await handler(req, res);
    } catch (error) {
      if (error instanceof ApiError) {
        return res.status(error.status).json({ message: error.message });
      }
      if (error instanceof Error && (error.name === 'VersionError' || error.name === 'DocumentNotFoundError')) {
        return res.status(409).json({ message: 'List has changed. Reload and try again.' });
      }
      const code = error instanceof Error && 'code' in error &&
        (typeof error.code === 'number' || typeof error.code === 'string') ? error.code : undefined;
      console.error('API request failed', req.method, error instanceof Error ? error.name : 'UnknownError', code);
      return res.status(500).json({ message: 'Internal server error' });
    }
  };
}

export function authenticatedApi(
  methods: readonly string[],
  handler: (req: NextApiRequest, res: NextApiResponse, user: Types.ObjectId) => unknown
) {
  return api(methods, async (req, res) => {
    const session = await getSession(req.cookies[sessionCookie]);
    if (!session) throw new ApiError(401, 'Unauthorized');
    await handler(req, res, session.user);
  });
}

export function objectBody(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new ApiError(400, 'Invalid request body');
  }
  return value as Record<string, unknown>;
}
