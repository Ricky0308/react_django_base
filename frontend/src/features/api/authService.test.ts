import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../lib/firebase', () => ({
  firebaseApp: {},
}));

vi.mock('../../store', () => ({
  store: {
    dispatch: vi.fn(),
  },
}));

vi.mock('./baseService', () => ({
  baseService: {
    request: vi.fn(),
  },
}));

vi.mock('firebase/auth', () => ({
  createUserWithEmailAndPassword: vi.fn(),
  getAuth: vi.fn(),
  sendEmailVerification: vi.fn(),
  signInWithEmailAndPassword: vi.fn(),
  signOut: vi.fn(),
}));

import {
  createUserWithEmailAndPassword,
  getAuth,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { API_ENDPOINTS } from '../../config/api';
import { store } from '../../store';
import { authService } from './authService';
import { baseService } from './baseService';

describe('authService', () => {
  const authInstance = { name: 'firebase-auth' };
  const getIdToken = vi.fn();

  beforeEach(() => {
    vi.mocked(getAuth).mockReturnValue(authInstance as never);
    vi.mocked(createUserWithEmailAndPassword).mockReset();
    vi.mocked(sendEmailVerification).mockReset();
    vi.mocked(signInWithEmailAndPassword).mockReset();
    vi.mocked(signOut).mockReset();
    vi.mocked(baseService.request).mockReset();
    vi.mocked(store.dispatch).mockReset();
    vi.mocked(signOut).mockResolvedValue(undefined);
    vi.mocked(sendEmailVerification).mockResolvedValue(undefined);
    getIdToken.mockReset();
  });

  it('Firebase sign-in の後に session-login API を呼ぶ。', async () => {
    getIdToken.mockResolvedValue('firebase-id-token');
    vi.mocked(signInWithEmailAndPassword).mockResolvedValue({
      user: { getIdToken },
    } as never);
    vi.mocked(baseService.request)
      .mockResolvedValueOnce({ firebase_uid: 'firebase-user-1' })
      .mockResolvedValueOnce({ firebase_uid: 'firebase-user-1' });

    await authService.login({
      email: 'user@example.com',
      password: 'password',
    });

    expect(signInWithEmailAndPassword).toHaveBeenCalledWith(
      authInstance,
      'user@example.com',
      'password',
    );
    expect(baseService.request).toHaveBeenNthCalledWith(
      1,
      API_ENDPOINTS.auth.login,
      {
        method: 'POST',
        body: JSON.stringify({ id_token: 'firebase-id-token' }),
      },
    );
    expect(baseService.request).toHaveBeenNthCalledWith(
      2,
      API_ENDPOINTS.auth.userInfo,
      {
        method: 'GET',
      },
    );
    expect(store.dispatch).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'auth/loginSuccess',
        payload: { firebase_uid: 'firebase-user-1' },
      }),
    );
  });

  it('Firebase sign-in が失敗したときは session-login API を呼ばない。', async () => {
    vi.mocked(signInWithEmailAndPassword).mockRejectedValue(new Error('invalid-login'));

    await expect(
      authService.login({
        email: 'user@example.com',
        password: 'wrong-password',
      }),
    ).rejects.toThrow('invalid-login');

    expect(baseService.request).not.toHaveBeenCalled();
    expect(signOut).toHaveBeenCalledWith(authInstance);
    expect(store.dispatch).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'auth/logout',
      }),
    );
  });

  it('Firebase signup の後に session-login API を呼ぶ。', async () => {
    const firebaseUser = { getIdToken };
    getIdToken.mockResolvedValue('firebase-id-token');
    vi.mocked(createUserWithEmailAndPassword).mockResolvedValue({
      user: firebaseUser,
    } as never);
    vi.mocked(baseService.request)
      .mockResolvedValueOnce({ firebase_uid: 'firebase-user-1' })
      .mockResolvedValueOnce({ firebase_uid: 'firebase-user-1' });

    await authService.signup({
      email: 'new-user@example.com',
      password: 'password123',
    });

    expect(createUserWithEmailAndPassword).toHaveBeenCalledWith(
      authInstance,
      'new-user@example.com',
      'password123',
    );
    expect(sendEmailVerification).toHaveBeenCalledWith(firebaseUser);
    expect(baseService.request).toHaveBeenNthCalledWith(
      1,
      API_ENDPOINTS.auth.login,
      {
        method: 'POST',
        body: JSON.stringify({ id_token: 'firebase-id-token' }),
      },
    );
    expect(baseService.request).toHaveBeenNthCalledWith(
      2,
      API_ENDPOINTS.auth.userInfo,
      {
        method: 'GET',
      },
    );
    expect(store.dispatch).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'auth/loginSuccess',
        payload: { firebase_uid: 'firebase-user-1' },
      }),
    );
  });

  it('Firebase signup が失敗したときは session-login API を呼ばない。', async () => {
    vi.mocked(createUserWithEmailAndPassword).mockRejectedValue(new Error('signup-failed'));

    await expect(
      authService.signup({
        email: 'new-user@example.com',
        password: 'short',
      }),
    ).rejects.toThrow('signup-failed');

    expect(baseService.request).not.toHaveBeenCalled();
    expect(signOut).toHaveBeenCalledWith(authInstance);
    expect(store.dispatch).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'auth/logout',
      }),
    );
  });

  it('logout で session-logout API と Firebase signOut() を両方呼ぶ。', async () => {
    vi.mocked(baseService.request).mockResolvedValue({ message: 'Successfully signed out.' });
    vi.mocked(signOut).mockResolvedValue(undefined);

    await authService.logout();

    expect(baseService.request).toHaveBeenCalledWith(
      API_ENDPOINTS.auth.logout,
      {
        method: 'POST',
      },
    );
    expect(signOut).toHaveBeenCalledWith(authInstance);
    expect(store.dispatch).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'auth/logout',
      }),
    );
  });

  it('session 系 API endpoint をフロントから参照できる。', () => {
    expect(API_ENDPOINTS.auth.sessionLogin).toBe('http://localhost:8000/auth/session-login/');
    expect(API_ENDPOINTS.auth.sessionLogout).toBe('http://localhost:8000/auth/session-logout/');
    expect(API_ENDPOINTS.auth.sessionUser).toBe('http://localhost:8000/auth/session-user/');
  });
});
