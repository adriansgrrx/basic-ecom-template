import { storeConfig } from '@tenant/store.config';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from '@/App';
import '@/index.css';
import { applyStoreTheme } from '@/lib/theme';

applyStoreTheme(storeConfig);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
