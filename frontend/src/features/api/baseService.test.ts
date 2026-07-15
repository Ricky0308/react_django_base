import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./csrfTokenManager', () => ({
  fetchCSRFToken: vi.fn(),
}));

import { API_ENDPOINTS } from '../../config/api';
import { fetchCSRFToken } from './csrfTokenManager';
import { baseService } from './baseService';

describe('baseService', () => {
  beforeEach(() => {
    vi.mocked(fetchCSRFToken).mockResolvedValue('csrf-token');
    vi.stubGlobal('fetch', vi.fn());
  });

  it('401 でも旧 refresh 処理を挟まず 1 回だけリクエストする。', async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: false,
      status: 401,
      json: vi.fn(),
    } as never);

    await expect(
      baseService.request('http://localhost:8000/protected', {
        method: 'GET',
      }),
    ).rejects.toThrow('API error: 401');

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith(
      'http://localhost:8000/protected',
      expect.objectContaining({
        method: 'GET',
        credentials: 'include',
        headers: expect.objectContaining({
          'Content-Type': 'application/json',
          'X-CSRFTOKEN': 'csrf-token',
        }),
      }),
    );
  });

  it('session API へのリクエストも credentials include で送信する。', async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue({ firebase_uid: 'firebase-user-1' }),
    } as never);

    await baseService.request(API_ENDPOINTS.auth.sessionUser, {
      method: 'GET',
    });

    expect(fetch).toHaveBeenCalledWith(
      API_ENDPOINTS.auth.sessionUser,
      expect.objectContaining({
        method: 'GET',
        credentials: 'include',
      }),
    );
  });

  it('API エラー時に status と code を保持した例外を投げる。', async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: false,
      status: 403,
      json: vi.fn().mockResolvedValue({
        code: 'EMAIL_NOT_VERIFIED',
        detail: 'Email verification is required.',
      }),
    } as never);

    await expect(
      baseService.request(API_ENDPOINTS.auth.sessionLogin, {
        method: 'POST',
      }),
    ).rejects.toMatchObject({
      status: 403,
      code: 'EMAIL_NOT_VERIFIED',
      detail: 'Email verification is required.',
      message: 'API error: 403',
    });
  });
});
