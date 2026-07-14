import { beforeEach, describe, expect, it, vi } from 'vitest';

import { loginSuccess, logout } from './features/auth/authSlice';
import { store } from './store';

describe('store', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: vi.fn(),
      setItem: vi.fn(),
      removeItem: vi.fn(),
      clear: vi.fn(),
      key: vi.fn(),
      length: 0,
    });

    store.dispatch(logout());
  });

  it('認証 state 更新時に localStorage へ user 情報を書き込まない。', () => {
    store.dispatch(
      loginSuccess({
        id: 'user-1',
        firebase_uid: 'firebase-user-1',
      }),
    );
    store.dispatch(logout());

    expect(localStorage.setItem).not.toHaveBeenCalled();
    expect(localStorage.removeItem).not.toHaveBeenCalled();
  });
});
