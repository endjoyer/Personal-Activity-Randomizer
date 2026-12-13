import User from '@/models/User';
import { api, ApiError } from '@/utils/api';
import { attachSession, createSession, sessionCookie } from '@/utils/auth';
import { credentials, isDuplicateKey, limitAuthAttempts } from '@/utils/authRequests';
import dbConnect from '@/utils/dbConnect';
import { hashPassword } from '@/utils/passwords';

export const config = { api: { bodyParser: { sizeLimit: '8kb' } } };

export default api(['POST'], async (req, res) => {
  const { username, password } = credentials(req, true);
  await dbConnect();
  await limitAuthAttempts(req, res, 'register');
  await User.init();

  const hashed = await hashPassword(password);
  const token = await User.db.transaction(async (session) => {
    const user = await new User({ username, password: hashed }).save({ session });
    return createSession(user._id, req.cookies[sessionCookie], session);
  }).catch((error: unknown) => {
    if (isDuplicateKey(error)) throw new ApiError(409, 'Username already exists');
    throw error;
  });

  attachSession(res, token);
  res.status(201).json({ username });
});
