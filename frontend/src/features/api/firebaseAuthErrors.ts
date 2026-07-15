type AuthFlow = 'login' | 'signup';

const firebaseErrorMessages: Record<string, string> = {
  'auth/email-already-in-use': 'This email address is already in use.',
  'auth/invalid-email': 'Please enter a valid email address.',
  'auth/invalid-credential': 'Invalid email or password.',
  'auth/too-many-requests': 'Too many attempts. Please wait a moment and try again.',
  'auth/user-not-found': 'Invalid email or password.',
  'auth/weak-password': 'Password must be at least 6 characters long.',
  'auth/wrong-password': 'Invalid email or password.',
};

export const getFirebaseAuthErrorMessage = (error: unknown, flow: AuthFlow): string => {
  const defaultMessage =
    flow === 'signup' ? 'Failed to create your account.' : 'Invalid email or password.';

  if (error && typeof error === 'object' && 'code' in error && typeof error.code === 'string') {
    return firebaseErrorMessages[error.code] ?? defaultMessage;
  }

  if (error instanceof Error) {
    if (error.message === 'API error: 429') {
      return 'Too many attempts. Please wait a moment and try again.';
    }

    if (flow === 'signup' && error.message === 'API error: 401') {
      return 'Failed to start a session after signup.';
    }
  }

  return defaultMessage;
};
