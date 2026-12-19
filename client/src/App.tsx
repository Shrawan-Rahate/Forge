import { useState } from 'react';
import { hasToken } from './services/api';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import RegisterPage from './pages/RegisterPage';

type View = 'login' | 'register' | 'dashboard';

function getInitialView(): View {
  return hasToken() ? 'dashboard' : 'login';
}

export default function App() {
  const [view, setView] = useState<View>(getInitialView);

  if (view === 'login') {
    return <LoginPage onLoginSuccess={() => setView('dashboard')} onRegisterClick={() => setView('register')} />;
  }

  if (view === 'register') {
    return <RegisterPage onRegisterSuccess={() => setView('dashboard')} onLoginClick={() => setView('login')} />;
  }

  return <DashboardPage onLogout={() => setView('login')} />;
}
