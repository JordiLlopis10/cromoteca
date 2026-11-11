import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { User } from '@/types';

const STORAGE_KEY = 'cromoteca.auth';

export interface AuthState {
  token: string | null;
  user: User | null;
}

const emptyState: AuthState = { token: null, user: null };

export function loadStoredAuth(): AuthState {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? (JSON.parse(stored) as AuthState) : emptyState;
  } catch {
    return emptyState;
  }
}

export function persistAuth(state: AuthState): void {
  if (state.token) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } else {
    localStorage.removeItem(STORAGE_KEY);
  }
}

const authSlice = createSlice({
  name: 'auth',
  initialState: emptyState,
  reducers: {
    setCredentials: (_state, action: PayloadAction<{ token: string; user: User }>) =>
      action.payload,
    clearCredentials: () => emptyState,
  },
});

export const { setCredentials, clearCredentials } = authSlice.actions;
export const authReducer = authSlice.reducer;
