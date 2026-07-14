import type { AppDispatch } from '../../store';
import { authService } from '../api/authService';
import { authCheckStarted, loginSuccess, logout } from './authSlice';

export const restoreSession = async (dispatch: AppDispatch) => {
  dispatch(authCheckStarted());

  try {
    const userInfo = await authService.getUserInfo();
    dispatch(loginSuccess(userInfo));
    return userInfo;
  } catch (error) {
    dispatch(logout());
    throw error;
  }
};
