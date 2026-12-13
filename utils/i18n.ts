import { createInstance } from 'i18next';
import en from './locales/en/translation.json';
import ru from './locales/ru/translation.json';

export function createTranslations(language: 'en' | 'ru') {
  const i18n = createInstance();
  void i18n.init({
    resources: { en: { translation: en }, ru: { translation: ru } },
    lng: language,
    fallbackLng: 'en',
    supportedLngs: ['en', 'ru'],
    initAsync: false,
    interpolation: { escapeValue: false },
  });
  return i18n;
}
