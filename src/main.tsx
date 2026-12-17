import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { DataProviderProvider } from '@/data/DataProviderContext';
import { AiProviderProvider } from '@/ai/AiProviderContext';
import { App } from './App';
import '@/i18n/config';
import './index.css';

// Honour Vite's base path so routing works under a project sub-path (e.g.
// GitHub Pages at /<repo>/). BASE_URL is '/' for root/custom-domain deploys.
const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || '/';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DataProviderProvider>
      <AiProviderProvider>
        <BrowserRouter basename={basename}>
          <App />
        </BrowserRouter>
      </AiProviderProvider>
    </DataProviderProvider>
  </StrictMode>,
);
