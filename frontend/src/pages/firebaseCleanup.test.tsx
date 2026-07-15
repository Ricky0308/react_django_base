import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { Provider } from 'react-redux';
import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';

import Settings from './Settings';
import Profile from './Profile';
import { loginSuccess, logout } from '../features/auth/authSlice';
import { store } from '../store';

const currentDir = path.dirname(fileURLToPath(import.meta.url));

describe('firebase cleanup', () => {
  beforeEach(() => {
    store.dispatch(logout());
  });

  it('signup は残しつつ、不要画面の route は App.tsx から外れている。', () => {
    const appSource = fs.readFileSync(path.resolve(currentDir, '../App.tsx'), 'utf-8');

    expect(appSource).toContain('path="signup"');
    expect(appSource).not.toContain('path="password-reset"');
    expect(appSource).not.toContain('path="password-reset-confirm/:uid/:token"');
    expect(appSource).not.toContain('path="reset-email-confirm/:uidb64/:token"');
    expect(appSource).not.toContain('path="user-delete"');
    expect(appSource).not.toContain('path="user-activate/:uid/:token"');
  });

  it('設定画面やプロフィール画面が削除済み state でも描画エラーを起こさない。', () => {
    store.dispatch(
      loginSuccess({
        id: 'user-1',
        firebase_uid: 'firebase-user-1',
      }),
    );

    expect(() =>
      renderToString(
        <Provider store={store}>
          <Settings />
        </Provider>,
      ),
    ).not.toThrow();

    expect(() =>
      renderToString(
        <Provider store={store}>
          <Profile />
        </Provider>,
      ),
    ).not.toThrow();
  });
});
