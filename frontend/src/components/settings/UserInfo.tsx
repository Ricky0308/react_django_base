import React from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Button } from '@/components/ui/button';
import { authService } from '../../features/api/authService';
import { loginSuccess, logout } from '../../features/auth/authSlice';
import { RefreshCw } from 'lucide-react';
import type { AppDispatch, RootState } from '../../store';

const UserInfo: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const user = useSelector((state: RootState) => state.auth.user);

  const handleReload = async () => {
    try {
      const userInfo = await authService.getUserInfo();
      dispatch(loginSuccess(userInfo));
    } catch (error) {
      dispatch(logout());
      console.error('Failed to fetch user info:', error);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <h3 className="text-xl font-semibold">User Information</h3>
        <Button
          onClick={handleReload}
          className="ml-4 flex items-center gap-2 bg-blue-100 text-blue-700 hover:bg-blue-200 active:bg-blue-400 transition-colors duration-800 focus:outline-none"
        >
          <RefreshCw className="w-4 h-4" />
          Reload
        </Button>
      </div>
      <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-4">
        <p className="text-sm font-medium text-slate-700">Email</p>
        <p className="break-all text-sm text-slate-900">{user?.email || 'Unavailable'}</p>
        <p className="text-sm font-medium text-slate-700">Account ID</p>
        <p className="break-all text-sm text-slate-900">{user?.firebase_uid || 'Not authenticated'}</p>
        <p className="text-sm text-slate-500">
          Your account details are managed securely and are no longer stored in the application database.
        </p>
      </div>
    </div>
  );
};

export default UserInfo; 
