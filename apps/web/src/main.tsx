import '@fontsource-variable/inter';
import '@fontsource-variable/nunito';
import '@fontsource-variable/jetbrains-mono';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { Providers } from './providers';
import { createAppRouter } from './routes/router';
import './styles/app.css';
import './styles/print.css';
import { z } from 'zod';
import { tr } from 'zod/locales';

// G114 T1 — zod varsayılan mesajları Türkçe (invalid_type vb.); şemaların kendi
// mesajları önceliklidir.
z.config(tr());

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Providers>
      <RouterProvider router={createAppRouter()} />
    </Providers>
  </StrictMode>
);
