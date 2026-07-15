import React, { useEffect, useMemo, useState } from 'react';
import { getAuth, onAuthStateChanged } from 'firebase/auth';

import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { authService } from '../../features/api/authService';
import { getFirebaseAuthErrorMessage } from '../../features/api/firebaseAuthErrors';
import { firebaseApp } from '../../lib/firebase';

const SecuritySettings: React.FC = () => {
  const auth = useMemo(() => getAuth(firebaseApp), []);
  const [currentEmail, setCurrentEmail] = useState(auth.currentUser?.email ?? '');

  const [resetEmail, setResetEmail] = useState(currentEmail);
  const [newEmail, setNewEmail] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [passwordResetError, setPasswordResetError] = useState('');
  const [passwordResetSuccess, setPasswordResetSuccess] = useState('');
  const [emailChangeError, setEmailChangeError] = useState('');
  const [emailChangeSuccess, setEmailChangeSuccess] = useState('');

  useEffect(() => {
    return onAuthStateChanged(auth, (user) => {
      setCurrentEmail(user?.email ?? '');
    });
  }, [auth]);

  useEffect(() => {
    if (!resetEmail && currentEmail) {
      setResetEmail(currentEmail);
    }
  }, [currentEmail, resetEmail]);

  const handlePasswordReset = async (event: React.FormEvent) => {
    event.preventDefault();
    setPasswordResetError('');
    setPasswordResetSuccess('');

    try {
      await authService.sendPasswordReset(resetEmail);
      setPasswordResetSuccess('If an account exists for this email, a reset link has been sent.');
    } catch (error) {
      setPasswordResetError(getFirebaseAuthErrorMessage(error, 'passwordReset'));
    }
  };

  const handleEmailChange = async (event: React.FormEvent) => {
    event.preventDefault();
    setEmailChangeError('');
    setEmailChangeSuccess('');

    if (currentEmail && newEmail === currentEmail) {
      setEmailChangeError('Please enter a different email address.');
      return;
    }

    try {
      await authService.requestEmailChange({
        newEmail,
        currentPassword,
      });
      setCurrentPassword('');
      setEmailChangeSuccess(
        'We sent a confirmation link to your new email address. Complete that step to finish the change.',
      );
    } catch (error) {
      setEmailChangeError(getFirebaseAuthErrorMessage(error, 'emailChange'));
    }
  };

  return (
    <div className="space-y-8">
      <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-6">
        <div>
          <h3 className="text-xl font-semibold">Password reset</h3>
          <p className="mt-1 text-sm text-slate-600">
            Send a password reset link to your email address.
          </p>
        </div>
        <form className="space-y-4" onSubmit={handlePasswordReset}>
          <div className="space-y-1.5">
            <Label htmlFor="security-reset-email">Email</Label>
            <Input
              id="security-reset-email"
              type="email"
              autoComplete="username"
              value={resetEmail}
              onChange={(event) => setResetEmail(event.target.value)}
              required
            />
          </div>
          <Button
            className="bg-blue-100 text-blue-700 hover:bg-blue-200 active:bg-blue-400 transition-colors duration-800 focus:outline-none"
            type="submit"
          >
            Send reset link
          </Button>
          {passwordResetError && (
            <Alert variant="destructive" className="text-sm">
              {passwordResetError}
            </Alert>
          )}
          {passwordResetSuccess && (
            <Alert className="text-sm">
              {passwordResetSuccess}
            </Alert>
          )}
        </form>
      </div>

      <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-6">
        <div>
          <h3 className="text-xl font-semibold">Email address</h3>
          <p className="mt-1 text-sm text-slate-600">
            Change your email address after confirming your password.
          </p>
        </div>
        {!currentEmail && (
          <Alert className="text-sm">
            Please sign in again before changing your email address.
          </Alert>
        )}
        <form className="space-y-4" onSubmit={handleEmailChange}>
          <div className="space-y-1.5">
            <Label htmlFor="security-current-email">Current email</Label>
            <Input
              id="security-current-email"
              type="email"
              value={currentEmail || 'Unavailable'}
              disabled
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="security-new-email">New email</Label>
            <Input
              id="security-new-email"
              type="email"
              autoComplete="email"
              value={newEmail}
              onChange={(event) => setNewEmail(event.target.value)}
              disabled={!currentEmail}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="security-current-password">Current password</Label>
            <Input
              id="security-current-password"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              disabled={!currentEmail}
              required
            />
          </div>
          <Button
            className="bg-blue-100 text-blue-700 hover:bg-blue-200 active:bg-blue-400 transition-colors duration-800 focus:outline-none"
            type="submit"
            disabled={!currentEmail}
          >
            Send confirmation email
          </Button>
          {emailChangeError && (
            <Alert variant="destructive" className="text-sm">
              {emailChangeError}
            </Alert>
          )}
          {emailChangeSuccess && (
            <Alert className="text-sm">
              {emailChangeSuccess}
            </Alert>
          )}
        </form>
      </div>
    </div>
  );
};

export default SecuritySettings;
