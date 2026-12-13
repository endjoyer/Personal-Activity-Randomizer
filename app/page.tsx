import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import User from '@/models/User';
import { getSession, sessionCookie } from '@/utils/auth';
import Home from './Home';

export default async function Page() {
  const cookieStore = await cookies();
  const session = await getSession(cookieStore.get(sessionCookie)?.value);
  if (!session) redirect('/login');

  const user = await User.findById(session.user).select('username').lean();
  if (!user) redirect('/login');

  return <Home username={user.username} />;
}
