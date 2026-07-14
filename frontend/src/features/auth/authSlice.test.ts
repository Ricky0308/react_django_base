import { describe, expect, it } from 'vitest';

import authReducer, { authCheckStarted, loginSuccess, logout } from './authSlice';

describe('authSlice', () => {
  it('firebase_uid を持つ認証 state を保持できる。', () => {
    const state = authReducer(
      undefined,
      loginSuccess({
        id: 'user-1',
        firebase_uid: 'firebase-user-1',
      }),
    );

    expect(state.user).toEqual({
      id: 'user-1',
      firebase_uid: 'firebase-user-1',
    });
    expect(state.status).toBe('authenticated');
  });

  it('認証確認開始時に loading 状態へ遷移する。', () => {
    const state = authReducer(undefined, authCheckStarted());

    expect(state.status).toBe('loading');
  });

  it('logout で未認証状態へ戻る。', () => {
    const authenticatedState = authReducer(
      undefined,
      loginSuccess({
        id: 'user-1',
        firebase_uid: 'firebase-user-1',
      }),
    );

    const state = authReducer(authenticatedState, logout());

    expect(state.user).toBeNull();
    expect(state.status).toBe('unauthenticated');
  });
});
