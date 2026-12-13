import User from '@/models/User';
import { api, ApiError } from '@/utils/api';
import { attachSession, createSession, sessionCookie } from '@/utils/auth';
import { credentials, limitAuthAttempts } from '@/utils/authRequests';
import dbConnect from '@/utils/dbConnect';
import { hashPassword, verifyPassword } from '@/utils/passwords';

export const config = { api: { bodyParser: { sizeLimit: '8kb' } } };

export default api(['POST'], async (req, res) => {
  const { username, password } = credentials(req);
  await dbConnect();
  await limitAuthAttempts(req, res, 'login');

  const user = await User.findOne({ username }).select('+password').lean();
  const { valid, upgrade } = await verifyPassword(password, user?.password);
  if (!user || !valid) throw new ApiError(401, 'Invalid username or password');

  const updatedHash = upgrade ? await hashPassword(password) : user.password;
  const token = await User.db.transaction(async (session) => {
    // A concurrent password change must invalidate attempts verified against the old hash.
    const updated = await User.updateOne({ _id: user._id, password: user.password }, {
      $set: { password: updatedHash },
      $inc: { authRevision: 1 },
    }, { session });
    if (!updated.matchedCount) throw new ApiError(409, 'Credentials changed. Try again.');
    return createSession(user._id, req.cookies[sessionCookie], session);
  });
  attachSession(res, token);
  res.status(200).json({ username: user.username });
});
