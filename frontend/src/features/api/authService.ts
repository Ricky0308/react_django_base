import { API_ENDPOINTS } from '../../config/api';
import { baseService } from './baseService';
import { getAuth, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { loginSuccess, logout as logoutAction } from '../../features/auth/authSlice';
import { store } from '../../store';
import { firebaseApp } from '../../lib/firebase';
import type { AuthUser } from '../auth/authSlice';

interface LoginCredentials {
  email: string;
  password: string;
}

export const authService = {
  login: async (credentials: LoginCredentials) => {
    const auth = getAuth(firebaseApp);

    try {
      const userCredential = await signInWithEmailAndPassword(
        auth,
        credentials.email,
        credentials.password,
      );
      const idToken = await userCredential.user.getIdToken();

      await baseService.request(API_ENDPOINTS.auth.login, {
        method: 'POST',
        body: JSON.stringify({ id_token: idToken }),
      });

      const userInfo = await authService.getUserInfo();
      store.dispatch(loginSuccess(userInfo));
      return userInfo;
    } catch (error) {
      await signOut(auth).catch(() => undefined);
      store.dispatch(logoutAction());
      throw error;
    }
  },

  logout: async () => {
    const auth = getAuth(firebaseApp);
    let requestError: unknown = null;

    try {
      await baseService.request(API_ENDPOINTS.auth.logout, {
        method: 'POST',
      });
    } catch (error) {
      requestError = error;
    } finally {
      try {
        await signOut(auth);
      } finally {
        store.dispatch(logoutAction());
      }
    }

    if (requestError) {
      throw requestError;
    }
  },

  getUserInfo: async (): Promise<AuthUser> => {
    const response = await baseService.request(API_ENDPOINTS.auth.userInfo, {
      method: 'GET',
    });
    return response as AuthUser;
  },
};
