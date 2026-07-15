import { fetchCSRFToken } from './csrfTokenManager';
import { MESSAGES } from '../../utils/messages';

export class ApiError extends Error {
  status: number;
  code?: string;
  detail?: string;

  constructor(status: number, code?: string, detail?: string) {
    super(MESSAGES.general.apiError(status));
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.detail = detail;
  }
}

export const baseService = {
  headers: {
    'Content-Type': 'application/json',
  },

  async request(url: string, options: RequestInit = {}) {
    const csrfToken = await fetchCSRFToken();
    const headers = {
      ...this.headers,
      'X-CSRFTOKEN': csrfToken || '',
      // 'X-CSRFTOKEN': '1234567890',
      ...options.headers,
    };

    let response = await fetch(url, {
      ...options,
      headers,
      credentials: 'include',
    });

    return this.handleResponse(response);
  },

  handleResponse: async (response: Response) => {
    if (!response.ok) {
      let payload: { code?: string; detail?: string } | null = null;

      try {
        payload = await response.json();
      } catch {
        payload = null;
      }

      throw new ApiError(response.status, payload?.code, payload?.detail);
    }

    if (response.status === 204) {
      return null;
    }

    return response.json();
  },
}; 
