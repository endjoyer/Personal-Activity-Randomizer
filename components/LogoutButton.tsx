import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { requestJson } from '@/utils/clientApi';

export default function LogoutButton() {
  const { t } = useTranslation();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function logout() {
    setPending(true);
    setFailed(false);
    try {
      await requestJson('/api/auth/logout', 'POST');
      window.location.replace('/login');
    } catch {
      setPending(false);
      setFailed(true);
    }
  }

  return (
    <div>
      <button className="ml-3" type="button" disabled={pending} onClick={logout}>
        {t('logout')}
      </button>
      {failed && <p role="alert">{t('authRequestFailed')}</p>}
    </div>
  );
}
