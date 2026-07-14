import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../api/authService', () => ({
  authService: {
    getUserInfo: vi.fn(),
  },
}));

import { authService } from '../api/authService';
import { restoreSession } from './restoreSession';

describe('restoreSession', () => {
  beforeEach(() => {
    vi.mocked(authService.getUserInfo).mockReset();
  });

  it('session-user API を使って認証状態を初期化する。', async () => {
    const dispatch = vi.fn();
    vi.mocked(authService.getUserInfo).mockResolvedValue({
      id: 'user-1',
      firebase_uid: 'firebase-user-1',
    });

    await restoreSession(dispatch as never);

    expect(authService.getUserInfo).toHaveBeenCalledOnce();
    expect(dispatch).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ type: 'auth/authCheckStarted' }),
    );
    expect(dispatch).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        type: 'auth/loginSuccess',
        payload: {
          id: 'user-1',
          firebase_uid: 'firebase-user-1',
        },
      }),
    );
  });

  it('session-user API が失敗したら未認証へ落とす。', async () => {
    const dispatch = vi.fn();
    vi.mocked(authService.getUserInfo).mockRejectedValue(new Error('unauthorized'));

    await expect(restoreSession(dispatch as never)).rejects.toThrow('unauthorized');

    expect(dispatch).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ type: 'auth/authCheckStarted' }),
    );
    expect(dispatch).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ type: 'auth/logout' }),
    );
  });
});
