import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getSession, sessionCookie } from '@/utils/auth';
import PasswordForm from './PasswordForm';

export default async function PasswordPage() {
  const cookieStore = await cookies();
  if (!await getSession(cookieStore.get(sessionCookie)?.value)) redirect('/login');
  return <PasswordForm />;
}
