import { createSlice, PayloadAction } from '@reduxjs/toolkit'

export interface AuthUser {
  id: string | null;
  firebase_uid: string;
  email?: string | null;
}

export type AuthStatus = 'idle' | 'loading' | 'authenticated' | 'unauthenticated';

interface AuthState {
  user: AuthUser | null;
  status: AuthStatus;
}

const initialState: AuthState = {
  user: null,
  status: 'idle',
}

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    authCheckStarted(state) {
      if (state.status !== 'authenticated') {
        state.status = 'loading'
      }
    },
    loginSuccess(state, action: PayloadAction<AuthUser>) {
      state.user = action.payload
      state.status = 'authenticated'
    },
    logout(state) {
      state.user = null
      state.status = 'unauthenticated'
    },
  },
})

export const { authCheckStarted, loginSuccess, logout } = authSlice.actions
export default authSlice.reducer
