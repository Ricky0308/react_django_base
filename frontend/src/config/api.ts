export const API_BASE_URL = 'http://localhost:8000';

export const API_ENDPOINTS = {
  auth: {
    login: `${API_BASE_URL}/auth/session-login/`,
    sessionLogin: `${API_BASE_URL}/auth/session-login/`,
    logout: `${API_BASE_URL}/auth/session-logout/`,
    sessionLogout: `${API_BASE_URL}/auth/session-logout/`,
    userInfo: `${API_BASE_URL}/auth/session-user/`,
    sessionUser: `${API_BASE_URL}/auth/session-user/`,
  },
  csrf: {
    get: `${API_BASE_URL}/csrf/`,
  },
  user: {
    // From AuthUserViewSet
    list: `${API_BASE_URL}/auth/user/`,
    detail: (userId: string) => `${API_BASE_URL}/auth/user/${userId}/`,
    update: (userId: string) => `${API_BASE_URL}/auth/user/${userId}/`,
  },
  profile: {
    hello: `${API_BASE_URL}/profile/hello/`,
    // Add other profile endpoints
  },
  // Add other API endpoint categories
}; 
