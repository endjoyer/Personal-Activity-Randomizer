import { configureStore } from '@reduxjs/toolkit';
import sections from './sectionsSlice';

export const makeStore = () => configureStore({ reducer: { sections } });

type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
