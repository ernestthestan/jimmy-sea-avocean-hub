import express from 'express';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import {
  runOwnerScheduleScan,
  runServerTranslate,
  type FirebaseAppletConfig,
} from './src/server/scheduleScannerCore.ts';

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '1mb' }));

// Load Firebase applet config once for server-side Owner verification against Firestore
let firebaseAppletConfig: FirebaseAppletConfig = {};
try {
  const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    firebaseAppletConfig = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as FirebaseAppletConfig;
  }
} catch (cfgErr) {
  console.warn('Could not load firebase-applet-config.json on server:', cfgErr);
}

// Server-side Gemini AI Translation Route
app.post('/api/translate', async (req, res) => {
  const result = await runServerTranslate(req.body || {}, process.env.GEMINI_API_KEY);
  return res.status(result.status).json(result.payload);
});

// Owner-Only Server-side Schedule Scanner using Gemini Google Search Grounding + X/Instagram Hydration
app.post('/api/owner/scan-schedules', async (req, res) => {
  const clientIp =
    (typeof req.headers['x-forwarded-for'] === 'string'
      ? req.headers['x-forwarded-for'].split(',')[0].trim()
      : req.ip) || 'unknown';
  const result = await runOwnerScheduleScan(req.body || {}, {
    apiKey: process.env.GEMINI_API_KEY,
    firebaseConfig: firebaseAppletConfig,
    clientIp,
  });
  return res.status(result.status).json(result.payload);
});

// Security & Anti-cache middleware for mobile browsers (Samsung Internet / Chrome)
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-XSS-Protection', '1; mode=block');

  if (
    req.path === '/' ||
    req.path.endsWith('.html') ||
    req.path.endsWith('.json') ||
    req.path.endsWith('.tsx') ||
    req.path.endsWith('.ts') ||
    req.path.endsWith('.jsx') ||
    req.path.endsWith('.js') ||
    req.path.includes('/src/') ||
    req.path.includes('/@vite/')
  ) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('Surrogate-Control', 'no-store');
  }
  next();
});

// App version endpoint for cross-device sync diagnostics
const BUILD_TIMESTAMP = Date.now().toString();
app.get('/api/version', (_req, res) => {
  res.json({ version: BUILD_TIMESTAMP, updated: new Date().toISOString() });
});

// Serve public static assets (including og-image.png, favicon, manifests)
app.use(express.static('public'));

// Vite middleware in dev or static files in production
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static('dist', {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.html') || filePath.endsWith('.json')) {
          res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
          res.setHeader('Pragma', 'no-cache');
          res.setHeader('Expires', '0');
        }
      },
    }));
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.sendFile('dist/index.html', { root: '.' });
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
