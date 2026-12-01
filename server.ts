import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { handleContactRequest } from './api/_lib/contactHandler.ts';
import { handleAdminRequest } from './api/_lib/adminAuth.ts';
import { seedInitialVersionsIfEmpty } from './api/_lib/versionEngine.ts';
import { handleChatRequest } from './api/_lib/chatApi.ts';

dotenv.config({ path: '.env.local' });
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const port = process.env.PORT || 3000;
  const isDev = process.env.NODE_ENV !== 'production';

  app.use(express.json({ limit: '15mb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (!isDev) {
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'self'; script-src 'self' https://challenges.cloudflare.com https://cdn.jsdelivr.net https://va.vercel-scripts.com blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net; font-src 'self' https://fonts.gstatic.com https://cdn.jsdelivr.net data:; img-src 'self' data: blob: https:; connect-src 'self' https://challenges.cloudflare.com https://cdn.jsdelivr.net https://vitals.vercel-insights.com; frame-src 'self' https://challenges.cloudflare.com; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'self'; form-action 'self'",
      );
    }
    next();
  });

  const adminRoute = async (req: express.Request, res: express.Response) => {
    try {
      const protocol = typeof req.headers['x-forwarded-proto'] === 'string'
        ? req.headers['x-forwarded-proto'].split(',')[0].trim()
        : 'http';
      const host = (typeof req.headers['x-forwarded-host'] === 'string'
        ? req.headers['x-forwarded-host'].split(',')[0].trim()
        : '') || req.get('host') || `localhost:${port}`;
      const headers = new Headers();
      Object.entries(req.headers).forEach(([key, value]) => {
        if (typeof value === 'string') headers.set(key, value);
        if (Array.isArray(value)) headers.set(key, value.join(', '));
      });
      const body = req.method === 'GET' || req.method === 'HEAD'
        ? undefined
        : JSON.stringify(req.body ?? {});
      const result = await handleAdminRequest(
        new Request(`${protocol}://${host}${req.originalUrl}`, {
          method: req.method,
          headers,
          body,
        }),
      );
      res.status(result.status);
      const setCookies = result.headers.getSetCookie?.() || [];
      result.headers.forEach((value, key) => {
        if (key !== 'set-cookie') res.setHeader(key, value);
      });
      if (setCookies.length > 0) res.setHeader('Set-Cookie', setCookies);
      res.send(await result.text());
    } catch (error) {
      console.error('Error handling admin endpoint:', error);
      res.status(503).json({ error: 'Admin service unavailable.' });
    }
  };

  app.get('/api/auth/google/start', adminRoute);
  app.get('/api/auth/google/callback', adminRoute);
  app.get('/api/auth/session', adminRoute);
  app.post('/api/auth/logout', adminRoute);
  app.get('/api/admin/data', adminRoute);
  app.put('/api/admin/data', adminRoute);
  app.all('/api/admin/*', adminRoute);
  app.all('/api/admin', adminRoute);
  app.all('/api/mcp', adminRoute);

  const bridgeWebHandler = async (
    req: express.Request,
    res: express.Response,
    handler: (request: Request) => Promise<Response>,
    failureBody: Record<string, unknown>,
  ) => {
    try {
      const protocol = typeof req.headers['x-forwarded-proto'] === 'string'
        ? req.headers['x-forwarded-proto'].split(',')[0].trim()
        : 'http';
      const host = (typeof req.headers['x-forwarded-host'] === 'string'
        ? req.headers['x-forwarded-host'].split(',')[0].trim()
        : '') || req.get('host') || `localhost:${port}`;
      const headers = new Headers();
      Object.entries(req.headers).forEach(([key, value]) => {
        if (typeof value === 'string') headers.set(key, value);
        if (Array.isArray(value)) headers.set(key, value.join(', '));
      });
      const body =
        req.method === 'GET' || req.method === 'HEAD'
          ? undefined
          : JSON.stringify(req.body ?? {});
      const result = await handler(
        new Request(`${protocol}://${host}${req.originalUrl}`, {
          method: req.method,
          headers,
          body,
        }),
      );
      res.status(result.status);
      const setCookies = result.headers.getSetCookie?.() || [];
      result.headers.forEach((value, key) => {
        if (key !== 'set-cookie') res.setHeader(key, value);
      });
      if (setCookies.length > 0) res.setHeader('Set-Cookie', setCookies);
      res.send(await result.text());
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Internal Server Error';
      console.error(`Error handling ${req.originalUrl}:`, err);
      res.status(500).json({ ...failureBody, error: errorMessage });
    }
  };

  // Grounded LLM Chatbot API Endpoint (GET restores persisted session messages, POST handles queries)
  app.all('/api/chat', (req, res) => bridgeWebHandler(req, res, handleChatRequest, {}));

  // Contact Inquiry & Protected Direct Channel Endpoint
  app.post('/api/contact', (req, res) => bridgeWebHandler(req, res, handleContactRequest, { ok: false }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      hasGeminiKey: !!process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY',
      resumeMode: 'in-context-markdown',
      geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
      time: new Date().toISOString()
    });
  });

  if (isDev) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Serve static assets from dist
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get(['/', '/index.html', '/admin', '/privacy', '/terms'], (_req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
    app.get('*', (_req, res) => {
      res.status(404).sendFile(path.join(__dirname, 'dist', '404.html'));
    });
  }

  app.listen(port, () => {
    process.stdout.write(`Server listening on port ${port} (${isDev ? 'development' : 'production'})\n`);
    seedInitialVersionsIfEmpty().catch((err) => {
      console.warn('Initial version seeding warning:', err);
    });
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
