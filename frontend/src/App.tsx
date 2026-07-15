import "./index.css";
import { useEffect } from 'react';
import { BrowserRouter as Router, Navigate, Routes, Route } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import Layout from './Layout';
import Login from './pages/Login';
import Signup from './pages/Signup';
import ForgotPassword from './pages/ForgotPassword';
import VerifyEmail from './pages/VerifyEmail';
import Logout from './pages/Logout';
import UserList from './pages/UserList';
import SamplePage from './pages/SamplePage';
import Profile from './pages/Profile';
import Settings from './pages/Settings';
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
          <Route index element={<Navigate replace to="/login" />} />
          <Route path="login" element={<Login />} />
          <Route path="signup" element={<Signup />} />
          <Route path="forgot-password" element={<ForgotPassword />} />
          <Route path="verify-email" element={<VerifyEmail />} />
          <Route path="logout" element={<Logout />} />
          <Route path="user-list" element={<UserList />} />
          <Route path="sample" element={<SamplePage />} />
          <Route path="profile" element={<Profile />} />
          <Route path="settings" element={<Settings />} />
          <Route path="protected" element={<ProtectedPage />} />
        </Route>
      </Routes>
    </Router>
  );
}

export default App;
