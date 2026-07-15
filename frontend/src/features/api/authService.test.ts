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
  EmailAuthProvider: {
    credential: vi.fn(),
  },
  createUserWithEmailAndPassword: vi.fn(),
  getAuth: vi.fn(),
  getIdToken: vi.fn(),
  reauthenticateWithCredential: vi.fn(),
  sendEmailVerification: vi.fn(),
  sendPasswordResetEmail: vi.fn(),
  signInWithEmailAndPassword: vi.fn(),
  signOut: vi.fn(),
  verifyBeforeUpdateEmail: vi.fn(),
}));

import {
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  getAuth,
  getIdToken as firebaseGetIdToken,
  reauthenticateWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  verifyBeforeUpdateEmail,
} from 'firebase/auth';
import { API_ENDPOINTS } from '../../config/api';
import { store } from '../../store';
import { authService } from './authService';
import { baseService } from './baseService';

describe('authService', () => {
  const authInstance: { name: string; currentUser: unknown } = {
    name: 'firebase-auth',
    currentUser: null,
  };
  const userGetIdToken = vi.fn();

  beforeEach(() => {
    vi.mocked(getAuth).mockReturnValue(authInstance as never);
    vi.mocked(EmailAuthProvider.credential).mockReset();
    vi.mocked(createUserWithEmailAndPassword).mockReset();
    vi.mocked(reauthenticateWithCredential).mockReset();
    vi.mocked(sendEmailVerification).mockReset();
    vi.mocked(sendPasswordResetEmail).mockReset();
    vi.mocked(signInWithEmailAndPassword).mockReset();
    vi.mocked(signOut).mockReset();
    vi.mocked(firebaseGetIdToken).mockReset();
    vi.mocked(verifyBeforeUpdateEmail).mockReset();
    vi.mocked(baseService.request).mockReset();
    vi.mocked(store.dispatch).mockReset();
    vi.mocked(signOut).mockResolvedValue(undefined);
    vi.mocked(sendEmailVerification).mockResolvedValue(undefined);
    vi.mocked(sendPasswordResetEmail).mockResolvedValue(undefined);
    vi.mocked(reauthenticateWithCredential).mockResolvedValue({} as never);
    vi.mocked(verifyBeforeUpdateEmail).mockResolvedValue(undefined);
    userGetIdToken.mockReset();
    authInstance.currentUser = null;
  });

  it('Firebase sign-in の後に session-login API を呼ぶ。', async () => {
    userGetIdToken.mockResolvedValue('firebase-id-token');
    vi.mocked(signInWithEmailAndPassword).mockResolvedValue({
      user: { getIdToken: userGetIdToken },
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

  it('未確認メールで session-login が拒否されたときは Firebase signOut を呼ばない。', async () => {
    userGetIdToken.mockResolvedValue('firebase-id-token');
    vi.mocked(signInWithEmailAndPassword).mockResolvedValue({
      user: { getIdToken: userGetIdToken },
    } as never);
    vi.mocked(baseService.request).mockRejectedValue({
      status: 403,
      code: 'EMAIL_NOT_VERIFIED',
    });

    await expect(
      authService.login({
        email: 'user@example.com',
        password: 'password',
      }),
    ).rejects.toMatchObject({
      code: 'EMAIL_NOT_VERIFIED',
    });

    expect(signOut).not.toHaveBeenCalled();
  });

  it('Firebase signup の後に session-login API を呼ぶ。', async () => {
    const firebaseUser = { getIdToken: userGetIdToken };
    userGetIdToken.mockResolvedValue('firebase-id-token');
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

  it('パスワード再設定メール送信で Firebase SDK を呼ぶ。', async () => {
    await authService.sendPasswordReset('user@example.com');

    expect(sendPasswordResetEmail).toHaveBeenCalledWith(
      authInstance,
      'user@example.com',
    );
  });

  it('メールアドレス変更で再認証と確認メール送信を行う。', async () => {
    const firebaseUser = { email: 'old@example.com' };
    authInstance.currentUser = firebaseUser;
    vi.mocked(EmailAuthProvider.credential).mockReturnValue('credential' as never);

    await authService.requestEmailChange({
      newEmail: 'new@example.com',
      currentPassword: 'password123',
    });

    expect(EmailAuthProvider.credential).toHaveBeenCalledWith(
      'old@example.com',
      'password123',
    );
    expect(reauthenticateWithCredential).toHaveBeenCalledWith(
      firebaseUser,
      'credential',
    );
    expect(verifyBeforeUpdateEmail).toHaveBeenCalledWith(
      firebaseUser,
      'new@example.com',
    );
  });

  it('メールアドレス変更時に currentUser がなければエラーにする。', async () => {
    await expect(
      authService.requestEmailChange({
        newEmail: 'new@example.com',
        currentPassword: 'password123',
      }),
    ).rejects.toThrow('AUTH_CURRENT_USER_REQUIRED');

    expect(reauthenticateWithCredential).not.toHaveBeenCalled();
    expect(verifyBeforeUpdateEmail).not.toHaveBeenCalled();
  });

  it('確認メールの再送で sendEmailVerification() を呼ぶ。', async () => {
    const firebaseUser = { email: 'user@example.com' };
    authInstance.currentUser = firebaseUser;

    await authService.resendEmailVerification();

    expect(sendEmailVerification).toHaveBeenCalledWith(firebaseUser);
  });

  it('確認済みメールなら session-login を完了できる。', async () => {
    const reload = vi.fn().mockResolvedValue(undefined);
    const firebaseUser = {
      email: 'user@example.com',
      emailVerified: true,
      reload,
    };
    authInstance.currentUser = firebaseUser;
    vi.mocked(firebaseGetIdToken).mockResolvedValue('verified-id-token');
    vi.mocked(baseService.request)
      .mockResolvedValueOnce({ firebase_uid: 'firebase-user-1' })
      .mockResolvedValueOnce({ firebase_uid: 'firebase-user-1' });

    await authService.completeVerifiedEmailLogin();

    expect(reload).toHaveBeenCalledOnce();
    expect(firebaseGetIdToken).toHaveBeenCalledWith(firebaseUser, true);
    expect(baseService.request).toHaveBeenNthCalledWith(
      1,
      API_ENDPOINTS.auth.login,
      {
        method: 'POST',
        body: JSON.stringify({ id_token: 'verified-id-token' }),
      },
    );
  });

  it('まだ未確認なら確認完了ログインを拒否する。', async () => {
    const reload = vi.fn().mockResolvedValue(undefined);
    authInstance.currentUser = {
      email: 'user@example.com',
      emailVerified: false,
      reload,
    };

    await expect(authService.completeVerifiedEmailLogin()).rejects.toMatchObject({
      code: 'EMAIL_NOT_VERIFIED',
    });

    expect(baseService.request).not.toHaveBeenCalled();
  });

  it('session 系 API endpoint をフロントから参照できる。', () => {
    expect(API_ENDPOINTS.auth.sessionLogin).toBe('http://localhost:8000/auth/session-login/');
    expect(API_ENDPOINTS.auth.sessionLogout).toBe('http://localhost:8000/auth/session-logout/');
    expect(API_ENDPOINTS.auth.sessionUser).toBe('http://localhost:8000/auth/session-user/');
  });
});
