import { api } from '@/utils/api';
import { endSession, sessionCookie } from '@/utils/auth';

export default api(['POST'], async (req, res) => {
  await endSession(res, req.cookies[sessionCookie]);
  res.status(204).end();
});
