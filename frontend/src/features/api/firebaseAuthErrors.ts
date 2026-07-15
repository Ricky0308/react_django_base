type AuthFlow = 'login' | 'signup' | 'passwordReset' | 'emailChange' | 'verifyEmail';

const firebaseErrorMessages: Record<string, string> = {
  EMAIL_NOT_VERIFIED: 'Please verify your email address before continuing.',
  'auth/email-already-in-use': 'This email address is already in use.',
  'auth/invalid-email': 'Please enter a valid email address.',
  'auth/invalid-credential': 'Invalid email or password.',
  'auth/missing-email': 'Please enter a valid email address.',
  'auth/network-request-failed': 'Network error. Please try again.',
  'auth/requires-recent-login': 'Please sign in again before changing your email.',
  'auth/too-many-requests': 'Too many attempts. Please wait a moment and try again.',
  'auth/user-not-found': 'Invalid email or password.',
  'auth/user-token-expired': 'Please sign in again before changing your email.',
  'auth/weak-password': 'Password must be at least 6 characters long.',
  'auth/wrong-password': 'Invalid email or password.',
};

export const getFirebaseAuthErrorMessage = (error: unknown, flow: AuthFlow): string => {
  const defaultMessages: Record<AuthFlow, string> = {
    login: 'Invalid email or password.',
    signup: 'Failed to create your account.',
    passwordReset: 'Failed to send the reset email.',
    emailChange: 'Failed to start the email change process.',
    verifyEmail: 'Please verify your email address before continuing.',
  };

  const defaultMessage = defaultMessages[flow];

  if (error && typeof error === 'object' && 'code' in error && typeof error.code === 'string') {
    return firebaseErrorMessages[error.code] ?? defaultMessage;
  }

  if (error instanceof Error) {
    if (error.message === 'AUTH_CURRENT_USER_REQUIRED' || error.message === 'AUTH_CURRENT_USER_EMAIL_REQUIRED') {
      return 'Please sign in again before changing your email.';
    }

    if (error.message === 'API error: 429') {
      return 'Too many attempts. Please wait a moment and try again.';
    }

    if (flow === 'signup' && error.message === 'API error: 401') {
      return 'Failed to start a session after signup.';
    }
  }

  return defaultMessage;
};

export const isEmailVerificationRequiredError = (error: unknown): boolean => {
  return Boolean(
    error &&
    typeof error === 'object' &&
    'code' in error &&
    error.code === 'EMAIL_NOT_VERIFIED',
  );
};
