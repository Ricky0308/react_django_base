import { API_ENDPOINTS } from '../../config/api';
import { baseService } from './baseService';
import {
  createUserWithEmailAndPassword,
  getAuth,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { loginSuccess, logout as logoutAction } from '../../features/auth/authSlice';
import { store } from '../../store';
import { firebaseApp } from '../../lib/firebase';
import type { AuthUser } from '../auth/authSlice';

interface LoginCredentials {
  email: string;
  password: string;
}

interface SignupCredentials {
  email: string;
  password: string;
}

const requestSessionLogin = async (idToken: string) => {
  await baseService.request(API_ENDPOINTS.auth.login, {
    method: 'POST',
    body: JSON.stringify({ id_token: idToken }),
  });
};

const requestUserInfo = async (): Promise<AuthUser> => {
  const response = await baseService.request(API_ENDPOINTS.auth.userInfo, {
    method: 'GET',
  });
  return response as AuthUser;
};

const establishAuthenticatedSession = async (idToken: string): Promise<AuthUser> => {
  await requestSessionLogin(idToken);
  const userInfo = await requestUserInfo();
  store.dispatch(loginSuccess(userInfo));
  return userInfo;
};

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
      return establishAuthenticatedSession(idToken);
    } catch (error) {
      await signOut(auth).catch(() => undefined);
      store.dispatch(logoutAction());
      throw error;
    }
  },

  signup: async (credentials: SignupCredentials) => {
    const auth = getAuth(firebaseApp);

    try {
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        credentials.email,
        credentials.password,
      );
      await sendEmailVerification(userCredential.user).catch(() => undefined);
      const idToken = await userCredential.user.getIdToken();
      return establishAuthenticatedSession(idToken);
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
    return requestUserInfo();
  },
};
