'use client';
import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { AppDispatch, RootState } from '../redux/store';
import {
  addNewSection,
  addNewActivity,
  updateSection,
  allActivitiesId,
  type Section,
} from '../redux/sectionsSlice';
import { requestJson } from '@/utils/clientApi';
import ActivityInput from './ActivityInput';
import ActivityButton from './ActivityButton';

const ActivityForm = () => {
  const [input, setInput] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState(false);

  const isBulkAdd = useSelector((state: RootState) => state.sections.isBulkAdd);
  const selectedSection = useSelector(
    (state: RootState) => state.sections.selectedSection
  );
  const sections = useSelector((state: RootState) => state.sections.sections);
  const dispatch = useDispatch<AppDispatch>();
  const { t } = useTranslation();

  useEffect(() => {
    if (isBulkAdd) {
      setIsEditing(true);
      const sectionActivities =
        sections
          .find((section) => section._id === selectedSection)
          ?.activities.map(
            (activity, index) => `${index + 1}. ${activity.name}`
          ) || [];
      setInput(sectionActivities.join('\n'));
    } else {
      setIsEditing(false);
      setInput('');
    }
  }, [isBulkAdd, selectedSection, sections]);

  const submit = async () => {
    if (pending || selectedSection === allActivitiesId || (!isEditing && !input.trim())) return;
    setPending(true);
    setFailed(false);
    try {
      if (selectedSection && isEditing) {
        const activities = input.split('\n')
          .map((line) => line.replace(/^\s*\d+\.\s+/, '').trim())
          .filter(Boolean)
          .map((name) => ({ name }));
        const section = await requestJson<Section>(
          `/api/sections/${selectedSection}/activities/bulkUpdate`, 'PUT', { activities }
        );
        dispatch(updateSection(section));
      } else {
        if (selectedSection) {
          await dispatch(addNewActivity({ sectionId: selectedSection, activityName: input })).unwrap();
        } else {
          await dispatch(addNewSection({ name: input })).unwrap();
        }
        setInput('');
      }
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="activity-form w-full pt-3 pb-10 flex items-center flex-col gap-2 mobil:p-10 mobil:pt-5">
      <h3 className="text-lg font-semibold">
        {selectedSection
          ? isEditing
            ? t('editList')
            : isBulkAdd
            ? t('addActivities')
            : t('addActivity')
          : t('addSection')}
      </h3>
      <div className="flex flex-col items-center gap-4 gap-2 w-full">
        <ActivityInput
          value={input}
          onChange={setInput}
          onKeyPress={submit}
          isBulkAdd={isBulkAdd}
          isEditing={isEditing}
        />
        <ActivityButton
          disabled={pending}
          onClick={submit}
          label={isEditing ? t('save') : t('add')}
        />
      </div>
      {failed && <p role="alert">{t('activitySaveFailed')}</p>}
    </div>
  );
};

export default ActivityForm;
