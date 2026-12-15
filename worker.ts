import firebaseConfig from './firebase-applet-config.json';
import {
  runOwnerScheduleScan,
  runServerTranslate,
  type FirebaseAppletConfig,
} from './src/server/scheduleScannerCore.ts';

interface WorkerAssetsBinding {
  fetch(request: Request): Promise<Response>;
}

interface WorkerEnv {
  GEMINI_API_KEY?: string;
  ASSETS: WorkerAssetsBinding;
}

const BUILD_TIMESTAMP = Date.now().toString();

function jsonResponse(payload: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    const pathname = url.pathname;

    if (pathname === '/api/version' && request.method === 'GET') {
      return jsonResponse({
        version: BUILD_TIMESTAMP,
        updated: new Date().toISOString(),
      });
    }

    if (pathname === '/api/translate') {
      if (request.method !== 'POST') {
        return jsonResponse({ error: 'Method not allowed' }, 405);
      }
      const body = (await request.json().catch(() => ({}))) as Record<string, any>;
      const result = await runServerTranslate(body, env.GEMINI_API_KEY);
      return jsonResponse(result.payload, result.status);
    }

    if (pathname === '/api/owner/scan-schedules') {
      if (request.method !== 'POST') {
        return jsonResponse({ error: 'Method not allowed' }, 405);
      }
      const body = (await request.json().catch(() => ({}))) as Record<string, any>;
      const clientIp =
        request.headers.get('cf-connecting-ip') ||
        (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() ||
        'unknown';
      const result = await runOwnerScheduleScan(body, {
        apiKey: env.GEMINI_API_KEY,
        firebaseConfig: firebaseConfig as FirebaseAppletConfig,
        clientIp,
        missingKeyHint:
          'GEMINI_API_KEY is not set in Cloudflare Workers yet. Add GEMINI_API_KEY under Workers & Pages > Settings > Variables and Secrets, or run the scan from your AI Studio app URL.',
      });
      return jsonResponse(result.payload, result.status);
    }

    return env.ASSETS.fetch(request);
  },
};
