import { createSlice, createAsyncThunk, type PayloadAction } from '@reduxjs/toolkit';
import { requestJson } from '@/utils/clientApi';

interface Activity {
  _id: string;
  name: string;
}

export interface Section {
  _id: string;
  name: string;
  activities: Activity[];
}

interface SectionsState {
  sections: Section[];
  selectedSection: string | null;
  loading: boolean;
  weightedRandom: boolean;
  usedActivities: number[];
  repeatActivities: boolean;
  isBulkAdd: boolean;
}

export const allActivitiesId = 'all-activities';

const initialState: SectionsState = {
  sections: [{ _id: allActivitiesId, name: '', activities: [] }],
  selectedSection: null,
  loading: false,
  usedActivities: [],
  repeatActivities: false,
  weightedRandom: false,
  isBulkAdd: false,
};

function replaceSections(state: SectionsState, sections: Section[]) {
  const all = state.sections.find((section) => section._id === allActivitiesId);
  state.sections = [{
    _id: allActivitiesId,
    name: all?.name ?? '',
    activities: sections.flatMap((section) => section.activities),
  }, ...sections];

  if (state.selectedSection && !state.sections.some((section) => section._id === state.selectedSection)) {
    state.selectedSection = null;
  }
}

function updateSectionRecord(state: SectionsState, updated: Section) {
  replaceSections(state, state.sections.slice(1).map((section) =>
    section._id === updated._id ? updated : section
  ));
}

export const fetchSections = createAsyncThunk('sections/fetchSections', () =>
  requestJson<Section[]>('/api/sections')
);

export const addNewSection = createAsyncThunk('sections/addNewSection',
  (data: { name: string; activities?: { name: string }[] }) =>
    requestJson<Section>('/api/sections', 'POST', data)
);

export const addNewActivity = createAsyncThunk('sections/addNewActivity',
  ({ sectionId, activityName }: { sectionId: string; activityName: string }) =>
    requestJson<Section>(`/api/sections/${sectionId}/activities`, 'POST', { name: activityName })
);

export const updateNameSection = createAsyncThunk('sections/updateSection',
  ({ sectionId, newName }: { sectionId: string; newName: string }) =>
    requestJson<Section>(`/api/sections/${sectionId}`, 'PUT', { name: newName })
);

export const updateActivity = createAsyncThunk('sections/updateActivity',
  ({ sectionId, activityId, newName }: { sectionId: string; activityId: string; newName: string }) =>
    requestJson<Section>(`/api/sections/${sectionId}/activities/${activityId}`, 'PUT', { name: newName })
);

export const deleteSection = createAsyncThunk('sections/deleteSection', async (sectionId: string) => {
  await requestJson(`/api/sections/${sectionId}`, 'DELETE');
  return sectionId;
});

export const deleteActivity = createAsyncThunk('sections/deleteActivity',
  ({ sectionId, activityId }: { sectionId: string; activityId: string }) =>
    requestJson<Section>(`/api/sections/${sectionId}/activities/${activityId}`, 'DELETE')
);

export const updateActivityOrder = createAsyncThunk('sections/updateActivityOrder',
  ({ sectionId, orderedActivities }: { sectionId: string; orderedActivities: string[] }) =>
    requestJson<Section>(`/api/sections/${sectionId}/activities/order`, 'PUT', { orderedActivities })
);

export const updateSectionOrder = createAsyncThunk('sections/updateSectionOrder',
  async (orderedSections: string[]) => {
    const response = await requestJson<{ sections: Section[] }>(
      '/api/sections/order', 'PUT', { orderedSections }
    );
    return response.sections;
  }
);

const sectionsSlice = createSlice({
  name: 'sections',
  initialState,
  reducers: {
    selectSection: (state, action: PayloadAction<string | null>) => {
      state.selectedSection = action.payload;
    },
    updateAllActivitiesSectionName: (state, action: PayloadAction<string>) => {
      state.sections[0].name = action.payload;
    },
    updateSection: (state, action: PayloadAction<Section>) => {
      updateSectionRecord(state, action.payload);
    },
    moveActivity: (state, action: PayloadAction<{ sectionId: string; fromIndex: number; toIndex: number }>) => {
      const { sectionId, fromIndex, toIndex } = action.payload;
      const section = state.sections.find((entry) => entry._id === sectionId);
      if (section) {
        const [activity] = section.activities.splice(fromIndex, 1);
        section.activities.splice(toIndex, 0, activity);
      }
    },
    moveSection: (state, action: PayloadAction<{ fromIndex: number; toIndex: number }>) => {
      const { fromIndex, toIndex } = action.payload;
      const [section] = state.sections.splice(fromIndex, 1);
      state.sections.splice(toIndex, 0, section);
    },
    toggleRepeatActivities: (state, action: PayloadAction<boolean>) => {
      state.repeatActivities = action.payload;
    },
    toggleWeightedRandom: (state, action: PayloadAction<boolean>) => {
      state.weightedRandom = action.payload;
    },
    addUsedActivity: (state, action: PayloadAction<number>) => {
      state.usedActivities.push(action.payload);
    },
    resetUsedActivities: (state) => {
      state.usedActivities = [];
      state.isBulkAdd = false;
    },
    toggleBulkAdd: (state) => {
      state.isBulkAdd = !state.isBulkAdd;
    },
    setBulkAdd: (state, action: PayloadAction<boolean>) => {
      state.isBulkAdd = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchSections.pending, (state) => { state.loading = true; })
      .addCase(fetchSections.fulfilled, (state, { payload }) => {
        replaceSections(state, payload);
        state.loading = false;
      })
      .addCase(fetchSections.rejected, (state) => { state.loading = false; })
      .addCase(addNewSection.fulfilled, (state, { payload }) => {
        replaceSections(state, [...state.sections.slice(1), payload]);
      })
      .addCase(deleteSection.fulfilled, (state, { payload }) => {
        replaceSections(state, state.sections.slice(1).filter((section) => section._id !== payload));
      })
      .addCase(updateSectionOrder.fulfilled, (state, { payload }) => replaceSections(state, payload))
      .addCase(addNewActivity.fulfilled, (state, { payload }) => updateSectionRecord(state, payload))
      .addCase(updateNameSection.fulfilled, (state, { payload }) => updateSectionRecord(state, payload))
      .addCase(updateActivity.fulfilled, (state, { payload }) => updateSectionRecord(state, payload))
      .addCase(deleteActivity.fulfilled, (state, { payload }) => updateSectionRecord(state, payload))
      .addCase(updateActivityOrder.fulfilled, (state, { payload }) => updateSectionRecord(state, payload));
  },
});

export const {
  updateAllActivitiesSectionName,
  updateSection,
  toggleRepeatActivities,
  toggleWeightedRandom,
  addUsedActivity,
  resetUsedActivities,
  selectSection,
  moveActivity,
  moveSection,
  toggleBulkAdd,
  setBulkAdd,
} = sectionsSlice.actions;

export default sectionsSlice.reducer;
