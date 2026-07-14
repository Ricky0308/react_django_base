import { API_ENDPOINTS } from '../../config/api';
import { baseService } from './baseService';
import { getAuth, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { loginSuccess, logout as logoutAction } from '../../features/auth/authSlice';
import { store } from '../../store';
import { firebaseApp } from '../../lib/firebase';

interface LoginCredentials {
  email: string;
  password: string;
}

interface SignUpCredentials {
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

  signup: async (credentials: SignUpCredentials) => {
    return baseService.request(API_ENDPOINTS.auth.signup, {
      method: 'POST',
      body: JSON.stringify(credentials),
    });
  },

  refresh: async () => {
    try {
      const response = await fetch(API_ENDPOINTS.auth.refresh, {
        method: 'POST',
        credentials: 'include',
      });
      if (response.ok) {
        const userInfo = await authService.getUserInfo();
        store.dispatch(loginSuccess(userInfo));
      } else {
        store.dispatch(logoutAction());
      }
    } catch (error) {
      store.dispatch(logoutAction());
    }
  },

  passwordReset: async (email: string) => {
    return baseService.request(API_ENDPOINTS.auth.passwordReset, {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  passwordResetConfirm: async (uidb64: string, token: string, newPassword: string) => {
    return baseService.request(API_ENDPOINTS.auth.passwordResetConfirm, {
      method: 'POST',
      body: JSON.stringify({ uidb64, token, new_password: newPassword }),
    });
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

  activateUser: async (uidb64: string, token: string) => {
    return baseService.request(API_ENDPOINTS.auth.activateUser(uidb64, token), {
      method: 'GET',
    });
  },

  getUserInfo: async () => {
    const response = await baseService.request(API_ENDPOINTS.auth.userInfo, {
      method: 'GET',
    });
    return response;
  },

  deleteUser: async () => {
    try {
      await baseService.request(API_ENDPOINTS.auth.userDelete, {
        method: 'DELETE',
      });
      store.dispatch(logoutAction());
    } catch (error) {
      console.log(error);
      throw new Error('Failed to delete user');
    }
  },

  confirmEmailReset: async (uidb64: string, token: string) => {
    return baseService.request(API_ENDPOINTS.auth.resetEmailConfirm(uidb64, token), {
      method: 'GET',
    });
  },
};
