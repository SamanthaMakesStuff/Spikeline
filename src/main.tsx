import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import { App } from './app/App';
import { BETA } from './config';
import { installErrorBuffer } from './beta/errors';
import './design/index.css';

if (BETA) {
  document.documentElement.dataset.beta = 'on';
  installErrorBuffer();
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
);
