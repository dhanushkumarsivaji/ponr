import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { actionHandler } from './src/server/actions';
import { apiHandler } from './src/server/api';

/** Read-only evidence API, registered for both the dev server and `vite preview`. */
function ponrApi(): Plugin {
  return {
    name: 'ponr-readonly-api',
    configureServer(server) { server.middlewares.use(actionHandler); server.middlewares.use(apiHandler); },
    configurePreviewServer(server) {
      // CSP as a header (not a meta tag) so the dev server's inline React-refresh preamble is not blocked.
      server.middlewares.use((_req, res, next) => { res.setHeader('content-security-policy', "default-src 'self'; img-src 'self' data:; media-src 'self'; frame-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'"); next(); });
      server.middlewares.use(actionHandler);
      server.middlewares.use(apiHandler);
    },
  };
}

export default defineConfig({
  plugins: [react(), ponrApi()],
  root: 'src/web',
  build: { outDir: '../../dist', emptyOutDir: true },
  server: { host: '127.0.0.1', port: 5173, strictPort: false },
  preview: { host: '127.0.0.1', port: 4173 },
});
