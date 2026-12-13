'use client';

import { useDispatch } from 'react-redux';
import { useEffect, useState } from 'react';
import { selectSection } from '@/redux/sectionsSlice';
import ActivityForm from '@/components/ActivityForm';
import SectionsList from '@/components/SectionsList';
import ActivityRandomizer from '@/components/ActivityRandomizer';
import Header from '@/components/Header';
import HamburgerMenu from '@/components/HamburgerMenu';
import Loader from '@/components/Loader';
import styles from './page.module.css';

export default function Home({ username }: { username: string }) {
  const [isLoading, setIsLoading] = useState(true);
  const dispatch = useDispatch();

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (event.target instanceof Element && !event.target.closest('.activity-form')) {
        dispatch(selectSection(null));
      }
    };
    setIsLoading(false);
    document.addEventListener('click', handleClick);
    return () => document.removeEventListener('click', handleClick);
  }, [dispatch]);

  if (isLoading) {
    return <div className="relative w-full min-h-screen"><Loader /></div>;
  }

  return (
    <>
      <Header username={username} />
      <HamburgerMenu username={username} />
      <main className={styles.main}>
        <section className={styles.sectionsContainer}>
          <SectionsList />
        </section>
        <section className={styles.techContainer}>
          <ActivityForm />
          <div className={styles.divider} />
          <ActivityRandomizer />
        </section>
      </main>
    </>
  );
}
