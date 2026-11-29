import { useEffect } from 'react';
import { logout } from '@/auth/services/login.service';
import { isAuthenticated } from '@/auth/services/auth-session';

const IDLE_MS = 18 * 60 * 1000; // 18 min (within 15-20 range)

export function useIdleLogout() {
  useEffect(() => {
    if (!isAuthenticated()) return;
    let timer: ReturnType<typeof setTimeout>;
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        logout();
        window.location.replace('/login');
      }, IDLE_MS);
    };
    const events = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];
    events.forEach((e) => window.addEventListener(e, reset));
    reset();
    return () => {
      clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, reset));
    };
  }, []);
}
