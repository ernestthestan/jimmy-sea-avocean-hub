import express from 'express';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import dotenv from 'dotenv';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '1mb' }));

// Load Firebase applet config once for server-side Owner verification against Firestore
interface FirebaseAppletConfig {
  projectId?: string;
  apiKey?: string;
  firestoreDatabaseId?: string;
}

let firebaseAppletConfig: FirebaseAppletConfig = {};
try {
  const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    firebaseAppletConfig = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as FirebaseAppletConfig;
  }
} catch (cfgErr) {
  console.warn('Could not load firebase-applet-config.json on server:', cfgErr);
}

// Timing-safe SHA-256 string comparison (prevents length/timing leaks)
function safeEqualSecret(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

// Verify Owner credentials directly against Firestore admin_accounts collection
async function verifyOwnerAccountServerSide(
  rawEmail: unknown,
  rawPassword: unknown
): Promise<{ ok: boolean; reason?: string }> {
  if (typeof rawEmail !== 'string' || typeof rawPassword !== 'string') {
    return { ok: false, reason: 'Owner credentials are required.' };
  }
  const email = rawEmail.trim().toLowerCase();
  const password = rawPassword.trim();
  if (!email || email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, reason: 'Invalid owner account email.' };
  }
  if (!password || password.length > 200) {
    return { ok: false, reason: 'Invalid owner session credentials.' };
  }

  const { projectId, apiKey, firestoreDatabaseId } = firebaseAppletConfig;
  if (!projectId || !apiKey) {
    return { ok: false, reason: 'Server Firebase configuration unavailable.' };
  }

  const dbId = firestoreDatabaseId || '(default)';
  const docUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(dbId)}/documents/admin_accounts/${encodeURIComponent(email)}?key=${encodeURIComponent(apiKey)}`;

  try {
    const resp = await fetch(docUrl, { method: 'GET' });
    if (!resp.ok) {
      return { ok: false, reason: 'Owner account could not be verified.' };
    }
    const docData = (await resp.json()) as {
      fields?: {
        role?: { stringValue?: string };
        password?: { stringValue?: string };
      };
    };
    const role = docData?.fields?.role?.stringValue || '';
    const storedPassword = docData?.fields?.password?.stringValue || '';
    if (role !== 'owner' || !storedPassword) {
      return { ok: false, reason: 'Only the Hub Owner can run automatic schedule scans.' };
    }
    if (!safeEqualSecret(password, storedPassword)) {
      return { ok: false, reason: 'Owner session verification failed. Please sign in again.' };
    }
    return { ok: true };
  } catch (err) {
    console.error('Owner verification lookup error:', err);
    return { ok: false, reason: 'Could not reach Firestore to verify Owner permissions.' };
  }
}

// Per-IP rate limiter for Owner schedule scanner (max 8 scans per 10 minutes)
const SCAN_RATE_WINDOW_MS = 10 * 60 * 1000;
const SCAN_RATE_MAX_REQUESTS = 8;
const scanRateLimiter = new Map<string, number[]>();

function checkScanRateLimit(clientKey: string): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const timestamps = (scanRateLimiter.get(clientKey) || []).filter((ts) => now - ts < SCAN_RATE_WINDOW_MS);
  if (timestamps.length >= SCAN_RATE_MAX_REQUESTS) {
    const oldest = timestamps[0];
    const retryAfterSec = Math.max(1, Math.ceil((SCAN_RATE_WINDOW_MS - (now - oldest)) / 1000));
    scanRateLimiter.set(clientKey, timestamps);
    return { allowed: false, retryAfterSec };
  }
  timestamps.push(now);
  scanRateLimiter.set(clientKey, timestamps);

  // Periodic cleanup so map does not grow unbounded
  if (scanRateLimiter.size > 200) {
    for (const [k, arr] of scanRateLimiter.entries()) {
      const fresh = arr.filter((ts) => now - ts < SCAN_RATE_WINDOW_MS);
      if (fresh.length === 0) scanRateLimiter.delete(k);
      else scanRateLimiter.set(k, fresh);
    }
  }
  return { allowed: true };
}

function sanitizeHttpUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

function getBangkokTodayKey(): string {
  const bkkMs = Date.now() + 7 * 60 * 60 * 1000;
  const d = new Date(bkkMs);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDaysToDateKey(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

function extractJsonObject(rawText: string): any | null {
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

const VALID_SCAN_CATEGORIES = new Set([
  'Event',
  'Fan Meeting',
  'Live',
  'Series',
  'Concert',
  'Brand Event',
  'TV Show',
  'Release',
]);

const VALID_SCAN_MEMBERS = new Set(['jimmy', 'sea', 'avocean']);

// Server-side Gemini AI Translation Route
app.post('/api/translate', async (req, res) => {
  try {
    const { text, lines, targetLang, targetLangName } = req.body;

    if ((!text || typeof text !== 'string') && (!Array.isArray(lines) || lines.length === 0)) {
      return res.status(400).json({ error: 'Text string or lines array is required' });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(503).json({ error: 'GEMINI_API_KEY not configured on server' });
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    // Preferred deterministic mode: translate an array of non-empty lines while client owns 100% of line breaks & spacing
    if (Array.isArray(lines) && lines.length > 0) {
      const sanitizedLines = lines.map((l: unknown) => (typeof l === 'string' ? l : String(l ?? '')));
      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: `You are an expert bilingual translator for Thai entertainment, GMMTV celebrity fandom, and international fan club events.
Translate each item in the input JSON string array into ${targetLangName || targetLang}, using the full array as shared context (for dates like Thai Buddhist year 69 = 2026, pronouns, and venue names).
CRITICAL RULES:
1. Return a JSON array of strings with the EXACT SAME number of items (${sanitizedLines.length}) in the exact same order.
2. Preserve artist names (such as Jimmy, Sea, Avocean, GMMTV), venue names, dates, and times accurately.
3. Preserve all placeholder tokens (such as __AVO_URL_0__), hashtags, social handles, emojis, and internal spacing around them EXACTLY without removing spaces or merging items.
4. Do NOT add or remove items, and do NOT include newlines inside an array item.
5. Make the translation natural, clear, and friendly for international fans.

Input lines JSON:
${JSON.stringify(sanitizedLines)}`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
      });

      const rawJson = response.text?.trim() || '';
      try {
        const parsed = JSON.parse(rawJson);
        if (Array.isArray(parsed) && parsed.length === sanitizedLines.length) {
          return res.json({
            lines: parsed.map((item: unknown) => (typeof item === 'string' ? item : String(item ?? ''))),
          });
        }
      } catch {
        // Fall through to single-text mode if JSON parse fails
      }
      if (!text || typeof text !== 'string') {
        return res.status(502).json({ error: 'Structured translation count mismatch' });
      }
    }

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: `You are an expert bilingual translator for Thai entertainment, GMMTV celebrity fandom, and international fan club events.
Translate the following event notice/description into ${targetLangName || targetLang}.
Preserve artist names (such as Jimmy, Sea, Avocean, GMMTV), venue names, dates, and times accurately.
CRITICAL FORMATTING: Preserve ALL formatting and spacing EXACTLY as in the source text:
- Keep the exact same number of line breaks and blank lines (e.g. double newlines / empty lines between paragraphs).
- Keep all leading indentation, spaces after bullet points (-, •, numbers), and spaces around emojis, hashtags, and placeholder tokens like __AVO_URL_0__.
CRITICAL: Preserve all URLs, placeholder tokens (such as __AVO_URL_0__), registration links, web links, hashtags, and social handles EXACTLY as they appear without shortening, modifying, or removing adjacent spaces.
Make the translation natural, clear, and friendly for international fans.
Output ONLY the translated text, without commentary, markdown code fences, or explanations.

Text:
${text}`,
    });

    const translation = response.text?.replace(/^\r?\n+|\r?\n+$/g, '') || '';
    return res.json({ translation });
  } catch (error: any) {
    console.error('Server translation error:', error);
    return res.status(500).json({
      error: error?.message || 'Failed to translate description',
    });
  }
});

// Strictly validate a public http/https URL (blocks localhost, private IPs, and non-HTTP schemes)
function sanitizePublicWebUrl(raw: unknown): string {
  const safe = sanitizeHttpUrl(raw);
  if (!safe) return '';
  try {
    const parsed = new URL(safe);
    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host === 'localhost' ||
      host === '0.0.0.0' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host.startsWith('127.') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      host.includes(':') || // IPv6 literal
      /^\d{1,3}(\.\d{1,3}){3}$/.test(host) // raw IPv4 literal
    ) {
      return '';
    }
    return parsed.toString();
  } catch {
    return '';
  }
}

interface HydratedSocialThread {
  sourceUrl: string;
  platform: 'x' | 'instagram';
  authorHandle: string;
  parts: Array<{
    url: string;
    text: string;
    photos: string[];
  }>;
  allPhotos: string[];
  combinedText: string;
  resolvedLinks?: Array<{ shortUrl: string; resolvedUrl: string }>;
}

const X_STATUS_URL_REGEX =
  /^https?:\/\/(?:www\.|mobile\.)?(?:x|twitter|fxtwitter|vxtwitter|fixupx)\.com\/([A-Za-z0-9_]{1,30})\/status\/(\d{5,25})(?:[/?#].*)?$/i;

const INSTAGRAM_POST_URL_REGEX =
  /^https?:\/\/(?:www\.|m\.)?instagram\.com\/(?:[A-Za-z0-9._]{1,30}\/)?(?:p|reel|tv)\/([A-Za-z0-9_-]{5,30})(?:[/?#].*)?$/i;

const ALLOWLISTED_SHORTENER_HOSTS = new Set([
  'tinyurl.com',
  'www.tinyurl.com',
  'bit.ly',
  'vt.tiktok.com',
  'vm.tiktok.com',
  't.co',
  'lin.ee',
  'rb.gy',
  'shorturl.at',
]);

function extractXStatusId(url: string): string | null {
  const match = url.trim().match(X_STATUS_URL_REGEX);
  return match ? match[2] : null;
}

function extractInstagramShortcode(url: string): string | null {
  const match = url.trim().match(INSTAGRAM_POST_URL_REGEX);
  return match ? match[1] : null;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#039;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');
}

// Safely resolve known public URL shorteners (e.g. tinyurl.com -> tiktok.com/@brand) via manual redirect inspection
async function resolveAllowlistedShortLink(rawShortUrl: string): Promise<string | null> {
  const safe = sanitizePublicWebUrl(rawShortUrl);
  if (!safe) return null;
  try {
    const parsed = new URL(safe);
    if (!ALLOWLISTED_SHORTENER_HOSTS.has(parsed.hostname.toLowerCase())) {
      return null;
    }
    const resp = await fetch(parsed.toString(), {
      method: 'GET',
      redirect: 'manual',
      headers: { 'User-Agent': 'aistudio-build' },
      signal: AbortSignal.timeout(3500),
    });
    const loc = resp.headers.get('location');
    if (!loc) return null;
    let candidate = sanitizePublicWebUrl(loc);
    if (!candidate) return null;
    // Unwrap common redirector query param (e.g., redirect.viglink.com?u=https%3A%2F%2Fwww.tiktok.com%2F%40...)
    try {
      const locUrl = new URL(candidate);
      const wrappedU = locUrl.searchParams.get('u') || locUrl.searchParams.get('url');
      if (wrappedU) {
        const unwrapped = sanitizePublicWebUrl(wrappedU);
        if (unwrapped) {
          const cleanDest = new URL(unwrapped);
          for (const key of [...cleanDest.searchParams.keys()]) {
            if (/^utm_/i.test(key)) cleanDest.searchParams.delete(key);
          }
          candidate = cleanDest.toString();
        }
      }
    } catch {
      // Keep direct redirect location
    }
    return candidate;
  } catch {
    return null;
  }
}

function daysBetweenDateKeys(a: string, b: string): number {
  const [ay, am, ad] = a.split('-').map(Number);
  const [by, bm, bd] = b.split('-').map(Number);
  const msA = Date.UTC(ay, am - 1, ad);
  const msB = Date.UTC(by, bm - 1, bd);
  return Math.abs(Math.round((msA - msB) / (24 * 60 * 60 * 1000)));
}

// Safely hydrate an X/Twitter post and its same-author parent thread & multi-photo attachments
// via strict allowlisted api.fxtwitter.com endpoint (never arbitrary user hostnames)
async function hydrateXStatusThread(rawUrl: string): Promise<HydratedSocialThread | null> {
  const match = rawUrl.trim().match(X_STATUS_URL_REGEX);
  if (!match) return null;

  const [, initialUser, initialId] = match;
  const parts: Array<{ url: string; text: string; photos: string[] }> = [];
  const visitedIds = new Set<string>();
  let currentUser = initialUser;
  let currentId: string | null = initialId;
  let rootAuthorLower = initialUser.toLowerCase();

  // Walk up to 5 connected tweets in the same-author thread
  for (let depth = 0; depth < 5 && currentId && !visitedIds.has(currentId); depth++) {
    visitedIds.add(currentId);
    const apiUrl = `https://api.fxtwitter.com/${encodeURIComponent(currentUser)}/status/${encodeURIComponent(currentId)}`;
    try {
      const resp = await fetch(apiUrl, {
        method: 'GET',
        headers: { 'User-Agent': 'aistudio-build' },
        signal: AbortSignal.timeout(4500),
      });
      if (!resp.ok) break;
      const json = (await resp.json()) as any;
      const tweet = json?.tweet;
      if (!tweet || typeof tweet !== 'object') break;

      const screenName =
        typeof tweet?.author?.screen_name === 'string' && tweet.author.screen_name.trim()
          ? tweet.author.screen_name.trim()
          : currentUser;
      if (depth === 0) {
        rootAuthorLower = screenName.toLowerCase();
      } else if (screenName.toLowerCase() !== rootAuthorLower) {
        // Stop walking if parent tweet belongs to a different account
        break;
      }

      const tweetPhotos: string[] = [];
      const pushPhoto = (u: unknown) => {
        const clean = sanitizePublicWebUrl(u);
        if (clean && !tweetPhotos.includes(clean)) tweetPhotos.push(clean);
      };

      if (Array.isArray(tweet?.media?.photos)) {
        for (const p of tweet.media.photos) pushPhoto(p?.url);
      }
      if (Array.isArray(tweet?.media?.all)) {
        for (const item of tweet.media.all) {
          if (item?.type === 'photo') pushPhoto(item?.url);
          else if (item?.type === 'video' && item?.thumbnail_url) pushPhoto(item.thumbnail_url);
        }
      }

      let tweetText = typeof tweet.text === 'string' ? tweet.text.trim() : '';

      // Include quoted tweet text & photos if the announcement quotes another post/thread
      if (tweet?.quote && typeof tweet.quote === 'object') {
        const qText = typeof tweet.quote.text === 'string' ? tweet.quote.text.trim() : '';
        if (qText) {
          tweetText = tweetText ? `${tweetText}\n\n[Quoted post]: ${qText}` : qText;
        }
        if (Array.isArray(tweet.quote?.media?.photos)) {
          for (const qp of tweet.quote.media.photos) pushPhoto(qp?.url);
        }
      }

      const canonicalUrl = `https://x.com/${screenName}/status/${currentId}`;
      parts.unshift({
        url: canonicalUrl,
        text: tweetText,
        photos: tweetPhotos,
      });

      const parentId =
        typeof tweet.replying_to_status === 'string' && /^\d{5,25}$/.test(tweet.replying_to_status)
          ? tweet.replying_to_status
          : null;
      const parentUser =
        typeof tweet.replying_to === 'string' && /^[A-Za-z0-9_]{1,30}$/.test(tweet.replying_to)
          ? tweet.replying_to
          : screenName;

      if (parentId && parentUser.toLowerCase() === rootAuthorLower) {
        currentId = parentId;
        currentUser = parentUser;
      } else {
        currentId = null;
      }
    } catch {
      break;
    }
  }

  if (parts.length === 0) return null;

  const allPhotos: string[] = [];
  for (const part of parts) {
    for (const photo of part.photos) {
      if (!allPhotos.includes(photo)) allPhotos.push(photo);
    }
  }

  const combinedText = parts
    .map((p, idx) =>
      parts.length > 1 ? `[Thread ${idx + 1}/${parts.length} - ${p.url}]\n${p.text}` : p.text
    )
    .filter(Boolean)
    .join('\n\n');

  return {
    sourceUrl: parts[0].url,
    platform: 'x',
    authorHandle: rootAuthorLower,
    parts,
    allPhotos,
    combinedText,
  };
}

// Safely hydrate an Instagram post/reel via strict allowlisted instagram.com embed/meta endpoints
// (never fetches arbitrary user hostnames)
async function hydrateInstagramPost(rawUrl: string): Promise<HydratedSocialThread | null> {
  const shortcode = extractInstagramShortcode(rawUrl);
  if (!shortcode) return null;

  const canonicalUrl = `https://www.instagram.com/p/${encodeURIComponent(shortcode)}/`;
  const embedUrl = `https://www.instagram.com/p/${encodeURIComponent(shortcode)}/embed/captioned/`;

  let authorHandle = '';
  let captionText = '';
  const photos: string[] = [];

  const pushPhoto = (u: unknown) => {
    const clean = sanitizePublicWebUrl(u);
    if (!clean) return;
    // Skip tiny profile avatars and small related-post thumbnails
    if (
      clean.includes('s150x150') ||
      clean.includes('p240x240') ||
      clean.includes('t51.82787-19') ||
      clean.includes('t51.2885-19')
    ) {
      return;
    }
    if (!photos.includes(clean) && photos.length < 10) {
      photos.push(clean);
    }
  };

  // Pass 1: Instagram public captioned embed (returns full verbatim caption + full-resolution uncropped poster)
  try {
    const resp = await fetch(embedUrl, {
      method: 'GET',
      headers: {
        'User-Agent': 'curl/8.0',
        'Accept-Language': 'en-US,en;q=0.9,th;q=0.8',
      },
      signal: AbortSignal.timeout(6000),
    });
    if (resp.ok) {
      const html = await resp.text();

      const userMatch = html.match(/<a[^>]+class="[^"]*CaptionUsername[^"]*"[^>]*>([^<]+)<\/a>/i);
      if (userMatch?.[1]) {
        authorHandle = decodeHtmlEntities(userMatch[1]).trim().replace(/^@/, '');
      }

      // Extract full-res EmbeddedMediaImage first
      const embedImgTags = [...html.matchAll(/<img[^>]+class="[^"]*EmbeddedMediaImage[^"]*"[^>]*>/gi)];
      for (const m of embedImgTags) {
        const srcMatch = m[0].match(/src="([^"]+)"/i);
        if (srcMatch?.[1]) {
          pushPhoto(decodeHtmlEntities(srcMatch[1]));
        }
      }

      // Extract any additional carousel/sidecar display_url entries if present
      const displayMatches = [
        ...html.matchAll(/\\"display_url\\":\\"(https:[^"\\]+)\\"/g),
        ...html.matchAll(/"display_url":"(https:[^"]+)"/g),
      ];
      for (const dm of displayMatches) {
        if (dm[1]) {
          pushPhoto(dm[1].replace(/\\u0026/g, '&').replace(/\\\//g, '/'));
        }
      }

      // Extract verbatim caption preserving exact line breaks, blank lines, emojis, links, and hashtags
      const capStart = html.indexOf('class="Caption"');
      if (capStart !== -1) {
        const openEnd = html.indexOf('>', capStart);
        if (openEnd !== -1) {
          const slice = html.slice(openEnd + 1, openEnd + 12000);
          const stopIdx = slice.search(/<div[^>]+class="[^"]*CaptionComments[^"]*"|<\/div>\s*<div[^>]+class="[^"]*Footer/i);
          let rawCaptionHtml = stopIdx !== -1 ? slice.slice(0, stopIdx) : slice.split('</div>')[0];
          // Remove leading CaptionUsername anchor and immediate break tags right after username
          rawCaptionHtml = rawCaptionHtml
            .replace(/^\s*<a[^>]+class="[^"]*CaptionUsername[^"]*"[^>]*>[\s\S]*?<\/a>/i, '')
            .replace(/^(?:\s*<br\s*\/?>)+/i, '');
          const textWithBreaks = rawCaptionHtml
            .replace(/<br\s*\/?>/gi, '\n')
            .replace(/<[^>]+>/g, '');
          captionText = decodeHtmlEntities(textWithBreaks).replace(/^\n+|\n+$/g, '').trim();
        }
      }
    }
  } catch {
    // Fall through to Pass 2
  }

  // Pass 2 fallback: OpenGraph metadata via facebookexternalhit if caption or photo is still missing
  if (!captionText || photos.length === 0) {
    try {
      const resp = await fetch(canonicalUrl, {
        method: 'GET',
        headers: {
          'User-Agent': 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
          'Accept-Language': 'en-US,en;q=0.9,th;q=0.8',
        },
        signal: AbortSignal.timeout(6000),
      });
      if (resp.ok) {
        const html = await resp.text();
        if (!captionText) {
          const ogDesc =
            html.match(/property="og:description"[^>]*content="([^"]*)"/i)?.[1] ||
            html.match(/content="([^"]*)"[^>]*property="og:description"/i)?.[1] ||
            '';
          if (ogDesc) {
            const decoded = decodeHtmlEntities(ogDesc).trim();
            const metaMatch = decoded.match(/^[\d,.KMB]+\s+likes?,\s+[\d,.KMB]+\s+comments?\s+-\s+([A-Za-z0-9._]+)\s+on\s+[^:]+:\s*"([\s\S]*?)"\.?$/i);
            if (metaMatch) {
              if (!authorHandle) authorHandle = metaMatch[1];
              captionText = metaMatch[2].trim();
            } else {
              captionText = decoded;
            }
          }
        }
        if (photos.length === 0) {
          const ogImg =
            html.match(/property="og:image"[^>]*content="([^"]*)"/i)?.[1] ||
            html.match(/content="([^"]*)"[^>]*property="og:image"/i)?.[1] ||
            '';
          if (ogImg) pushPhoto(decodeHtmlEntities(ogImg));
        }
      }
    } catch {
      // Ignore fallback error
    }
  }

  if (!captionText && photos.length === 0) return null;

  // Resolve up to 3 allowlisted short links inside the caption (e.g. tinyurl.com -> tiktok.com/@brand)
  const resolvedLinks: Array<{ shortUrl: string; resolvedUrl: string }> = [];
  const urlMatches = captionText.match(/https?:\/\/[^\s<>"')]+/gi) || [];
  const seenShort = new Set<string>();
  for (const rawLink of urlMatches) {
    if (resolvedLinks.length >= 3) break;
    const cleanShort = rawLink.replace(/[.,;!?]+$/, '');
    if (seenShort.has(cleanShort)) continue;
    seenShort.add(cleanShort);
    const dest = await resolveAllowlistedShortLink(cleanShort);
    if (dest && dest !== cleanShort) {
      resolvedLinks.push({ shortUrl: cleanShort, resolvedUrl: dest });
    }
  }

  return {
    sourceUrl: canonicalUrl,
    platform: 'instagram',
    authorHandle: authorHandle || 'instagram',
    parts: [
      {
        url: canonicalUrl,
        text: captionText,
        photos,
      },
    ],
    allPhotos: photos,
    combinedText: captionText,
    resolvedLinks: resolvedLinks.length > 0 ? resolvedLinks : undefined,
  };
}

function sanitizeOptionalDateKey(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : undefined;
}

function sanitizeOptionalString(raw: unknown, maxLen: number): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim().slice(0, maxLen);
  return trimmed || undefined;
}

function sanitizeGoogleMapsUrl(raw: unknown): string {
  const safe = sanitizePublicWebUrl(raw);
  if (!safe) return '';
  try {
    const parsed = new URL(safe);
    const host = parsed.hostname.toLowerCase();
    const pathname = parsed.pathname.toLowerCase();
    const isGoogleMapsHost =
      host === 'maps.google.com' ||
      host === 'maps.app.goo.gl' ||
      ((host === 'google.com' || host === 'www.google.com') && pathname.startsWith('/maps')) ||
      (host === 'goo.gl' && pathname.startsWith('/maps'));
    if (isGoogleMapsHost && parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

const ONLINE_ONLY_LOCATION_REGEX =
  /^(?:online|tba|tbd|to be announced|livestream|live stream|tiktok(?:\s*live)?|youtube(?:\s*live)?|shopee(?:\s*live)?|lazada(?:\s*live)?|instagram(?:\s*live)?|ig\s*live|facebook(?:\s*live)?|fb\s*live|x\s*spaces?|twitter\s*spaces?|zoom|weverse|line\s*voom|v\s*live|ช่องทาง\s*(?:tiktok|youtube|facebook|ig|shopee|lazada|x|line|ออนไลน์)|ออนไลน์|ไลฟ์)\b/i;

function isOnlineOnlyLocation(location: string): boolean {
  const trimmed = location.trim();
  if (!trimmed || trimmed.length < 2) return true;
  if (ONLINE_ONLY_LOCATION_REGEX.test(trimmed)) return true;
  // Also catch strings like "TikTok Live: lavojoy thailand" or "Online (YouTube / X)"
  if (/\b(?:tiktok\s*live|youtube\s*live|shopee\s*live|lazada\s*live|ig\s*live|facebook\s*live|online\s*only|livestream\s*only)\b/i.test(trimmed)) {
    return true;
  }
  return false;
}

function buildGoogleMapsSearchUrl(location: string): string {
  const trimmed = location.trim().slice(0, 180);
  if (!trimmed || isOnlineOnlyLocation(trimmed)) return '';
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(trimmed)}`;
}

function inferWatchPlatformLabel(url: string): string {
  const lower = url.toLowerCase();
  if (lower.includes('tiktok.com')) return 'TikTok Live';
  if (lower.includes('youtube.com') || lower.includes('youtu.be')) return 'YouTube';
  if (lower.includes('facebook.com') || lower.includes('fb.com') || lower.includes('fb.watch')) return 'Facebook Live';
  if (lower.includes('instagram.com')) return 'Instagram Live';
  if (lower.includes('x.com') || lower.includes('twitter.com')) return 'X / Twitter';
  if (lower.includes('shopee.')) return 'Shopee Live';
  if (lower.includes('lazada.')) return 'Lazada Live';
  if (lower.includes('twitch.tv')) return 'Twitch';
  if (lower.includes('wetv.')) return 'WeTV';
  if (lower.includes('iq.com')) return 'iQIYI';
  if (lower.includes('trueid.')) return 'TrueID';
  return 'Live Stream';
}

const GENERIC_DUP_STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'live', 'event', 'gmmtv', 'jimmy', 'sea',
  'jimmysea', 'avocean', '2025', '2026', '2027', 'thailand', 'bangkok', 'official',
  'fan', 'show', 'special', 'with', 'day', 'tour', 'present', 'presents', 'new',
]);

// Owner-Only Server-side Schedule Scanner using Gemini Google Search Grounding
app.post('/api/owner/scan-schedules', async (req, res) => {
  try {
    const {
      ownerEmail,
      ownerPassword,
      focusMember = 'all',
      windowMode = 'upcoming_60',
      targetMonth = '',
      customTopic = '',
      sourceUrls = [],
      existingEvents = [],
    } = req.body || {};

    // 1. Server-side Owner verification (rejects Admins and Visitors)
    const authCheck = await verifyOwnerAccountServerSide(ownerEmail, ownerPassword);
    if (!authCheck.ok) {
      return res.status(403).json({
        error: authCheck.reason || 'Owner authorization required.',
      });
    }

    // 2. Per-IP rate limit
    const clientIp =
      (typeof req.headers['x-forwarded-for'] === 'string'
        ? req.headers['x-forwarded-for'].split(',')[0].trim()
        : req.ip) || 'unknown';
    const rate = checkScanRateLimit(clientIp);
    if (!rate.allowed) {
      return res.status(429).json({
        error: `Too many schedule scans in a short time. Please wait ${rate.retryAfterSec}s before scanning again.`,
      });
    }

    // 3. Validate request parameters
    const safeFocus: 'all' | 'jimmy' | 'sea' | 'avocean' =
      focusMember === 'jimmy' || focusMember === 'sea' || focusMember === 'avocean'
        ? focusMember
        : 'all';

    const safeWindowMode: 'upcoming_60' | 'selected_month' =
      windowMode === 'selected_month' ? 'selected_month' : 'upcoming_60';

    const safeTopic =
      typeof customTopic === 'string'
        ? customTopic.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 120)
        : '';

    const sanitizedSourceUrls: string[] = [];
    if (Array.isArray(sourceUrls)) {
      for (const rawUrl of sourceUrls.slice(0, 8)) {
        const clean = sanitizePublicWebUrl(rawUrl);
        if (clean && !sanitizedSourceUrls.includes(clean)) {
          sanitizedSourceUrls.push(clean);
        }
      }
    }

    const todayBkk = getBangkokTodayKey();
    let windowStart = todayBkk;
    let windowEnd = addDaysToDateKey(todayBkk, 60);
    let windowLabel = `Upcoming 60 Days (${windowStart} to ${windowEnd})`;

    if (safeWindowMode === 'selected_month' && typeof targetMonth === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(targetMonth)) {
      const [yStr, mStr] = targetMonth.split('-');
      const y = Number(yStr);
      const m = Number(mStr);
      const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
      windowStart = `${yStr}-${mStr}-01`;
      windowEnd = `${yStr}-${mStr}-${String(lastDay).padStart(2, '0')}`;
      windowLabel = `Month ${targetMonth} (${windowStart} to ${windowEnd})`;
    }

    const sanitizedExisting: Array<{ title: string; date: string; link?: string }> = [];
    if (Array.isArray(existingEvents)) {
      for (const item of existingEvents.slice(0, 160)) {
        if (item && typeof item === 'object') {
          const t = typeof (item as any).title === 'string' ? (item as any).title.trim().slice(0, 160) : '';
          const d = typeof (item as any).date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test((item as any).date)
            ? (item as any).date
            : '';
          const l = sanitizeHttpUrl((item as any).link) || undefined;
          if (t && d) {
            sanitizedExisting.push({ title: t, date: d, link: l });
          }
        }
      }
    }

    // 4. Hydrate any pasted X/Twitter or Instagram post/thread links up front to pull full text & multi-photo attachments
    const hydratedInputThreads: HydratedSocialThread[] = [];
    const hydratedSourceUrlSet = new Set<string>();
    for (const url of sanitizedSourceUrls) {
      if (X_STATUS_URL_REGEX.test(url)) {
        const hydrated = await hydrateXStatusThread(url);
        if (hydrated) {
          hydratedInputThreads.push(hydrated);
          hydratedSourceUrlSet.add(url);
        }
      } else if (INSTAGRAM_POST_URL_REGEX.test(url)) {
        const hydrated = await hydrateInstagramPost(url);
        if (hydrated) {
          hydratedInputThreads.push(hydrated);
          hydratedSourceUrlSet.add(url);
        }
      }
    }

    // 5. Verify Gemini API key on server
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server.',
      });
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const targetArtistsText =
      safeFocus === 'jimmy'
        ? 'Jimmy Jitaraphol Potiwihok (จิมมี่ จิตรพล, @jimmyyjp_, GMMTV)'
        : safeFocus === 'sea'
          ? 'Sea Tawinan Anukoolprasert (ซี ทวินันท์, @sea_tawinan, GMMTV)'
          : safeFocus === 'avocean'
            ? 'Avocean (อะโวเชี่ยน, @avocean_GMMTV, JimmySea official GMMTV mascot / character & official brand collabs, livestreams, pop-ups, fanmeetings)'
            : 'Jimmy Jitaraphol Potiwihok (จิมมี่ จิตรพล, @jimmyyjp_), Sea Tawinan Anukoolprasert (ซี ทวินันท์, @sea_tawinan), JimmySea (จิมมี่ซี), and Avocean (อะโวเชี่ยน, @avocean_GMMTV, JimmySea official GMMTV mascot)';

    const existingListText =
      sanitizedExisting.length > 0
        ? sanitizedExisting
            .slice(0, 120)
            .map((e) => `- ${e.date}: ${e.title}`)
            .join('\n')
        : '(none provided)';

    const jsonSchemaInstructions = `Return ONLY a valid JSON object matching this exact structure (no markdown commentary outside the JSON):
{
  "scanNote": "1-2 short sentences summarizing what public announcements, threads, or multi-photo posts were found.",
  "events": [
    {
      "title": "Official Event Title in its original source language (do NOT translate)",
      "date": "YYYY-MM-DD",
      "endDate": "YYYY-MM-DD if multi-day event, otherwise empty string",
      "isAllDay": false,
      "time": "6:00 PM",
      "endTime": "",
      "timezone": "BKK",
      "location": "Physical venue & city in original language (leave empty string \"\" if online-only livestream!)",
      "locationUrl": "https://www.google.com/maps/... or https://maps.app.goo.gl/... for physical venues (empty string if online-only)",
      "isOnlineOnly": false,
      "watchPlatforms": [
        {
          "name": "Channel or brand account name (e.g. lavojoy thailand, GMMTV)",
          "platform": "TikTok Live | Facebook Live | YouTube | Instagram Live | Shopee Live | Lazada Live | X / Twitter",
          "url": "https://www.tiktok.com/@... or official social/channel page URL found via search"
        }
      ],
      "members": ["jimmy", "sea"],
      "category": "Event",
      "description": "Full original-language announcement combining main post AND all continuing thread replies / carousel details verbatim (DO NOT translate to English).",
      "hashtags": "#JimmySea #AVOCEAN",
      "link": "https://...",
      "threadLinks": ["https://..."],
      "threadUpdates": ["Continuation summary in the post's original language"],
      "posterUrls": ["https://..."],
      "sourceName": "X (@GMMTV) / Instagram / Facebook / Brand",
      "confidence": "high",
      "registration": {
        "startDate": "",
        "startTime": "",
        "endDate": "",
        "endTime": "",
        "url": "",
        "notes": ""
      },
      "purchasing": {
        "startDate": "",
        "startTime": "",
        "endDate": "",
        "endTime": "",
        "url": "",
        "notes": ""
      },
      "winnerAnnouncement": {
        "date": "",
        "time": "",
        "url": "",
        "notes": ""
      }
    }
  ]
}`;

    const rawResponses: any[] = [];

    if (sanitizedSourceUrls.length > 0) {
      // MODE A: Direct Post / Thread Link Extraction (supports multiple separate posts OR multi-reply threads)
      const sourceUrlsSection = `\nSPECIFIC POST / THREAD URLS PROVIDED BY THE OWNER:\n${sanitizedSourceUrls.map((u, idx) => `${idx + 1}. ${u}`).join('\n')}\n`;
      const hydratedContextSection =
        hydratedInputThreads.length > 0
          ? `\nEXTRACTED FULL POST / THREAD & PHOTO DATA FROM PROVIDED SOCIAL LINKS:\n${hydratedInputThreads
              .map(
                (th, idx) =>
                  `--- Post/Thread #${idx + 1} (Platform: ${th.platform.toUpperCase()}, Author: @${th.authorHandle}, URL: ${th.sourceUrl}) ---\n${th.combinedText}\n${
                    th.resolvedLinks && th.resolvedLinks.length > 0
                      ? `Resolved Short Links inside Post:\n${th.resolvedLinks.map((rl) => `- ${rl.shortUrl} -> ${rl.resolvedUrl}`).join('\n')}\n`
                      : ''
                  }Attached Photos (${th.allPhotos.length}):\n${th.allPhotos.map((p) => `- ${p}`).join('\n') || '(none)'}`
              )
              .join('\n\n')}\n`
          : '';

      const directPrompt = `You are a factual schedule extractor for the official fan calendar of Thai GMMTV actors Jimmy Jitaraphol, Sea Tawinan, JimmySea, and their official mascot Avocean.

Today's date in Bangkok (ICT, UTC+7) is ${todayBkk}.
Extract EVERY real schedule event announced in the specific post/thread URLs provided below (even if an event's date is in 2027 or outside the next 60 days).
${safeTopic ? `Extra focus / notes: "${safeTopic}"` : ''}${sourceUrlsSection}${hydratedContextSection}

CRITICAL EXTRACTION RULES:
1. MULTIPLE POSTS vs SINGLE THREAD:
   - If the provided links are about DIFFERENT events (for example, one post for a Hong Kong Fan Meeting and another post for a TikTok Live), return ONE separate event object for EACH distinct event!
   - If multiple links or replies continue the SAME event (a thread or carousel), MERGE all continuation details and photos into ONE complete event object.
2. PRESERVE EXACT SOURCE LINK & ALL PHOTOS:
   - Put the exact post URL from above into "link" (and all thread URLs into "threadLinks").
   - Put EVERY attached photo URL from the post/thread into "posterUrls" verbatim (do NOT drop photos or invent fake URLs).
3. PRESERVE ORIGINAL LANGUAGE, SPACING & EMOJIS VERBATIM (CRITICAL — DO NOT TRANSLATE OR REFORMAT):
   - Keep the post's EXACT original language (e.g., Thai, Chinese, Japanese, Korean, Spanish, English, or mixed Thai+English) for "title", "description", "location", "registration.notes", "purchasing.notes", "winnerAnnouncement.notes", and "threadUpdates".
   - NEVER translate, summarize, paraphrase, or reformat the post into English — the calendar already has its own built-in translator!
   - Copy the original post/thread text into "description" preserving EVERY emoji, line break, blank line, dot spacer line (e.g. "."), exact spacing, bullet/numbered list, and URL verbatim as originally posted.
   - Extract Registration period (e.g., Google Form submission window), Purchasing / Ticket Public Sale / Top Spender period, and Winner Announcement date into "registration", "purchasing", and "winnerAnnouncement" (keeping notes in the original language).
4. DATES, END DATES & TIMEZONES:
   - Convert Thai Buddhist Era years accurately (e.g. 2569 / 69 = 2026; 2570 / 70 = 2027) to YYYY-MM-DD.
   - ALWAYS include "endDate" (YYYY-MM-DD) whenever an event spans multiple days (e.g. 2-day concerts/fanmeetings, multi-day pop-up stores, exhibitions, or campaigns like "20-22 Dec 2026"). Leave "endDate": "" only for single-day events.
   - ALWAYS include "endDate" (and "endTime" if stated) inside "registration" and "purchasing" whenever a closing date/deadline is mentioned! For Fan Meetings ("category": "Fan Meeting"), the ticket purchasing deadline ("purchasing.endDate") is ALWAYS the event date itself ("endDate" if multi-day, otherwise "date").
   - Use the event's accurate local timezone code (e.g. "BKK" for Thailand, "HKT" for Hong Kong, "JST" for Japan, "KST" for Korea, "SGT" for Singapore, "CET" for Europe).
   - Format times like "5:00 PM" or "8:00 PM".
5. PHYSICAL VENUE (GOOGLE MAPS) vs ONLINE LIVESTREAM (SOCIAL PAGE):
   - If the event is at a PHYSICAL venue (mall, arena, hall, pop-up store, stadium, theater), put the venue in "location", search for its verified Google Maps link for "locationUrl", and set "isOnlineOnly": false.
   - If the event is an ONLINE-ONLY livestream (TikTok Live, Facebook Live, YouTube Live, Instagram Live, Shopee Live, Lazada Live, X Space, etc.), leave "location": "" and "locationUrl": "", set "isOnlineOnly": true, AND use any Resolved Short Link above or Google Search to find the official social media / channel page URL where the live will air (for example, https://www.tiktok.com/@minorplus_ or https://www.tiktok.com/@lavojoyth) and put it in "watchPlatforms"!
   - If a physical venue event is ALSO streamed online, include BOTH "location"/"locationUrl" AND "watchPlatforms".
6. Set "members" to a non-empty subset of: "jimmy", "sea", "avocean" (e.g. if only Sea appears, set ["sea"]; if only Avocean appears with Jummo, set ["avocean"]; if JimmySea & Avocean, set ["jimmy", "sea", "avocean"]).
7. Set "category" to ONLY one of: "Event", "Fan Meeting", "Live", "Series", "Concert", "Brand Event", "TV Show", "Release".

${jsonSchemaInstructions}`;

      const allSourceUrlsHydrated =
        sanitizedSourceUrls.length > 0 && sanitizedSourceUrls.every((u) => hydratedSourceUrlSet.has(u));

      if (allSourceUrlsHydrated) {
        // All pasted X/Instagram posts are already hydrated verbatim — skip urlContext so Gemini never stalls on login walls!
        const resp = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: directPrompt,
          config: {
            tools: [{ googleSearch: {} }],
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });
        rawResponses.push(resp);
      } else {
        try {
          const resp = await ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: directPrompt,
            config: {
              tools: [{ googleSearch: {} }, { urlContext: {} }],
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            },
          });
          rawResponses.push(resp);
        } catch {
          const resp = await ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: directPrompt,
            config: {
              tools: [{ googleSearch: {} }],
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            },
          });
          rawResponses.push(resp);
        }
      }
    } else {
      // MODE B: 2-Pass Parallel Fresh Web Scan (Pass 1: Fan Meetings / GMMTV / Tours; Pass 2: Thai Brand Events / Livestreams / Mascot Collabs)
      const sharedRules = `CRITICAL RULES:
1. STRICTLY EXCLUDE ALREADY-SCHEDULED EVENTS: Do NOT return any event that is already listed in "Already on calendar" below! Search specifically for NEWLY ANNOUNCED events that are NOT yet on that list.
2. PRESERVE ORIGINAL LANGUAGE (DO NOT TRANSLATE): If a post or announcement is in Thai, Chinese, Japanese, Korean, Spanish, or any other language (or mixed), KEEP "title", "description", "location", and notes in the ORIGINAL language of that post — NEVER translate it into English!
3. MERGE THREADS & CAPTURE ALL PHOTOS: If an announcement has continuing thread replies, carousel slides, or multiple photos for the same event, merge them into ONE event and include all verified direct https:// image URLs in "posterUrls" and post URLs in "threadLinks".
4. EXTRACT SUB-PERIODS & END DATES: ALWAYS include "endDate" (YYYY-MM-DD) for multi-day events (pop-ups, festivals, 2-day shows), and include start/end dates for Registration, Ticket Sale / Purchasing / Top Spender, and Winner Announcement if announced (keeping notes in the original language). For Fan Meetings ("category": "Fan Meeting"), ALWAYS set "purchasing.endDate" to the event date itself ("endDate" if multi-day, otherwise "date").
5. VENUE MAPS vs LIVE SOCIAL PAGE: For a physical venue, provide "location" and its Google Maps URL in "locationUrl" ("isOnlineOnly": false). For an online-only livestream (TikTok Live, Facebook Live, YouTube Live, Instagram Live, Shopee/Lazada Live, etc.), leave "location": "" and "locationUrl": "", set "isOnlineOnly": true, and search for the official host/brand social media page URL (e.g. https://www.tiktok.com/@...) to put in "watchPlatforms". If an in-person event is also streamed live, include both!
6. STRICT FACTUALITY: ONLY include REAL, verifiable events found in your web search results. NEVER invent or guess dates or URLs. If no NEW events beyond the already-listed ones are found, return "events": [].
7. Convert Thai Buddhist Era years accurately (2569 / 69 = 2026; 2570 / 70 = 2027) to YYYY-MM-DD.
8. Use the accurate timezone code ("BKK" for Thailand, "HKT" for Hong Kong, etc.) and format times like "6:00 PM".
9. Set "members" to a non-empty subset of: "jimmy", "sea", "avocean".
10. Set "category" to ONLY one of: "Event", "Fan Meeting", "Live", "Series", "Concert", "Brand Event", "TV Show", "Release".

Already on calendar (DO NOT REPEAT THESE):
${existingListText}

${jsonSchemaInstructions}`;

      const pass1Prompt = `You are a factual schedule researcher for Thai GMMTV actors Jimmy Jitaraphol, Sea Tawinan, JimmySea, and their mascot Avocean.
Today in Bangkok (UTC+7) is ${todayBkk}.
Search the web specifically for NEWLY ANNOUNCED fan meetings, concerts, international tours, ticket public sales, GMMTV events, TV shows, and official appearances in ${windowStart} through ${windowEnd} (plus newly announced 2027 fanmeetings/tours) for:
${targetArtistsText}
${safeTopic ? `Extra search focus: "${safeTopic}"` : ''}

Try fresh search queries covering official GMMTV announcements, ticket sites (KKTIX, ThaiTicketMajor, Damai, Trip.com), event organizers (Wanxing, StarArena), and recent news/social announcements for JimmySea & Avocean.

${sharedRules}`;

      const pass2Prompt = `You are a Thai entertainment & brand-event schedule researcher for Jimmy Jitaraphol (จิมมี่ จิตรพล), Sea Tawinan (ซี ทวินันท์), JimmySea (จิมมี่ซี), and Avocean (อะโวเชี่ยน / @avocean_GMMTV).
Today in Bangkok (UTC+7) is ${todayBkk}.
Search the web in BOTH Thai and English specifically for NEWLY ANNOUNCED brand events, TikTok Live / Shopee Live / Lazada Live / Facebook Live sessions, mall appearances, pop-ups, top spender campaigns, and mascot collabs (including solo Avocean / Jimmy / Sea brand lives) in ${windowStart} through ${windowEnd} for:
${targetArtistsText}
${safeTopic ? `Extra search focus: "${safeTopic}"` : ''}

Search using Thai & English schedule keywords like "ตารางงาน จิมมี่ซี", "ไลฟ์ AVOCEAN", "อะโวเชี่ยน ไลฟ์", "#AVOCEAN live", "#JimmySea event", "Jimmyyjp_ Sea_tawinan brand live", and recent Thai brand campaign announcements on X, Facebook, Instagram, and Thai news sites.

${sharedRules}`;

      const settled = await Promise.allSettled([
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: pass1Prompt,
          config: {
            tools: [{ googleSearch: {} }],
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        }),
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: pass2Prompt,
          config: {
            tools: [{ googleSearch: {} }],
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        }),
      ]);

      for (const s of settled) {
        if (s.status === 'fulfilled' && s.value) {
          rawResponses.push(s.value);
        }
      }
      if (rawResponses.length === 0) {
        const firstRejection = settled.find((s) => s.status === 'rejected') as PromiseRejectedResult | undefined;
        throw firstRejection?.reason || new Error('Schedule search failed on all passes.');
      }
    }

    // Collect merged raw events, scan notes, and verified grounding sources across all passes
    const rawEvents: any[] = [];
    const scanNotes: string[] = [];
    const groundingSources: Array<{ title: string; uri: string }> = [];
    const seenUris = new Set<string>();

    for (const u of sanitizedSourceUrls) {
      seenUris.add(u);
      groundingSources.push({ title: u, uri: u });
    }

    for (const resp of rawResponses) {
      const rawText = resp?.text?.trim() || '';
      const parsed = extractJsonObject(rawText);
      if (typeof parsed?.scanNote === 'string' && parsed.scanNote.trim()) {
        scanNotes.push(parsed.scanNote.trim().slice(0, 260));
      }
      if (Array.isArray(parsed?.events)) {
        rawEvents.push(...parsed.events);
      }

      const rawChunks = (resp as any)?.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      if (Array.isArray(rawChunks)) {
        for (const chunk of rawChunks) {
          const uri = sanitizeHttpUrl(chunk?.web?.uri);
          if (!uri || seenUris.has(uri)) continue;
          seenUris.add(uri);
          const title =
            typeof chunk?.web?.title === 'string' && chunk.web.title.trim()
              ? chunk.web.title.trim().slice(0, 140)
              : uri;
          groundingSources.push({ title, uri });
          if (groundingSources.length >= 16) break;
        }
      }
    }

    const normalizeForMatch = (str: string) =>
      str
        .toLowerCase()
        .replace(/[^a-z0-9\u0E00-\u0E7F]+/g, ' ')
        .trim();

    const extractDistinctiveTokens = (str: string): string[] =>
      normalizeForMatch(str)
        .split(' ')
        .filter((w) => w.length >= 3 && !GENERIC_DUP_STOPWORDS.has(w));

    const validatedEvents: Array<Record<string, unknown>> = [];
    const seenResultKeys = new Set<string>();

    // Cache hydrated X threads (by status ID) and Instagram posts (by shortcode)
    const xHydrationByStatusId = new Map<string, HydratedSocialThread | null>();
    const igHydrationByShortcode = new Map<string, HydratedSocialThread | null>();
    for (const th of hydratedInputThreads) {
      if (th.platform === 'x') {
        for (const part of th.parts) {
          const sid = extractXStatusId(part.url);
          if (sid) xHydrationByStatusId.set(sid, th);
        }
        const rootSid = extractXStatusId(th.sourceUrl);
        if (rootSid) xHydrationByStatusId.set(rootSid, th);
      } else if (th.platform === 'instagram') {
        const sc = extractInstagramShortcode(th.sourceUrl);
        if (sc) igHydrationByShortcode.set(sc, th);
      }
    }

    for (let i = 0; i < rawEvents.length && validatedEvents.length < 30; i++) {
      const ev = rawEvents[i];
      if (!ev || typeof ev !== 'object') continue;

      const title = typeof ev.title === 'string' ? ev.title.trim().slice(0, 160) : '';
      const date = typeof ev.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(ev.date.trim()) ? ev.date.trim() : '';
      if (!title || !date) continue;

      const normTitle = normalizeForMatch(title);
      const dedupeKey = `${date}::${normTitle}`;
      if (seenResultKeys.has(dedupeKey)) continue;
      // Also skip near-identical duplicates returned across Pass 1 and Pass 2
      const candidateDistinct = new Set(extractDistinctiveTokens(title));
      const alreadyInResults = validatedEvents.some((prevEv) => {
        if (daysBetweenDateKeys(String(prevEv.date), date) > 1) return false;
        const prevNorm = normalizeForMatch(String(prevEv.title));
        if (prevNorm === normTitle || prevNorm.includes(normTitle) || normTitle.includes(prevNorm)) return true;
        const prevDistinct = extractDistinctiveTokens(String(prevEv.title));
        const shared = prevDistinct.filter((w) => candidateDistinct.has(w)).length;
        return shared >= 2 || (String(prevEv.date) === date && shared >= 1 && prevDistinct.length <= 2);
      });
      if (alreadyInResults) continue;
      seenResultKeys.add(dedupeKey);

      const rawEndDate =
        typeof ev.endDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(ev.endDate.trim())
          ? ev.endDate.trim()
          : '';
      const endDate = rawEndDate && rawEndDate > date ? rawEndDate : undefined;

      const rawMembers = Array.isArray(ev.members) ? ev.members : [];
      const members = Array.from(
        new Set(
          rawMembers
            .map((m: unknown) => (typeof m === 'string' ? m.trim().toLowerCase() : ''))
            .filter((m: string) => VALID_SCAN_MEMBERS.has(m))
        )
      );
      if (members.length === 0) {
        if (safeFocus === 'jimmy' || safeFocus === 'sea' || safeFocus === 'avocean') {
          members.push(safeFocus);
        } else {
          members.push('jimmy', 'sea');
        }
      }

      const rawCategory = typeof ev.category === 'string' ? ev.category.trim() : 'Event';
      const category = VALID_SCAN_CATEGORIES.has(rawCategory) ? rawCategory : 'Event';

      const time = typeof ev.time === 'string' ? ev.time.trim().slice(0, 32) : '';
      const endTime = typeof ev.endTime === 'string' ? ev.endTime.trim().slice(0, 32) : '';
      const isAllDay = Boolean(ev.isAllDay) || !time;
      const timezone = typeof ev.timezone === 'string' && ev.timezone.trim() ? ev.timezone.trim().slice(0, 20) : 'BKK';
      const rawLocation = typeof ev.location === 'string' ? ev.location.trim().slice(0, 200) : '';
      const isOnlineOnly = Boolean(ev.isOnlineOnly) || isOnlineOnlyLocation(rawLocation);
      const location = isOnlineOnly ? '' : rawLocation;
      const rawGoogleMapsUrl = sanitizeGoogleMapsUrl(ev.locationUrl);
      const locationUrl = isOnlineOnly
        ? ''
        : rawGoogleMapsUrl || buildGoogleMapsSearchUrl(location);

      // Extract & sanitize watchPlatforms (TikTok Live, Facebook Live, YouTube, Instagram, Shopee, etc.)
      const watchPlatforms: Array<{ id: string; name: string; platform: string; url: string }> = [];
      const seenWatchUrls = new Set<string>();
      if (Array.isArray(ev.watchPlatforms)) {
        for (let wpIdx = 0; wpIdx < ev.watchPlatforms.length && watchPlatforms.length < 8; wpIdx++) {
          const wp = ev.watchPlatforms[wpIdx];
          if (!wp || typeof wp !== 'object') continue;
          const cleanWpUrl = sanitizePublicWebUrl((wp as any).url);
          if (!cleanWpUrl || seenWatchUrls.has(cleanWpUrl.toLowerCase())) continue;
          seenWatchUrls.add(cleanWpUrl.toLowerCase());
          const wpPlatform =
            typeof (wp as any).platform === 'string' && (wp as any).platform.trim()
              ? (wp as any).platform.trim().slice(0, 40)
              : inferWatchPlatformLabel(cleanWpUrl);
          const wpName =
            typeof (wp as any).name === 'string' && (wp as any).name.trim()
              ? (wp as any).name.trim().slice(0, 80)
              : wpPlatform;
          watchPlatforms.push({
            id: `wp-${Date.now()}-${i}-${wpIdx}`,
            name: wpName,
            platform: wpPlatform,
            url: cleanWpUrl,
          });
        }
      }

      let description = typeof ev.description === 'string' ? ev.description.trim().slice(0, 5000) : '';
      const hashtags = typeof ev.hashtags === 'string' ? ev.hashtags.trim().slice(0, 240) : '';
      const link = sanitizeHttpUrl(ev.link);
      const sourceName = typeof ev.sourceName === 'string' ? ev.sourceName.trim().slice(0, 120) : '';
      const confidence = ev.confidence === 'medium' ? 'medium' : 'high';

      // Collect & sanitize thread links
      const threadLinks: string[] = [];
      const addThreadLink = (u: unknown) => {
        const clean = sanitizeHttpUrl(u);
        if (clean && !threadLinks.includes(clean) && threadLinks.length < 8) {
          threadLinks.push(clean);
        }
      };
      if (link) addThreadLink(link);
      if (Array.isArray(ev.threadLinks)) {
        for (const tl of ev.threadLinks) addThreadLink(tl);
      }

      // Collect & sanitize multi-photo poster URLs
      const posterUrls: string[] = [];
      const addPosterUrl = (u: unknown) => {
        const clean = sanitizePublicWebUrl(u);
        if (clean && !posterUrls.includes(clean) && posterUrls.length < 12) {
          posterUrls.push(clean);
        }
      };
      if (Array.isArray(ev.posterUrls)) {
        for (const p of ev.posterUrls) addPosterUrl(p);
      }
      if (typeof ev.posterUrl === 'string') {
        addPosterUrl(ev.posterUrl);
      }

      // Collect thread update notes
      const threadUpdates: string[] = [];
      if (Array.isArray(ev.threadUpdates)) {
        for (const note of ev.threadUpdates) {
          if (typeof note === 'string' && note.trim() && threadUpdates.length < 8) {
            threadUpdates.push(note.trim().slice(0, 240));
          }
        }
      }

      // Post-hydration: match X/Twitter links (by status ID) and Instagram links (by shortcode),
      // attach all thread/post photos & URLs, and preserve the EXACT verbatim original-language text
      const xUrlsToHydrate = [...threadLinks].filter((u) => X_STATUS_URL_REGEX.test(u)).slice(0, 4);
      const igUrlsToHydrate = [...threadLinks].filter((u) => INSTAGRAM_POST_URL_REGEX.test(u)).slice(0, 4);
      const matchedHydratedParts: Array<{ url: string; text: string }> = [];
      const seenMatchedPartUrls = new Set<string>();

      for (const xUrl of xUrlsToHydrate) {
        const sid = extractXStatusId(xUrl);
        if (!sid) continue;
        let hydrated = xHydrationByStatusId.get(sid);
        if (hydrated === undefined) {
          hydrated = await hydrateXStatusThread(xUrl);
          xHydrationByStatusId.set(sid, hydrated);
        }
        if (hydrated) {
          for (const photo of hydrated.allPhotos) addPosterUrl(photo);
          for (const part of hydrated.parts) {
            addThreadLink(part.url);
            const partKey = part.url.toLowerCase();
            if (part.text && !seenMatchedPartUrls.has(partKey)) {
              seenMatchedPartUrls.add(partKey);
              matchedHydratedParts.push({ url: part.url, text: part.text });
            }
          }
          if (hydrated.parts.length > 1 && threadUpdates.length === 0) {
            threadUpdates.push(
              `Merged ${hydrated.parts.length} connected posts from @${hydrated.authorHandle}'s X thread (${hydrated.allPhotos.length} photo${hydrated.allPhotos.length === 1 ? '' : 's'})`
            );
          }
        }
      }

      for (const igUrl of igUrlsToHydrate) {
        const sc = extractInstagramShortcode(igUrl);
        if (!sc) continue;
        let hydrated = igHydrationByShortcode.get(sc);
        if (hydrated === undefined) {
          hydrated = await hydrateInstagramPost(igUrl);
          igHydrationByShortcode.set(sc, hydrated);
        }
        if (hydrated) {
          for (const photo of hydrated.allPhotos) addPosterUrl(photo);
          for (const part of hydrated.parts) {
            addThreadLink(part.url);
            const partKey = part.url.toLowerCase();
            if (part.text && !seenMatchedPartUrls.has(partKey)) {
              seenMatchedPartUrls.add(partKey);
              matchedHydratedParts.push({ url: part.url, text: part.text });
            }
          }
        }
      }

      if (matchedHydratedParts.length > 0) {
        // Keep exact original-language text verbatim (with thread parts cleanly separated)
        description = matchedHydratedParts
          .map((p) => p.text)
          .join('\n\n')
          .slice(0, 5000);
      }

      // Fallback photo & verbatim text attach if Gemini didn't echo the exact social URL for a single pasted post/thread
      if (rawEvents.length === 1 && hydratedInputThreads.length > 0 && posterUrls.length === 0) {
        const fallbackTexts: string[] = [];
        for (const th of hydratedInputThreads) {
          for (const photo of th.allPhotos) addPosterUrl(photo);
          for (const part of th.parts) {
            addThreadLink(part.url);
            if (part.text) fallbackTexts.push(part.text);
          }
        }
        if (fallbackTexts.length > 0 && matchedHydratedParts.length === 0) {
          description = fallbackTexts.join('\n\n').slice(0, 5000);
        }
      }

      // Optional sub-periods extracted from thread/carousel (supports both range and deadline-only endDate)
      const regObj = ev.registration && typeof ev.registration === 'object' ? ev.registration : null;
      const registrationStartDate = sanitizeOptionalDateKey(regObj?.startDate);
      const registrationEndDate = sanitizeOptionalDateKey(regObj?.endDate);
      const registration =
        registrationStartDate || registrationEndDate || sanitizeOptionalString(regObj?.notes, 600) || sanitizeHttpUrl(regObj?.url)
          ? {
              startDate: registrationStartDate,
              startTime: sanitizeOptionalString(regObj?.startTime, 32),
              endDate: registrationEndDate,
              endTime: sanitizeOptionalString(regObj?.endTime, 32),
              url: sanitizeHttpUrl(regObj?.url) || undefined,
              notes: sanitizeOptionalString(regObj?.notes, 600),
            }
          : undefined;

      const purchObj = ev.purchasing && typeof ev.purchasing === 'object' ? ev.purchasing : null;
      const isFanMeeting = category === 'Fan Meeting' || /fan\s*meeting/i.test(title);
      const purchasingStartDate = sanitizeOptionalDateKey(purchObj?.startDate);
      const rawPurchasingEndDate = sanitizeOptionalDateKey(purchObj?.endDate);
      const hasPurchasingInfo = Boolean(
        purchasingStartDate || rawPurchasingEndDate || sanitizeOptionalString(purchObj?.notes, 600) || sanitizeHttpUrl(purchObj?.url)
      );
      const purchasingEndDate = hasPurchasingInfo && isFanMeeting
        ? (endDate || date)
        : rawPurchasingEndDate;
      const purchasing = hasPurchasingInfo
        ? {
            startDate: purchasingStartDate,
            startTime: sanitizeOptionalString(purchObj?.startTime, 32),
            endDate: purchasingEndDate,
            endTime: sanitizeOptionalString(purchObj?.endTime, 32),
            url: sanitizeHttpUrl(purchObj?.url) || undefined,
            notes: sanitizeOptionalString(purchObj?.notes, 600),
          }
        : undefined;

      const winObj = ev.winnerAnnouncement && typeof ev.winnerAnnouncement === 'object' ? ev.winnerAnnouncement : null;
      const winnerDate = sanitizeOptionalDateKey(winObj?.date);
      const winnerAnnouncement =
        winnerDate || sanitizeOptionalString(winObj?.notes, 600)
          ? {
              date: winnerDate,
              time: sanitizeOptionalString(winObj?.time, 32),
              url: sanitizeHttpUrl(winObj?.url) || undefined,
              notes: sanitizeOptionalString(winObj?.notes, 600),
            }
          : undefined;

      // Robust duplicate check against existing calendar events (URL match, X/IG ID match, same-date match, or ±1-day strong title match)
      const allTitleTokens = new Set(normTitle.split(' ').filter((w) => w.length >= 3));
      const candidateStatusIds = new Set(
        threadLinks.map((u) => extractXStatusId(u)).filter((id): id is string => Boolean(id))
      );
      const candidateIgShortcodes = new Set(
        threadLinks.map((u) => extractInstagramShortcode(u)).filter((id): id is string => Boolean(id))
      );

      let matchedExistingTitle: string | undefined;
      for (const existing of sanitizedExisting) {
        // 1. Exact source URL, same X status ID, or same Instagram shortcode match
        if (existing.link) {
          const existingSid = extractXStatusId(existing.link);
          const existingIgSc = extractInstagramShortcode(existing.link);
          if (
            threadLinks.some((u) => u.toLowerCase() === existing.link!.toLowerCase()) ||
            (existingSid && candidateStatusIds.has(existingSid)) ||
            (existingIgSc && candidateIgShortcodes.has(existingIgSc))
          ) {
            matchedExistingTitle = existing.title;
            break;
          }
        }

        const dayDiff = daysBetweenDateKeys(existing.date, date);
        if (dayDiff > 1) continue;

        const normExisting = normalizeForMatch(existing.title);
        if (normExisting === normTitle || normExisting.includes(normTitle) || normTitle.includes(normExisting)) {
          matchedExistingTitle = existing.title;
          break;
        }

        const existingDistinct = extractDistinctiveTokens(existing.title);
        const sharedDistinct = existingDistinct.filter((w) => candidateDistinct.has(w)).length;

        if (dayDiff === 0) {
          const existingAllTokens = normExisting.split(' ').filter((w) => w.length >= 3);
          const sharedAll = existingAllTokens.filter((w) => allTitleTokens.has(w)).length;
          if (
            sharedDistinct >= 1 ||
            (sharedAll >= 2 && existingAllTokens.length > 0 && sharedAll / Math.min(existingAllTokens.length, Math.max(1, allTitleTokens.size)) >= 0.45)
          ) {
            matchedExistingTitle = existing.title;
            break;
          }
        } else if (dayDiff === 1 && sharedDistinct >= 2) {
          matchedExistingTitle = existing.title;
          break;
        }
      }

      validatedEvents.push({
        id: `scan-${Date.now()}-${i}`,
        title,
        date,
        ...(endDate ? { endDate } : {}),
        isAllDay,
        time: isAllDay ? '' : time,
        ...(endTime && !isAllDay ? { endTime } : {}),
        timezone: isAllDay ? undefined : timezone,
        location,
        ...(locationUrl ? { locationUrl } : {}),
        ...(watchPlatforms.length > 0 ? { watchPlatforms } : {}),
        members,
        category,
        description,
        hashtags,
        link: link || threadLinks[0] || '',
        threadLinks,
        threadUpdates,
        posterUrls,
        ...(registration ? { registration } : {}),
        ...(purchasing ? { purchasing } : {}),
        ...(winnerAnnouncement ? { winnerAnnouncement } : {}),
        sourceName,
        confidence,
        isPossibleDuplicate: Boolean(matchedExistingTitle),
        ...(matchedExistingTitle ? { matchedExistingTitle } : {}),
      });
    }

    // Sort results: genuinely new events first chronologically, then duplicates chronologically
    validatedEvents.sort((a, b) => {
      const dupDiff = Number(Boolean(a.isPossibleDuplicate)) - Number(Boolean(b.isPossibleDuplicate));
      if (dupDiff !== 0) return dupDiff;
      return String(a.date).localeCompare(String(b.date));
    });

    const newCount = validatedEvents.filter((e) => !e.isPossibleDuplicate).length;
    const duplicateCount = validatedEvents.length - newCount;

    const scanNote =
      sanitizedSourceUrls.length > 0
        ? scanNotes[0] ||
          (validatedEvents.length > 0
            ? `Extracted ${validatedEvents.length} event${validatedEvents.length === 1 ? '' : 's'} from your pasted post/thread link${sanitizedSourceUrls.length === 1 ? '' : 's'}.`
            : 'Could not find a scheduled event in the provided link(s).')
        : newCount > 0
          ? `Found ${newCount} new schedule announcement${newCount === 1 ? '' : 's'}${duplicateCount > 0 ? ` (${duplicateCount} already on your calendar hidden by default)` : ''}.`
          : duplicateCount > 0
            ? `No additional web-indexed events were found beyond the ${duplicateCount} already on your calendar. For brand-new X/IG/FB posts from the last few hours, switch to "Paste Post / Thread Links" above.`
            : scanNotes[0] || 'No new publicly indexed announcements were found for this period.';

    return res.json({
      scannedAt: new Date().toISOString(),
      windowLabel: sanitizedSourceUrls.length > 0 ? `Direct Post / Thread Scan` : windowLabel,
      scanNote,
      newCount,
      duplicateCount,
      events: validatedEvents,
      groundingSources,
    });
  } catch (error: any) {
    console.error('Owner schedule scan error:', error);
    return res.status(500).json({
      error: error?.message || 'Failed to scan for new schedules. Please try again.',
    });
  }
});

// Security & Anti-cache middleware for mobile browsers (Samsung Internet / Chrome)
app.use((req, res, next) => {
  // Mobile security headers
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-XSS-Protection', '1; mode=block');

  // Never allow caching of HTML, manifest, or application scripts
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
      setHeaders: (res, path) => {
        if (path.endsWith('.html') || path.endsWith('.json')) {
          res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
          res.setHeader('Pragma', 'no-cache');
          res.setHeader('Expires', '0');
        }
      }
    }));
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.sendFile('dist/index.html', { root: '.' });
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on port ${PORT}`);
  });
}

startServer();
