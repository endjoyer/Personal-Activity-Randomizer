import React, { useState } from 'react';
import styles from './ActivityList.module.css';
import { useTranslation } from 'react-i18next';
import { useDispatch } from 'react-redux';
import { addNewSection } from '../redux/sectionsSlice';
import type { AppDispatch } from '../redux/store';
import { sections } from '../utils/activitiesData';

const ActivityList = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { t } = useTranslation();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  const handleAddSection = async (sectionId: string) => {
    const section = sections.find((entry) => entry._id === sectionId);
    if (!section || pending) return;
    setPending(true);
    setFailed(false);
    try {
      const { name, activities } = section;
      await dispatch(addNewSection({ name, activities: activities.map(({ name }) => ({ name })) })).unwrap();
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  };

  return (
    <div className={styles.activityList}>
      <h2 className={styles.activityListTitle}>{t('collectionsActivities')}</h2>
      {failed && <p role="alert">{t('activitySaveFailed')}</p>}
      <ul>
        {sections.map((section) => (
          <li key={section._id} className={styles.activityItem}>
            <div className={styles.activityTitleContainer}>
              <button
                className={`${styles.addButton}`}
                type="button"
                disabled={pending}
                onClick={() => handleAddSection(section._id)}
              ></button>
              <h3 className={styles.activityTitle}>{section.name}</h3>
            </div>
            <p className={styles.activityDescription}>
              {section.activities.map((activity) => activity.name).join(', ')}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default React.memo(ActivityList);
