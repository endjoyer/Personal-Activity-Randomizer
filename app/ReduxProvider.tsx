'use client';

import { useState, type ReactNode } from 'react';
import { Provider } from 'react-redux';
import { I18nextProvider } from 'react-i18next';
import { makeStore } from '@/redux/store';
import { createTranslations } from '@/utils/i18n';

export default function ReduxProvider({
  children,
  language,
}: {
  children: ReactNode;
  language: 'en' | 'ru';
}) {
  const [store] = useState(makeStore);
  const [i18n] = useState(() => createTranslations(language));

  return (
    <Provider store={store}>
      <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
    </Provider>
  );
}
