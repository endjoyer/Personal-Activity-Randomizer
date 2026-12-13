import { useTranslation } from 'react-i18next';
import Cookies from 'js-cookie';

const Lang = () => {
  const { i18n } = useTranslation();

  const changeLanguage = (language: string) => {
    i18n.changeLanguage(language);
    Cookies.set('i18next', language, { sameSite: 'lax', secure: location.protocol === 'https:' });
    document.documentElement.lang = language;
  };

  const currentLanguage = i18n.language;

  return (
    <div className="activity-form flex">
      <button
        onClick={() => changeLanguage('en')}
        className={`mr-2 ${
          currentLanguage === 'en' ? 'underline' : 'opacity-75'
        }`}
      >
        EN
      </button>
      <button
        onClick={() => changeLanguage('ru')}
        className={`${currentLanguage === 'ru' ? 'underline' : 'opacity-75'}`}
      >
        RU
      </button>
    </div>
  );
};

export default Lang;
