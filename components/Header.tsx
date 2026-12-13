import { useState } from 'react';
import LogoutButton from './LogoutButton';
import Lang from './Lang';
import Image from 'next/image';
import Link from 'next/link';
import parIcon from '../public/images/par-icon.png';
import Contact from './Contact';
import Popup from './Popup';
import ActivityList from './ActivityList';
import { useTranslation } from 'react-i18next';

const Header = ({ isAuthPage, username }: { isAuthPage?: boolean; username?: string }) => {
  const [isContactOpen, setIsContactOpen] = useState(false);
  const [isActivityListOpen, setIsActivityListOpen] = useState(false);

  const { t } = useTranslation();

  return (
    <header
      className={`sm:flex ${
        isAuthPage ? 'flex' : 'hidden'
      } justify-between items-center p-2 px-5 relative font-medium shadow-lg z-10 gap-3`}
    >
      <div className="flex items-center gap-3">
        <Image
          src={parIcon}
          alt="Personal Activity Randomizer Icon"
          width={40}
        />
        <h1>Personal Activity Randomizer</h1>
      </div>
      <p className="absolute left-1/2 transform -translate-x-1/2">
        {username}
      </p>
      <div className="flex gap-4">
        <Contact
          isContactOpen={isContactOpen}
          setIsContactOpen={setIsContactOpen}
        />
        <Lang />
        {!isAuthPage && (
          <>
            <button onClick={() => setIsActivityListOpen(true)}>
              {t('collections')}
            </button>
            <Popup
              isOpen={isActivityListOpen}
              onClose={() => setIsActivityListOpen(false)}
            >
              <ActivityList />
            </Popup>
          </>
        )}
        {username && (
          <>
            <Link href="/account/password" className="hover:underline">{t('changePassword')}</Link>
            <LogoutButton />
          </>
        )}
      </div>
    </header>
  );
};

export default Header;
