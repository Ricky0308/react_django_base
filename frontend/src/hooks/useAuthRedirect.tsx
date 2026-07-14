import { useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import type { AppDispatch, RootState } from '../store';
import { restoreSession } from '../features/auth/restoreSession';

const useAuthRedirect = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();
  const user = useSelector((state: RootState) => state.auth.user);
  const status = useSelector((state: RootState) => state.auth.status);

  useEffect(() => {
    if (!user && status === 'idle') {
      restoreSession(dispatch).catch(() => undefined);
      return;
    }

    if (status === 'unauthenticated') {
      navigate('/login');
    }
  }, [dispatch, navigate, status, user]);
};

export default useAuthRedirect;
