'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import Header from './Header';
import { RequestError, requestJson } from '@/utils/clientApi';
import { maximumPasswordBytes, minimumPasswordLength } from '@/utils/passwordPolicy';

export default function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const register = mode === 'register';
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const { t } = useTranslation();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    if (!username.trim()) return setError('usernameRequired');
    if (!password) return setError('passwordRequired');
    if (register && password.length < minimumPasswordLength) return setError('passwordLengthError');
    if (new TextEncoder().encode(password).length > maximumPasswordBytes) return setError('passwordTooLong');

    setPending(true);
    setError('');
    try {
      await requestJson(`/api/auth/${mode}`, 'POST', { username, password });
      window.location.replace('/');
    } catch (failure) {
      const status = failure instanceof RequestError ? failure.status : undefined;
      if (status === 429) setError('authTryLater');
      else if (status === 409 && register) setError('usernameTaken');
      else if (status === 400 || status === 401) setError('passwordInvalid');
      else setError('authRequestFailed');
      setPending(false);
    }
  }

  return (
    <>
      <Header isAuthPage />
      <div className="flex items-center justify-center min-h-[calc(100vh-64px)] bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-md w-full space-y-8">
          <h2 className="text-center text-3xl font-extrabold text-gray-900">
            {t(register ? 'registerTitle' : 'loginTitle')}
          </h2>
          <form className="mt-8" method="post" onSubmit={submit} noValidate>
            <input
              className="appearance-none relative block w-full px-3 py-2 mb-6 border border-gray-300 rounded-t-md focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
              name="username"
              type="text"
              aria-label={t('username')}
              placeholder={t('username')}
              autoComplete="username"
              maxLength={register ? 64 : 256}
              value={username}
              onChange={(event) => {
                setUsername(event.target.value);
                setError('');
              }}
            />
            <input
              className="appearance-none relative block w-full px-3 py-2 border border-gray-300 rounded-b-md focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
              name="password"
              type="password"
              aria-label={t('password')}
              placeholder={t('password')}
              autoComplete={register ? 'new-password' : 'current-password'}
              maxLength={maximumPasswordBytes}
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                setError('');
              }}
            />
            <p className="text-red-600 text-xs italic min-h-6" role="alert">
              {error && t(error, { length: minimumPasswordLength })}
            </p>
            <button
              className="group relative w-full flex justify-center py-2 px-4 mt-6 border border-transparent text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-70"
              type="submit"
              disabled={pending}
            >
              {t(register ? 'registerBtn' : 'loginBtn')}
            </button>
          </form>
          <div className="text-sm text-center">
            <Link href={register ? '/login' : '/register'} className="font-medium text-indigo-600 hover:text-indigo-500">
              {t(register ? 'haveAccount' : 'notAccount')}
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
