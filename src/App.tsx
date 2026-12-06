import { useEffect } from 'react';
import { ConfigProvider } from 'antd';
import { RouterProvider } from 'react-router-dom';
import { router } from '@/routes/AppRoutes';
import { ThemeProvider } from '@/context/ThemeProvider';
import { useTheme } from '@/context/ThemeContext';
import { clearAllSessions } from '@/auth/services/auth-session';

const CLIENT_CODE_KEY = 'client_code';

const AppContent = () => {
  const { antdTheme } = useTheme();

  useEffect(() => {
    const currentCode = String(import.meta.env.VITE_CLIENT_CODE ?? '').trim().toUpperCase();
    const storedCode = localStorage.getItem(CLIENT_CODE_KEY);
    if (storedCode && storedCode !== currentCode) {
      clearAllSessions();
      if (currentCode) localStorage.setItem(CLIENT_CODE_KEY, currentCode);
      window.location.replace('/login');
      return;
    }
    if (currentCode) localStorage.setItem(CLIENT_CODE_KEY, currentCode);
  }, []);

  return (
    <ConfigProvider theme={antdTheme}>
      <RouterProvider router={router} />
    </ConfigProvider>
  );
};

const App = () => {
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
};

export default App;

