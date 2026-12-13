'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { RequestError, requestJson } from '@/utils/clientApi';
import { maximumPasswordBytes, minimumPasswordLength } from '@/utils/passwordPolicy';

export default function PasswordForm() {
  const { t } = useTranslation();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const currentPassword = String(values.get('currentPassword') ?? '');
    const newPassword = String(values.get('newPassword') ?? '');
    if (newPassword !== values.get('confirmPassword')) return setError('passwordMismatch');
    if (newPassword === currentPassword) return setError('passwordMustChange');
    if (new TextEncoder().encode(newPassword).length > maximumPasswordBytes) return setError('passwordTooLong');

    setPending(true);
    setError('');
    setSaved(false);
    try {
      await requestJson('/api/auth/password', 'POST', { currentPassword, newPassword });
      form.reset();
      setSaved(true);
    } catch (failure) {
      const status = failure instanceof RequestError ? failure.status : undefined;
      if (status === 401) window.location.replace('/login');
      else if (status === 422) setError('invalidCurrentPassword');
      else if (status === 429) setError('authTryLater');
      else setError('authRequestFailed');
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="mx-auto max-w-md space-y-6 p-6">
      <Link href="/" className="text-indigo-700 hover:underline">{t('backToActivities')}</Link>
      <h1 className="text-2xl font-bold">{t('changePassword')}</h1>
      <form method="post" className="space-y-4" onSubmit={submit}>
        {(['currentPassword', 'newPassword', 'confirmPassword'] as const).map((field) => (
          <label key={field} className="block">
            {t(field)}
            <input
              className="mt-1 block w-full rounded border border-gray-300 p-2"
              name={field}
              type="password"
              autoComplete={field === 'currentPassword' ? 'current-password' : 'new-password'}
              minLength={field === 'currentPassword' ? undefined : minimumPasswordLength}
              maxLength={maximumPasswordBytes}
              required
            />
          </label>
        ))}
        {error && <p role="alert" className="text-red-700">{t(error)}</p>}
        {saved && <p role="status">{t('passwordChanged')}</p>}
        <button type="submit" disabled={pending} className="rounded bg-indigo-600 px-4 py-2 text-white disabled:opacity-70">
          {t('save')}
        </button>
      </form>
    </main>
  );
}
