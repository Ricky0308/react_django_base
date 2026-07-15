import { describe, expect, it } from 'vitest';

import {
  getFirebaseAuthErrorMessage,
  isEmailVerificationRequiredError,
} from './firebaseAuthErrors';

describe('firebaseAuthErrors', () => {
  it('signup の Firebase エラーコードをユーザー向け文言へ変換する。', () => {
    expect(
      getFirebaseAuthErrorMessage(
        { code: 'auth/email-already-in-use' },
        'signup',
      ),
    ).toBe('This email address is already in use.');

    expect(
      getFirebaseAuthErrorMessage(
        { code: 'auth/weak-password' },
        'signup',
      ),
    ).toBe('Password must be at least 6 characters long.');
  });

  it('rate limit 系エラーを共通メッセージへ変換する。', () => {
    expect(
      getFirebaseAuthErrorMessage(new Error('API error: 429'), 'login'),
    ).toBe('Too many attempts. Please wait a moment and try again.');
  });

  it('email change 用の再ログインエラーをユーザー向け文言へ変換する。', () => {
    expect(
      getFirebaseAuthErrorMessage(
        new Error('AUTH_CURRENT_USER_REQUIRED'),
        'emailChange',
      ),
    ).toBe('Please sign in again before changing your email.');
  });

  it('未確認メール専用エラーを判定できる。', () => {
    expect(
      isEmailVerificationRequiredError({
        code: 'EMAIL_NOT_VERIFIED',
      }),
    ).toBe(true);
  });
});
