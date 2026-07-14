import "./index.css";
import { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import Layout from './Layout';
import Login from './pages/Login';
import Logout from './pages/Logout';
import Signup from './pages/Signup';
import PasswordReset from './pages/PasswordReset';
import UserDelete from './pages/UserDelete';
import UserActivation from './pages/UserActivation';
import PasswordResetConfirm from './pages/PasswordResetConfirm';
import UserList from './pages/UserList';
import SamplePage from './pages/SamplePage';
import Profile from './pages/Profile';
import Settings from './pages/Settings';
import EmailResetConfirm from './pages/EmailResetConfirm';
import ProtectedPage from './pages/ProtectedPage';
import { restoreSession } from './features/auth/restoreSession';
import type { AppDispatch } from './store';

function App() {
  const dispatch = useDispatch<AppDispatch>();

  useEffect(() => {
    restoreSession(dispatch).catch(() => undefined);
  }, [dispatch]);

  return (
    <Router>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route path="login" element={<Login />} />
          <Route path="logout" element={<Logout />} />
          <Route path="signup" element={<Signup />} />
          <Route path="password-reset" element={<PasswordReset />} />
          <Route path="user-delete" element={<UserDelete />} />
          <Route path="user-activate/:uid/:token" element={<UserActivation />} />
          <Route path="password-reset-confirm/:uid/:token" element={<PasswordResetConfirm />} />
          <Route path="user-list" element={<UserList />} />
          <Route path="sample" element={<SamplePage />} />
          <Route path="profile" element={<Profile />} />
          <Route path="settings" element={<Settings />} />
          <Route path="reset-email-confirm/:uidb64/:token" element={<EmailResetConfirm />} />
          <Route path="protected" element={<ProtectedPage />} />
        </Route>
      </Routes>
    </Router>
  );
}

export default App;
