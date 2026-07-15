import { API_ENDPOINTS } from '../../config/api';
import { baseService } from './baseService';
import {
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  getAuth,
  getIdToken,
  reauthenticateWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  verifyBeforeUpdateEmail,
} from 'firebase/auth';
import { loginSuccess, logout as logoutAction } from '../../features/auth/authSlice';
import { store } from '../../store';
import { firebaseApp } from '../../lib/firebase';
import type { AuthUser } from '../auth/authSlice';
import { isEmailVerificationRequiredError } from './firebaseAuthErrors';

interface LoginCredentials {
  email: string;
  password: string;
}

interface SignupCredentials {
  email: string;
  password: string;
}

interface EmailChangeRequest {
  newEmail: string;
  currentPassword: string;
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
      if (isEmailVerificationRequiredError(error)) {
        store.dispatch(logoutAction());
        throw error;
      }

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
      if (isEmailVerificationRequiredError(error)) {
        store.dispatch(logoutAction());
        throw error;
      }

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

  sendPasswordReset: async (email: string) => {
    const auth = getAuth(firebaseApp);
    await sendPasswordResetEmail(auth, email);
  },

  requestEmailChange: async ({ newEmail, currentPassword }: EmailChangeRequest) => {
    const auth = getAuth(firebaseApp);
    const currentUser = auth.currentUser;

    if (!currentUser) {
      throw new Error('AUTH_CURRENT_USER_REQUIRED');
    }

    if (!currentUser.email) {
      throw new Error('AUTH_CURRENT_USER_EMAIL_REQUIRED');
    }

    const credential = EmailAuthProvider.credential(currentUser.email, currentPassword);
    await reauthenticateWithCredential(currentUser, credential);
    await verifyBeforeUpdateEmail(currentUser, newEmail);
  },

  resendEmailVerification: async () => {
    const auth = getAuth(firebaseApp);
    const currentUser = auth.currentUser;

    if (!currentUser) {
      throw new Error('AUTH_CURRENT_USER_REQUIRED');
    }

    await sendEmailVerification(currentUser);
  },

  completeVerifiedEmailLogin: async (): Promise<AuthUser> => {
    const auth = getAuth(firebaseApp);
    const currentUser = auth.currentUser;

    if (!currentUser) {
      throw new Error('AUTH_CURRENT_USER_REQUIRED');
    }

    await currentUser.reload();
    const refreshedUser = auth.currentUser;

    if (!refreshedUser?.emailVerified) {
      throw { code: 'EMAIL_NOT_VERIFIED' };
    }

    const idToken = await getIdToken(refreshedUser, true);
    return establishAuthenticatedSession(idToken);
  },
};
