import { createRoot } from 'react-dom/client';
import { useEffect } from 'react';
import './index.css';
import '@arclogi/nepali-date-picker/styles.css';
import App from './App';
import { useIdleLogout } from './shared/hooks/useIdleLogout';

function Root() {
  useIdleLogout();
  return <App />;
}

createRoot(document.getElementById('root')!).render(
  // <StrictMode>
  <Root />
  // </StrictMode>,
);
