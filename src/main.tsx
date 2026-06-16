import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { DataProviderProvider } from '@/data/DataProviderContext';
import { App } from './App';
import '@/i18n/config';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DataProviderProvider>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </DataProviderProvider>
  </StrictMode>,
);
