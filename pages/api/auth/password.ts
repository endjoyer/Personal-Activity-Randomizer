import User from '@/models/User';
import { ApiError, authenticatedApi, objectBody } from '@/utils/api';
import { attachSession, createSession, revokeUserSessions } from '@/utils/auth';
import { limitAuthAttempts } from '@/utils/authRequests';
import { maximumPasswordBytes, minimumPasswordLength } from '@/utils/passwordPolicy';
import { hashPassword, verifyPassword } from '@/utils/passwords';

export const config = { api: { bodyParser: { sizeLimit: '8kb' } } };

export default authenticatedApi(['POST'], async (req, res, userId) => {
  const { currentPassword, newPassword } = objectBody(req.body);
  if (typeof currentPassword !== 'string' || typeof newPassword !== 'string' ||
      !currentPassword || Buffer.byteLength(currentPassword) > maximumPasswordBytes ||
      newPassword.length < minimumPasswordLength || Buffer.byteLength(newPassword) > maximumPasswordBytes ||
      currentPassword === newPassword) {
    throw new ApiError(400, 'Invalid new password');
  }

  await limitAuthAttempts(req, res, 'password');
  const user = await User.findById(userId).select('+password').lean();
  const { valid } = await verifyPassword(currentPassword, user?.password);
  if (!user || !valid) throw new ApiError(422, 'Invalid current password');

  const password = await hashPassword(newPassword);
  const token = await User.db.transaction(async (session) => {
    const updated = await User.updateOne({ _id: userId, password: user.password }, {
      $set: { password },
    }, { session });
    if (!updated.matchedCount) throw new ApiError(409, 'Credentials changed. Try again.');
    await revokeUserSessions(userId, session);
    return createSession(userId, undefined, session);
  });
  attachSession(res, token);
  res.status(204).end();
});
