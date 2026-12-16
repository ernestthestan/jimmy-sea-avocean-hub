import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

export interface FirebaseAppletConfig {
  projectId?: string;
  apiKey?: string;
  firestoreDatabaseId?: string;
}

export interface ApiHandlerResult {
  status: number;
  payload: Record<string, unknown>;
}

// Web-Crypto constant-time SHA-256 comparison (works identically in Node 20+ and Cloudflare Workers)
async function safeEqualSecret(a: string, b: string): Promise<boolean> {
  const encoder = new TextEncoder();
  const [bufA, bufB] = await Promise.all([
    globalThis.crypto.subtle.digest('SHA-256', encoder.encode(a)),
    globalThis.crypto.subtle.digest('SHA-256', encoder.encode(b)),
  ]);
  const bytesA = new Uint8Array(bufA);
  const bytesB = new Uint8Array(bufB);
  if (bytesA.length !== bytesB.length) return false;
  let diff = 0;
  for (let i = 0; i < bytesA.length; i++) {
    diff |= bytesA[i] ^ bytesB[i];
  }
  return diff === 0;
}

// Verify Owner credentials directly against Firestore admin_accounts collection
async function verifyOwnerAccountServerSide(
  rawEmail: unknown,
  rawPassword: unknown,
  firebaseConfig: FirebaseAppletConfig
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

  const { projectId, apiKey, firestoreDatabaseId } = firebaseConfig;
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
    const passwordMatches = await safeEqualSecret(password, storedPassword);
    if (!passwordMatches) {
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
      host.includes(':') ||
      /^\d{1,3}(\.\d{1,3}){3}$/.test(host)
    ) {
      return '';
    }
    return parsed.toString();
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

const THAI_SHORT_MONTHS = [
  'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
  'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.',
];

const THAI_FULL_MONTHS = [
  'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม',
];

function buildThaiWindowMonthHints(windowStart: string, windowEnd: string): string {
  const [sy, sm] = windowStart.split('-').map(Number);
  const [ey, em] = windowEnd.split('-').map(Number);
  if (!sy || !sm || !ey || !em) return 'ธ.ค. 69, ม.ค. 70';
  const hints: string[] = [];
  let y = sy;
  let m = sm;
  for (let guard = 0; guard < 4 && (y < ey || (y === ey && m <= em)); guard++) {
    const beFull = y + 543;
    const beShort = String(beFull).slice(-2);
    hints.push(`"${THAI_SHORT_MONTHS[m - 1]} ${beShort}"`, `"${THAI_FULL_MONTHS[m - 1]} ${beFull}"`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return hints.join(', ');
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

export type ScannerTargetSection = 'schedules' | 'projects' | 'fanclubs' | 'food_support';

const VALID_PROJECT_CATEGORIES = new Set([
  'shows',
  'guest_appearances',
  'movies',
  'music_videos',
  'partner_brands',
  'owned_brands',
]);

const VALID_PROJECT_ARTISTS = new Set(['jimmysea', 'jimmy', 'sea', 'avocean']);

const VALID_PROJECT_STATUSES = new Set(['released', 'upcoming', 'ongoing', 'active', 'guest']);

const VALID_CLUB_ACTORS = new Set([
  'duo',
  'everyone',
  'jimmysea',
  'jimmy',
  'sea',
  'avocean',
  'jimmy_avocean',
  'sea_avocean',
]);

const VALID_SOCIAL_PLATFORMS = new Set([
  'x',
  'instagram',
  'threads',
  'tiktok',
  'facebook',
  'line',
  'line_openchat',
  'whatsapp',
  'telegram',
  'discord',
  'youtube',
  'weibo',
  'web',
  'email',
]);

const VALID_FANCLUB_EVENT_CATEGORIES = new Set([
  'cup_sleeve',
  'donation_drive',
  'watch_party',
  'gathering',
  'concert_support',
  'charity',
  'exhibit',
  'birthday',
  'other',
]);

const VALID_SUPPORT_TYPES = new Set([
  'food_truck',
  'coffee_cart',
  'snack_boxes',
  'flower_stand',
  'custom_cake',
  'gifting',
  'led_billboard',
  'other',
]);

const VALID_FOOD_STATUSES = new Set(['open', 'reached', 'delivered']);

interface HydratedSocialThread {
  sourceUrl: string;
  platform: 'x' | 'instagram' | 'youtube';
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

const YOUTUBE_VIDEO_URL_REGEX =
  /^https?:\/\/(?:www\.|m\.|music\.)?(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})(?:[?&#/].*)?$/i;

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

function extractYouTubeVideoId(url: string): string | null {
  const match = url.trim().match(YOUTUBE_VIDEO_URL_REGEX);
  return match ? match[1] : null;
}

async function hydrateYouTubeVideo(rawUrl: string): Promise<HydratedSocialThread | null> {
  const videoId = extractYouTubeVideoId(rawUrl);
  if (!videoId) return null;
  const canonicalUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
  const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalUrl)}&format=json`;
  const thumbMaxRes = `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`;
  const thumbHq = `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;

  try {
    const resp = await fetch(oembedUrl, {
      method: 'GET',
      headers: { 'User-Agent': 'aistudio-build' },
      signal: AbortSignal.timeout(6000),
    });
    if (!resp.ok) return null;
    const json = (await resp.json()) as any;
    const title = typeof json?.title === 'string' ? json.title.trim() : '';
    const author = typeof json?.author_name === 'string' ? json.author_name.trim() : 'YouTube';
    const oembedThumb = sanitizePublicWebUrl(json?.thumbnail_url);
    const photos: string[] = [];
    for (const candidate of [thumbMaxRes, oembedThumb, thumbHq]) {
      if (candidate && !photos.includes(candidate)) photos.push(candidate);
    }
    const text = title ? `${title}\nChannel: ${author}\nURL: ${canonicalUrl}` : `YouTube video (${canonicalUrl})`;
    return {
      sourceUrl: canonicalUrl,
      platform: 'youtube',
      authorHandle: author,
      parts: [{ url: canonicalUrl, text, photos }],
      allPhotos: photos,
      combinedText: text,
    };
  } catch {
    return null;
  }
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
      signal: AbortSignal.timeout(4000),
    });
    const loc = resp.headers.get('location');
    if (!loc) return null;
    let candidate = sanitizePublicWebUrl(loc);
    if (!candidate) return null;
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

async function hydrateXStatusThread(rawUrl: string): Promise<HydratedSocialThread | null> {
  const match = rawUrl.trim().match(X_STATUS_URL_REGEX);
  if (!match) return null;

  const [, initialUser, initialId] = match;
  const parts: Array<{ url: string; text: string; photos: string[] }> = [];
  const visitedIds = new Set<string>();
  let currentUser = initialUser;
  let currentId: string | null = initialId;
  let rootAuthorLower = initialUser.toLowerCase();

  for (let depth = 0; depth < 5 && currentId && !visitedIds.has(currentId); depth++) {
    visitedIds.add(currentId);
    const apiUrl = `https://api.fxtwitter.com/${encodeURIComponent(currentUser)}/status/${encodeURIComponent(currentId)}`;
    try {
      const resp = await fetch(apiUrl, {
        method: 'GET',
        headers: { 'User-Agent': 'aistudio-build' },
        signal: AbortSignal.timeout(12000),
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

  try {
    const resp = await fetch(embedUrl, {
      method: 'GET',
      headers: {
        'User-Agent': 'curl/8.0',
        'Accept-Language': 'en-US,en;q=0.9,th;q=0.8',
      },
      signal: AbortSignal.timeout(8000),
    });
    if (resp.ok) {
      const html = await resp.text();

      const userMatch = html.match(/<a[^>]+class="[^"]*CaptionUsername[^"]*"[^>]*>([^<]+)<\/a>/i);
      if (userMatch?.[1]) {
        authorHandle = decodeHtmlEntities(userMatch[1]).trim().replace(/^@/, '');
      }

      const embedImgTags = [...html.matchAll(/<img[^>]+class="[^"]*EmbeddedMediaImage[^"]*"[^>]*>/gi)];
      for (const m of embedImgTags) {
        const srcMatch = m[0].match(/src="([^"]+)"/i);
        if (srcMatch?.[1]) {
          pushPhoto(decodeHtmlEntities(srcMatch[1]));
        }
      }

      const displayMatches = [
        ...html.matchAll(/\\"display_url\\":\\"(https:[^"\\]+)\\"/g),
        ...html.matchAll(/"display_url":"(https:[^"]+)"/g),
      ];
      for (const dm of displayMatches) {
        if (dm[1]) {
          pushPhoto(dm[1].replace(/\\u0026/g, '&').replace(/\\\//g, '/'));
        }
      }

      const capStart = html.indexOf('class="Caption"');
      if (capStart !== -1) {
        const openEnd = html.indexOf('>', capStart);
        if (openEnd !== -1) {
          const slice = html.slice(openEnd + 1, openEnd + 12000);
          const stopIdx = slice.search(/<div[^>]+class="[^"]*CaptionComments[^"]*"|<\/div>\s*<div[^>]+class="[^"]*Footer/i);
          let rawCaptionHtml = stopIdx !== -1 ? slice.slice(0, stopIdx) : slice.split('</div>')[0];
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

  if (!captionText || photos.length === 0) {
    try {
      const resp = await fetch(canonicalUrl, {
        method: 'GET',
        headers: {
          'User-Agent': 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
          'Accept-Language': 'en-US,en;q=0.9,th;q=0.8',
        },
        signal: AbortSignal.timeout(8000),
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
  'fan', 'show', 'special', 'day', 'tour', 'present', 'presents', 'new',
]);

// Runtime-agnostic server translation handler (works in Node Express and Cloudflare Workers)
export async function runServerTranslate(
  body: Record<string, any>,
  apiKey?: string
): Promise<ApiHandlerResult> {
  try {
    const { text, lines, targetLang, targetLangName } = body || {};
    if ((!text || typeof text !== 'string') && (!Array.isArray(lines) || lines.length === 0)) {
      return { status: 400, payload: { error: 'Text string or lines array is required' } };
    }
    if (!apiKey) {
      return { status: 503, payload: { error: 'GEMINI_API_KEY not configured on server' } };
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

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
          return {
            status: 200,
            payload: {
              lines: parsed.map((item: unknown) => (typeof item === 'string' ? item : String(item ?? ''))),
            },
          };
        }
      } catch {
        // Fall through to single-text mode
      }
      if (!text || typeof text !== 'string') {
        return { status: 502, payload: { error: 'Structured translation count mismatch' } };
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
    return { status: 200, payload: { translation } };
  } catch (error: any) {
    console.error('Server translation error:', error);
    return {
      status: 500,
      payload: { error: error?.message || 'Failed to translate description' },
    };
  }
}

function inferSocialPlatformFromUrl(url: string): string {
  const lower = url.toLowerCase();
  if (lower.includes('x.com') || lower.includes('twitter.com')) return 'x';
  if (lower.includes('instagram.com')) return 'instagram';
  if (lower.includes('threads.net') || lower.includes('threads.com')) return 'threads';
  if (lower.includes('tiktok.com')) return 'tiktok';
  if (lower.includes('facebook.com') || lower.includes('fb.com') || lower.includes('fb.me')) return 'facebook';
  if (lower.includes('line.me/ti/g2') || lower.includes('openchat')) return 'line_openchat';
  if (lower.includes('line.me') || lower.includes('lin.ee')) return 'line';
  if (lower.includes('whatsapp.com') || lower.includes('wa.me')) return 'whatsapp';
  if (lower.includes('t.me') || lower.includes('telegram.')) return 'telegram';
  if (lower.includes('discord.gg') || lower.includes('discord.com')) return 'discord';
  if (lower.includes('youtube.com') || lower.includes('youtu.be')) return 'youtube';
  if (lower.includes('weibo.com')) return 'weibo';
  if (lower.startsWith('mailto:')) return 'email';
  return 'web';
}

function inferProjectWatchPlatform(url: string): { platform: string; label: string } {
  const lower = url.toLowerCase();
  if (lower.includes('youtube.com') || lower.includes('youtu.be')) return { platform: 'YouTube', label: 'YouTube' };
  if (lower.includes('spotify.com')) return { platform: 'Spotify', label: 'Spotify' };
  if (lower.includes('music.apple.com') || lower.includes('apple.com')) return { platform: 'Apple Music', label: 'Apple Music' };
  if (lower.includes('netflix.com')) return { platform: 'Netflix', label: 'Netflix' };
  if (lower.includes('viki.com')) return { platform: 'Viki', label: 'Viki' };
  if (lower.includes('iq.com') || lower.includes('iqiyi.com')) return { platform: 'iQiyi', label: 'iQIYI' };
  if (lower.includes('viu.com')) return { platform: 'Viu', label: 'Viu' };
  if (lower.includes('wetv.')) return { platform: 'WeTV', label: 'WeTV' };
  if (lower.includes('gagaoolala.com')) return { platform: 'GagaOOLala', label: 'GagaOOLala' };
  if (lower.includes('disneyplus.com') || lower.includes('hotstar.com')) return { platform: 'Disney+', label: 'Disney+' };
  if (lower.includes('trueid.')) return { platform: 'TrueID', label: 'TrueID' };
  if (lower.includes('oned.net') || lower.includes('one31.')) return { platform: 'One31', label: 'oneD' };
  if (lower.includes('bilibili.')) return { platform: 'Bilibili', label: 'Bilibili' };
  if (lower.includes('gmm-tv.com')) return { platform: 'GMMTV', label: 'GMMTV' };
  if (lower.includes('instagram.com')) return { platform: 'Instagram', label: 'Instagram' };
  if (lower.includes('x.com') || lower.includes('twitter.com')) return { platform: 'X', label: 'X / Twitter' };
  if (lower.includes('tiktok.com')) return { platform: 'TikTok', label: 'TikTok' };
  if (lower.includes('facebook.com')) return { platform: 'Facebook', label: 'Facebook' };
  return { platform: 'Website', label: 'Official Link' };
}

function normalizeTextForDupMatch(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9\u0E00-\u0E7F]+/g, ' ')
    .trim();
}

function extractDistinctDupTokens(str: string): string[] {
  return normalizeTextForDupMatch(str)
    .split(' ')
    .filter((w) => w.length >= 3 && !GENERIC_DUP_STOPWORDS.has(w));
}

function sanitizeNumberValue(raw: unknown, fallback = 0): number {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) return Math.round(raw);
  if (typeof raw === 'string') {
    const cleaned = raw.replace(/[^0-9.]/g, '');
    const parsed = Number(cleaned);
    if (Number.isFinite(parsed) && parsed >= 0) return Math.round(parsed);
  }
  return fallback;
}

// Handles Owner-Only scanning for Projects, Fan Clubs (and Fan Club Events), and Food Support
async function runNonScheduleHubScan(params: {
  ai: GoogleGenAI;
  section: 'projects' | 'fanclubs' | 'food_support';
  safeFocus: 'all' | 'jimmy' | 'sea' | 'avocean';
  safeTopic: string;
  projectCategoryFocus: string;
  todayBkk: string;
  sanitizedSourceUrls: string[];
  hydratedInputThreads: HydratedSocialThread[];
  hydratedSourceUrlSet: Set<string>;
  existingItems: Array<{ id?: string; title: string; subtitle?: string; link?: string }>;
  existingFanClubs: Array<{ id: string; name: string; handle?: string }>;
}): Promise<ApiHandlerResult> {
  const {
    ai,
    section,
    safeFocus,
    safeTopic,
    projectCategoryFocus,
    todayBkk,
    sanitizedSourceUrls,
    hydratedInputThreads,
    hydratedSourceUrlSet,
    existingItems,
    existingFanClubs,
  } = params;

  const targetArtistsText =
    safeFocus === 'jimmy'
      ? 'Jimmy Jitaraphol Potiwihok (จิมมี่ จิตรพล, @jimmyyjp_, GMMTV)'
      : safeFocus === 'sea'
        ? 'Sea Tawinan Anukoolprasert (ซี ทวินันท์, @sea_tawinan, GMMTV)'
        : safeFocus === 'avocean'
          ? 'Avocean (อะโวเชี่ยน, @avocean_GMMTV, JimmySea official GMMTV mascot)'
          : 'Jimmy Jitaraphol Potiwihok (จิมมี่ จิตรพล, @jimmyyjp_), Sea Tawinan Anukoolprasert (ซี ทวินันท์, @sea_tawinan), JimmySea (จิมมี่ซี), and Avocean (อะโวเชี่ยน, @avocean_GMMTV)';

  const existingListText =
    existingItems.length > 0
      ? existingItems
          .slice(0, 120)
          .map((item) => `- ${item.title}${item.subtitle ? ` (${item.subtitle})` : ''}`)
          .join('\n')
      : '(none provided)';

  const existingClubsListText =
    existingFanClubs.length > 0
      ? existingFanClubs
          .slice(0, 80)
          .map((c) => `- [id: ${c.id}] ${c.name}${c.handle ? ` (${c.handle})` : ''}`)
          .join('\n')
      : '(none provided)';

  const sourceUrlsSection =
    sanitizedSourceUrls.length > 0
      ? `\nSPECIFIC POST / PAGE URLS PROVIDED BY THE OWNER:\n${sanitizedSourceUrls.map((u, idx) => `${idx + 1}. ${u}`).join('\n')}\n`
      : '';

  const hydratedContextSection =
    hydratedInputThreads.length > 0
      ? `\nEXTRACTED FULL POST / THREAD & PHOTO DATA FROM PROVIDED LINKS:\n${hydratedInputThreads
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

  let prompt = '';
  let sectionWindowLabel = '';

  if (section === 'projects') {
    const safeCatHint =
      projectCategoryFocus && projectCategoryFocus !== 'all' && VALID_PROJECT_CATEGORIES.has(projectCategoryFocus)
        ? `Category focus: "${projectCategoryFocus}".`
        : 'All project categories (shows, guest_appearances, movies, music_videos, owned_brands, partner_brands).';

    sectionWindowLabel =
      sanitizedSourceUrls.length > 0 ? 'Direct Post / Link Extraction (Projects)' : 'Web Discovery • Projects & Ventures';

    const projectsSchema = `Return ONLY a valid JSON object matching this exact structure (no markdown commentary outside the JSON):
{
  "scanNote": "1-2 short sentences summarizing what projects, series, music videos, guest appearances, or brand deals were found.",
  "projects": [
    {
      "title": "Official Project / Show / MV / Brand Title in original language (do NOT translate)",
      "englishTitle": "English title if different from title, otherwise empty string",
      "thaiTitle": "Thai script title if applicable, otherwise empty string",
      "category": "shows | guest_appearances | movies | music_videos | owned_brands | partner_brands",
      "artist": "jimmysea | jimmy | sea | avocean",
      "status": "released | upcoming | ongoing | active | guest",
      "year": "e.g. 2026 or Dec 2026 – Feb 2027",
      "releaseDate": "YYYY-MM-DD if known, otherwise empty string",
      "role": "General role or endorsement title (e.g. Presenter, Friend of the Brand, Guest)",
      "jimmyRole": "Jimmy's character/role if duo drama/movie, otherwise empty string",
      "seaRole": "Sea's character/role if duo drama/movie, otherwise empty string",
      "director": "Director name if drama/movie/MV, otherwise empty string",
      "episodeCount": "Episode count if series (e.g. 12 Episodes), otherwise empty string",
      "platform": "Primary platform/channel (e.g. GMM25, YouTube, Netflix, iQIYI, Brand Campaign)",
      "description": "Full original-language post/synopsis/announcement verbatim (DO NOT translate to English).",
      "posterUrls": ["https://..."],
      "primaryLink": "https://...",
      "watchLinks": [{ "label": "YouTube / Official Trailer / Spotify / Brand Page", "platform": "YouTube", "url": "https://..." }],
      "twitterUrl": "https://x.com/... if official show/brand X account",
      "instagramUrl": "https://instagram.com/... if official show/brand IG account",
      "officialWebsiteUrl": "https://... if official website",
      "tags": ["GMMTV", "2026"],
      "sourceName": "X (@GMMTV) / YouTube / Instagram / Brand",
      "confidence": "high"
    }
  ]
}`;

    prompt =
      sanitizedSourceUrls.length > 0
        ? `You are a factual filmography, music, and brand-partnership extractor for Thai GMMTV actors Jimmy Jitaraphol, Sea Tawinan, JimmySea, and their official mascot Avocean.
Today in Bangkok (UTC+7) is ${todayBkk}.
Extract EVERY real project (TV series/drama, guest appearance/variety show, movie, music video/OST/single, owned brand venture, or partner brand endorsement/presenter deal) announced in the specific URL(s) provided below.
${safeTopic ? `Extra focus / notes: "${safeTopic}"` : ''}${sourceUrlsSection}${hydratedContextSection}

CRITICAL EXTRACTION RULES:
1. PRESERVE ORIGINAL LANGUAGE VERBATIM: Keep "title" and "description" in the EXACT original language, emojis, spacing, line breaks, and URLs of the post/announcement. NEVER translate Thai or other languages into English.
2. INCLUDE EVERY PHOTO: Put ALL attached photo URLs from the post/thread/video into "posterUrls" verbatim.
3. CATEGORY: Choose ONLY one of: "shows" (main lead dramas/series), "guest_appearances" (variety/talk shows/guest roles), "movies" (theatrical/films), "music_videos" (OSTs/singles/MVs), "owned_brands" (personal businesses like Jimmy's/Sea's own brands), "partner_brands" (brand ambassadors, presenters, collabs, endorsements).
4. ARTIST: Choose ONLY one of: "jimmysea" (both Jimmy & Sea), "jimmy", "sea", or "avocean".
5. STATUS: Choose ONLY one of: "released", "upcoming", "ongoing", "active", "guest".
6. LINKS: Put the source link or official video/page link into "primaryLink", and include verified streaming/watch/brand links in "watchLinks", plus official social links if present.

${projectsSchema}`
        : `You are a factual filmography, music, and brand-partnership researcher for ${targetArtistsText}.
Today in Bangkok (UTC+7) is ${todayBkk}.
${safeCatHint}
${safeTopic ? `Extra search focus: "${safeTopic}"` : ''}
Search the web in English and Thai for NEWLY ANNOUNCED or MISSING series/dramas, guest appearances/variety shows, movies, music videos/OSTs/singles, owned brands, and partner brand endorsements/presenters for ${targetArtistsText} that are NOT already in the existing catalog below.

CRITICAL RULES:
1. STRICTLY EXCLUDE ALREADY-CATALOGED PROJECTS listed below.
2. PRESERVE ORIGINAL LANGUAGE: Keep original-language titles/descriptions verbatim without translating.
3. STRICT FACTUALITY: Only return REAL, verifiable projects from your web search. Never invent titles, roles, or URLs. If no new projects are found, return "projects": [].
4. Convert Thai Buddhist years accurately (2569 = 2026; 2570 = 2027).

Already in Projects Hub (DO NOT REPEAT THESE):
${existingListText}

${projectsSchema}`;
  } else if (section === 'fanclubs') {
    sectionWindowLabel =
      sanitizedSourceUrls.length > 0 ? 'Direct Post / Link Extraction (Fan Clubs)' : 'Web Discovery • Fan Clubs & Fan Events';

    const fanClubsSchema = `Return ONLY a valid JSON object matching this exact structure (no markdown commentary outside the JSON):
{
  "scanNote": "1-2 short sentences summarizing what fan clubs or fan club events/projects were found.",
  "fanClubs": [
    {
      "entryType": "club | club_event",
      "confidence": "high",
      "sourceName": "X (@handle) / Instagram / Facebook",
      "sourceLink": "https://...",
      "posterUrls": ["https://..."],
      "club": {
        "name": "Fan Club Name in original language",
        "handle": "@handle",
        "actor": "everyone | jimmysea | duo | jimmy | sea | avocean | jimmy_avocean | sea_avocean",
        "countryCode": "TH | PH | JP | CN | HK | TW | VN | ID | MY | SG | KR | US | LATAM | GLOBAL",
        "countryName": "Thailand | Philippines | Global / International | etc.",
        "city": "Optional city (e.g. Bangkok, Manila)",
        "flagEmoji": "🇹🇭",
        "description": "Original-language bio / introduction verbatim (DO NOT translate).",
        "socials": [{ "platform": "x | instagram | tiktok | facebook | youtube | line | line_openchat | telegram | discord | weibo | threads | web", "label": "X / Twitter", "url": "https://..." }],
        "hashtags": "#JimmySea #AVOCEAN",
        "tags": ["Official", "Fanbase"]
      },
      "clubEvent": {
        "clubName": "Organizing Fan Club Name",
        "clubHandle": "@organizer_handle",
        "matchedClubId": "Exact id from Existing Fan Clubs list if this organizer matches one, otherwise empty string",
        "title": "Fan Event / Cup Sleeve / Birthday Cafe / Watch Party Title in original language",
        "category": "cup_sleeve | donation_drive | watch_party | gathering | concert_support | charity | exhibit | birthday | other",
        "date": "YYYY-MM-DD",
        "endDate": "YYYY-MM-DD if multi-day, otherwise empty string",
        "time": "e.g. 11:00 AM - 5:00 PM",
        "location": "Physical cafe / venue / city (leave empty string if online-only)",
        "locationUrl": "https://www.google.com/maps/... for physical venue (empty if online-only)",
        "description": "Full original-language announcement verbatim (DO NOT translate).",
        "link": "https://...",
        "donationUrl": "https://... if donation/order/RSVP form link exists",
        "hasFundraisingGoal": false,
        "targetAmount": 0,
        "currentAmount": 0,
        "currency": "THB"
      }
    }
  ]
}`;

    prompt =
      sanitizedSourceUrls.length > 0
        ? `You are a factual fan-community extractor for the official fan hub of Thai GMMTV actors Jimmy Jitaraphol, Sea Tawinan, JimmySea, and their mascot Avocean.
Today in Bangkok (UTC+7) is ${todayBkk}.
Inspect the pasted link(s) below and extract either:
- "entryType": "club_event" — if the post announces a fan club event, cup sleeve cafe, birthday cafe/exhibit, watch party, gathering, fan giveaway, charity/donation drive, or concert fan support project organized by a fanbase! Fill "clubEvent" (and match "matchedClubId" against Existing Fan Clubs if the organizer matches one; also fill "club" with basic organizer details in case the Owner wants to create a new club entry).
- "entryType": "club" — if the link is a fan club profile/introduction/directory announcement for a JimmySea / Jimmy / Sea / Avocean fanbase! Fill "club".
${safeTopic ? `Extra focus / notes: "${safeTopic}"` : ''}${sourceUrlsSection}${hydratedContextSection}

Existing Fan Clubs in Hub (match "matchedClubId" when an event belongs to one of these):
${existingClubsListText}

CRITICAL EXTRACTION RULES:
1. PRESERVE ORIGINAL LANGUAGE, EMOJIS & SPACING VERBATIM: NEVER translate Thai, Japanese, Chinese, Tagalog, Spanish, etc. into English! Keep original text intact in "description" and "title".
2. INCLUDE EVERY ATTACHED PHOTO from the post/thread in "posterUrls" verbatim.
3. For physical venues (cafes, malls, halls), include "location" and search for a verified Google Maps URL in "locationUrl".
4. Convert Thai Buddhist Era years accurately (2569 / 69 = 2026; 2570 / 70 = 2027) to YYYY-MM-DD.

${fanClubsSchema}`
        : `You are a factual fan-community researcher for ${targetArtistsText}.
Today in Bangkok (UTC+7) is ${todayBkk}.
${safeTopic ? `Extra search focus: "${safeTopic}"` : ''}
Search the web in English and Thai for:
1. Active JimmySea / Jimmy / Sea / Avocean official or regional fan clubs / fanbases NOT already listed below ("entryType": "club").
2. Newly announced fan club events (cup sleeve cafes, birthday projects, watch parties, gatherings, concert fan projects, fan exhibits) ("entryType": "club_event").

Existing Fan Clubs in Hub (DO NOT repeat existing clubs as entryType "club"; DO match "matchedClubId" if an event is organized by one of them):
${existingClubsListText}

CRITICAL RULES:
1. PRESERVE ORIGINAL LANGUAGE VERBATIM (do NOT translate).
2. STRICT FACTUALITY: Only return real, verifiable fan clubs or fan events from search results. Never invent handles, dates, or links. If nothing new is found, return "fanClubs": [].
3. Convert Thai Buddhist years accurately (2569 = 2026; 2570 = 2027).

${fanClubsSchema}`;
  } else {
    // section === 'food_support'
    sectionWindowLabel =
      sanitizedSourceUrls.length > 0 ? 'Direct Post / Link Extraction (Food Support)' : 'Web Discovery • Food Support Projects';

    const foodSchema = `Return ONLY a valid JSON object matching this exact structure (no markdown commentary outside the JSON):
{
  "scanNote": "1-2 short sentences summarizing what food support / coffee truck / flower stand / gifting / LED projects were found.",
  "foodProjects": [
    {
      "title": "Food Support / Project Title in original language (do NOT translate)",
      "actor": "everyone | jimmysea | duo | jimmy | sea | avocean | jimmy_avocean | sea_avocean",
      "supportType": "food_truck | coffee_cart | snack_boxes | flower_stand | custom_cake | gifting | led_billboard | other",
      "customSupportType": "Only if supportType is other, otherwise empty string",
      "status": "open | reached | delivered",
      "eventName": "Related drama filming, fan meeting, birthday, or event name",
      "eventDate": "YYYY-MM-DD if known, otherwise empty string",
      "deadline": "YYYY-MM-DD donation deadline if announced, otherwise empty string",
      "location": "Venue / filming location / city if known",
      "countryCode": "TH | PH | HK | JP | CN | TW | VN | GLOBAL",
      "countryName": "Thailand | Philippines | Hong Kong | Global / International | etc.",
      "flagEmoji": "🇹🇭",
      "organizerName": "Fanbase or organizer name",
      "organizerContactUrl": "https://x.com/... or IG/contact link of organizer",
      "description": "Full original-language post/thread announcement verbatim (DO NOT translate).",
      "targetAmount": 0,
      "currentAmount": 0,
      "currency": "THB | PHP | USD | HKD | JPY | CNY | VND | IDR | MYR | SGD",
      "donationUrl": "https://... donation form / Ko-fi / PayPal / bank info post URL",
      "announcementUrl": "https://... original X/IG/FB post URL",
      "proofPhotos": ["https://..."],
      "deliveryNotes": "Any delivery confirmation or menu summary in original language if already delivered, otherwise empty string",
      "hashtags": "#JimmySea #AVOCEAN",
      "tags": ["FoodSupport"],
      "sourceName": "X (@handle) / Instagram / Facebook",
      "confidence": "high"
    }
  ]
}`;

    prompt =
      sanitizedSourceUrls.length > 0
        ? `You are a factual fan Food Support & Gifting project extractor for Thai GMMTV actors Jimmy Jitaraphol, Sea Tawinan, JimmySea, and their mascot Avocean.
Today in Bangkok (UTC+7) is ${todayBkk}.
Extract EVERY real food support, coffee truck, snack box, flower stand, custom cake, gifting, or LED billboard fan support project announced in the link(s) provided below.
${safeTopic ? `Extra focus / notes: "${safeTopic}"` : ''}${sourceUrlsSection}${hydratedContextSection}

CRITICAL EXTRACTION RULES:
1. PRESERVE ORIGINAL LANGUAGE, EMOJIS & SPACING VERBATIM: NEVER translate Thai or other languages into English in "title", "description", or "deliveryNotes".
2. INCLUDE EVERY ATTACHED PHOTO from the post/thread in "proofPhotos" verbatim.
3. SUPPORT TYPE: Choose ONLY one of: "food_truck", "coffee_cart", "snack_boxes", "flower_stand", "custom_cake", "gifting", "led_billboard", "other".
4. STATUS: "open" (still accepting donations/upcoming), "reached" (goal reached/closed awaiting delivery), or "delivered" (already delivered with proof photos).
5. AMOUNTS & CURRENCY: Extract numeric "targetAmount" and "currentAmount" if explicitly stated (otherwise 0), and the 3-letter currency code (default "THB").
6. Convert Thai Buddhist years accurately (2569 / 69 = 2026; 2570 / 70 = 2027) to YYYY-MM-DD for "eventDate" and "deadline".

${foodSchema}`
        : `You are a factual fan Food Support & Gifting researcher for ${targetArtistsText}.
Today in Bangkok (UTC+7) is ${todayBkk}.
${safeTopic ? `Extra search focus: "${safeTopic}"` : ''}
Search the web in English and Thai (e.g. "Food Support JimmySea", "ฟู้ดซัพพอร์ต จิมมี่ซี", "JimmySea coffee truck", "Avocean food support", "JimmySea birthday LED project") for NEWLY ANNOUNCED or RECENT fan food support, coffee carts, snack boxes, flower stands, cakes, gifting, or LED billboard projects NOT already listed below.

Already in Food Support Hub (DO NOT REPEAT THESE):
${existingListText}

CRITICAL RULES:
1. PRESERVE ORIGINAL LANGUAGE VERBATIM (do NOT translate).
2. STRICT FACTUALITY: Only return real, verifiable support projects found in search. Never invent amounts, organizers, or URLs. If nothing new is found, return "foodProjects": [].
3. Convert Thai Buddhist years accurately (2569 = 2026; 2570 = 2027).

${foodSchema}`;
  }

  const allSourceUrlsHydrated =
    sanitizedSourceUrls.length > 0 && sanitizedSourceUrls.every((u) => hydratedSourceUrlSet.has(u));

  let resp: any;
  if (sanitizedSourceUrls.length > 0 && !allSourceUrlsHydrated) {
    try {
      resp = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }, { urlContext: {} }],
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
    } catch {
      resp = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
    }
  } else {
    resp = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });
  }

  const rawText = resp?.text?.trim() || '';
  const parsed = extractJsonObject(rawText);
  const modelNote = typeof parsed?.scanNote === 'string' ? parsed.scanNote.trim().slice(0, 260) : '';

  const groundingSources: Array<{ title: string; uri: string }> = [];
  const seenUris = new Set<string>();
  for (const u of sanitizedSourceUrls) {
    seenUris.add(u);
    groundingSources.push({ title: u, uri: u });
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

  // Helper to hydrate & enrich any candidate with verbatim X/IG/YouTube text & photos
  const xHydrationByStatusId = new Map<string, HydratedSocialThread | null>();
  const igHydrationByShortcode = new Map<string, HydratedSocialThread | null>();
  const ytHydrationById = new Map<string, HydratedSocialThread | null>();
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
    } else if (th.platform === 'youtube') {
      const vid = extractYouTubeVideoId(th.sourceUrl);
      if (vid) ytHydrationById.set(vid, th);
    }
  }

  const enrichWithHydratedMedia = async (
    candidateUrls: string[],
    rawPhotos: unknown[],
    fallbackDescription: string,
    totalCandidatesCount: number
  ): Promise<{ photos: string[]; description: string }> => {
    const photos: string[] = [];
    const addPhoto = (u: unknown) => {
      const clean = sanitizePublicWebUrl(u);
      if (clean && !photos.includes(clean) && photos.length < 12) photos.push(clean);
    };
    for (const p of rawPhotos) addPhoto(p);

    const matchedTexts: string[] = [];
    const seenUrls = new Set<string>();

    for (const u of candidateUrls.slice(0, 4)) {
      if (X_STATUS_URL_REGEX.test(u)) {
        const sid = extractXStatusId(u);
        if (!sid) continue;
        let hydrated = xHydrationByStatusId.get(sid);
        if (hydrated === undefined) {
          hydrated = await hydrateXStatusThread(u);
          xHydrationByStatusId.set(sid, hydrated);
        }
        if (hydrated) {
          for (const ph of hydrated.allPhotos) addPhoto(ph);
          for (const part of hydrated.parts) {
            const key = part.url.toLowerCase();
            if (part.text && !seenUrls.has(key)) {
              seenUrls.add(key);
              matchedTexts.push(part.text);
            }
          }
        }
      } else if (INSTAGRAM_POST_URL_REGEX.test(u)) {
        const sc = extractInstagramShortcode(u);
        if (!sc) continue;
        let hydrated = igHydrationByShortcode.get(sc);
        if (hydrated === undefined) {
          hydrated = await hydrateInstagramPost(u);
          igHydrationByShortcode.set(sc, hydrated);
        }
        if (hydrated) {
          for (const ph of hydrated.allPhotos) addPhoto(ph);
          for (const part of hydrated.parts) {
            const key = part.url.toLowerCase();
            if (part.text && !seenUrls.has(key)) {
              seenUrls.add(key);
              matchedTexts.push(part.text);
            }
          }
        }
      } else if (YOUTUBE_VIDEO_URL_REGEX.test(u)) {
        const vid = extractYouTubeVideoId(u);
        if (!vid) continue;
        let hydrated = ytHydrationById.get(vid);
        if (hydrated === undefined) {
          hydrated = await hydrateYouTubeVideo(u);
          ytHydrationById.set(vid, hydrated);
        }
        if (hydrated) {
          for (const ph of hydrated.allPhotos) addPhoto(ph);
        }
      }
    }

    let description = fallbackDescription;
    if (matchedTexts.length > 0) {
      description = matchedTexts.join('\n\n').slice(0, 5000);
    } else if (totalCandidatesCount === 1 && hydratedInputThreads.length > 0) {
      const fbTexts: string[] = [];
      for (const th of hydratedInputThreads) {
        for (const ph of th.allPhotos) addPhoto(ph);
        if (th.platform !== 'youtube') {
          for (const part of th.parts) {
            if (part.text) fbTexts.push(part.text);
          }
        }
      }
      if (fbTexts.length > 0) {
        description = fbTexts.join('\n\n').slice(0, 5000);
      }
    }

    return { photos, description };
  };

  const findDuplicateInExisting = (title: string, links: string[]): string | undefined => {
    const normTitle = normalizeTextForDupMatch(title);
    const titleDistinct = new Set(extractDistinctDupTokens(title));
    const candXIds = new Set(links.map((u) => extractXStatusId(u)).filter((id): id is string => Boolean(id)));
    const candIgIds = new Set(links.map((u) => extractInstagramShortcode(u)).filter((id): id is string => Boolean(id)));
    const candYtIds = new Set(links.map((u) => extractYouTubeVideoId(u)).filter((id): id is string => Boolean(id)));

    for (const ex of existingItems) {
      if (ex.link) {
        const exX = extractXStatusId(ex.link);
        const exIg = extractInstagramShortcode(ex.link);
        const exYt = extractYouTubeVideoId(ex.link);
        if (
          links.some((u) => u.toLowerCase() === ex.link!.toLowerCase()) ||
          (exX && candXIds.has(exX)) ||
          (exIg && candIgIds.has(exIg)) ||
          (exYt && candYtIds.has(exYt))
        ) {
          return ex.title;
        }
      }
      const normEx = normalizeTextForDupMatch(ex.title);
      if (!normEx || !normTitle) continue;
      if (normEx === normTitle || (normTitle.length >= 5 && (normEx.includes(normTitle) || normTitle.includes(normEx)))) {
        return ex.title;
      }
      const exDistinct = extractDistinctDupTokens(ex.title);
      const shared = exDistinct.filter((w) => titleDistinct.has(w)).length;
      if (shared >= 2 && exDistinct.length > 0 && shared / Math.min(exDistinct.length, Math.max(1, titleDistinct.size)) >= 0.65) {
        return ex.title;
      }
    }
    return undefined;
  };

  if (section === 'projects') {
    const rawList: any[] = Array.isArray(parsed?.projects) ? parsed.projects : [];
    const validated: Array<Record<string, unknown>> = [];
    const seenTitles = new Set<string>();

    for (let i = 0; i < rawList.length && validated.length < 20; i++) {
      const item = rawList[i];
      if (!item || typeof item !== 'object') continue;
      const title = sanitizeOptionalString(item.title, 180);
      if (!title) continue;
      const normKey = normalizeTextForDupMatch(title);
      if (seenTitles.has(normKey)) continue;
      seenTitles.add(normKey);

      const category =
        typeof item.category === 'string' && VALID_PROJECT_CATEGORIES.has(item.category.trim())
          ? item.category.trim()
          : 'shows';
      const defaultArtist = safeFocus === 'all' ? 'jimmysea' : safeFocus;
      const artist =
        typeof item.artist === 'string' && VALID_PROJECT_ARTISTS.has(item.artist.trim().toLowerCase())
          ? item.artist.trim().toLowerCase()
          : defaultArtist;
      const status =
        typeof item.status === 'string' && VALID_PROJECT_STATUSES.has(item.status.trim().toLowerCase())
          ? item.status.trim().toLowerCase()
          : category === 'partner_brands' || category === 'owned_brands'
            ? 'active'
            : category === 'guest_appearances'
              ? 'guest'
              : 'upcoming';

      const primaryLink = sanitizeHttpUrl(item.primaryLink) || sanitizedSourceUrls[0] || '';
      const twitterUrl = sanitizeHttpUrl(item.twitterUrl) || undefined;
      const instagramUrl = sanitizeHttpUrl(item.instagramUrl) || undefined;
      const officialWebsiteUrl = sanitizeHttpUrl(item.officialWebsiteUrl) || undefined;

      const watchLinks: Array<{ label: string; platform: string; url: string }> = [];
      const seenWatch = new Set<string>();
      if (Array.isArray(item.watchLinks)) {
        for (const wl of item.watchLinks.slice(0, 8)) {
          if (!wl || typeof wl !== 'object') continue;
          const cleanUrl = sanitizeHttpUrl((wl as any).url);
          if (!cleanUrl || seenWatch.has(cleanUrl.toLowerCase())) continue;
          seenWatch.add(cleanUrl.toLowerCase());
          const inferred = inferProjectWatchPlatform(cleanUrl);
          watchLinks.push({
            label: sanitizeOptionalString((wl as any).label, 60) || inferred.label,
            platform: sanitizeOptionalString((wl as any).platform, 40) || inferred.platform,
            url: cleanUrl,
          });
        }
      }
      if (primaryLink && YOUTUBE_VIDEO_URL_REGEX.test(primaryLink) && !seenWatch.has(primaryLink.toLowerCase())) {
        watchLinks.unshift({ label: 'YouTube', platform: 'YouTube', url: primaryLink });
      }

      const candidateUrls = [primaryLink, ...watchLinks.map((w) => w.url), ...sanitizedSourceUrls].filter(Boolean);
      const { photos, description } = await enrichWithHydratedMedia(
        candidateUrls,
        Array.isArray(item.posterUrls) ? item.posterUrls : [],
        typeof item.description === 'string' ? item.description.trim().slice(0, 5000) : '',
        rawList.length
      );

      const tags = Array.isArray(item.tags)
        ? item.tags
            .map((t: unknown) => (typeof t === 'string' ? t.trim().slice(0, 40) : ''))
            .filter(Boolean)
            .slice(0, 8)
        : [];

      const matchedExistingTitle = findDuplicateInExisting(title, candidateUrls);

      validated.push({
        id: `scan-proj-${Date.now()}-${i}`,
        title,
        englishTitle: sanitizeOptionalString(item.englishTitle, 160),
        thaiTitle: sanitizeOptionalString(item.thaiTitle, 160),
        category,
        artist,
        status,
        year: sanitizeOptionalString(item.year, 80),
        releaseDate: sanitizeOptionalDateKey(item.releaseDate),
        role: sanitizeOptionalString(item.role, 120),
        jimmyRole: sanitizeOptionalString(item.jimmyRole, 120),
        seaRole: sanitizeOptionalString(item.seaRole, 120),
        director: sanitizeOptionalString(item.director, 120),
        episodeCount: sanitizeOptionalString(item.episodeCount, 40),
        platform: sanitizeOptionalString(item.platform, 80),
        description,
        posterUrls: photos,
        primaryLink: primaryLink || undefined,
        watchLinks: watchLinks.length > 0 ? watchLinks : undefined,
        twitterUrl,
        instagramUrl,
        officialWebsiteUrl,
        tags,
        sourceName: sanitizeOptionalString(item.sourceName, 120),
        confidence: item.confidence === 'medium' ? 'medium' : 'high',
        isPossibleDuplicate: Boolean(matchedExistingTitle),
        ...(matchedExistingTitle ? { matchedExistingTitle } : {}),
      });
    }

    validated.sort((a, b) => Number(Boolean(a.isPossibleDuplicate)) - Number(Boolean(b.isPossibleDuplicate)));
    const newCount = validated.filter((p) => !p.isPossibleDuplicate).length;
    const duplicateCount = validated.length - newCount;

    return {
      status: 200,
      payload: {
        section: 'projects',
        scannedAt: new Date().toISOString(),
        windowLabel: sectionWindowLabel,
        scanNote:
          modelNote ||
          (newCount > 0
            ? `Found ${newCount} new project${newCount === 1 ? '' : 's'} ready for your approval.`
            : 'No new projects found beyond what is already in your Projects Hub.'),
        newCount,
        duplicateCount,
        projects: validated,
        groundingSources,
      },
    };
  }

  if (section === 'fanclubs') {
    const rawList: any[] = Array.isArray(parsed?.fanClubs) ? parsed.fanClubs : [];
    const validated: Array<Record<string, unknown>> = [];
    const seenKeys = new Set<string>();

    for (let i = 0; i < rawList.length && validated.length < 20; i++) {
      const item = rawList[i];
      if (!item || typeof item !== 'object') continue;
      const entryType: 'club' | 'club_event' = item.entryType === 'club_event' ? 'club_event' : 'club';
      const sourceLink = sanitizeHttpUrl(item.sourceLink) || sanitizedSourceUrls[0] || '';
      const rawClub = item.club && typeof item.club === 'object' ? item.club : {};
      const rawEv = item.clubEvent && typeof item.clubEvent === 'object' ? item.clubEvent : {};

      if (entryType === 'club_event') {
        const evTitle = sanitizeOptionalString(rawEv.title, 180);
        if (!evTitle) continue;
        const evDate = sanitizeOptionalDateKey(rawEv.date) || todayBkk;
        const key = `ev::${evDate}::${normalizeTextForDupMatch(evTitle)}`;
        if (seenKeys.has(key)) continue;
        seenKeys.add(key);

        const rawEnd = sanitizeOptionalDateKey(rawEv.endDate);
        const endDate = rawEnd && rawEnd > evDate ? rawEnd : undefined;
        const evCategory =
          typeof rawEv.category === 'string' && VALID_FANCLUB_EVENT_CATEGORIES.has(rawEv.category.trim())
            ? rawEv.category.trim()
            : 'other';

        const evLink = sanitizeHttpUrl(rawEv.link) || sourceLink;
        const donationUrl = sanitizeHttpUrl(rawEv.donationUrl) || undefined;
        const rawLoc = sanitizeOptionalString(rawEv.location, 200) || '';
        const isOnline = isOnlineOnlyLocation(rawLoc);
        const location = isOnline ? '' : rawLoc;
        const locationUrl = isOnline
          ? ''
          : sanitizeGoogleMapsUrl(rawEv.locationUrl) || buildGoogleMapsSearchUrl(location);

        const candidateUrls = [evLink, sourceLink, ...sanitizedSourceUrls].filter(Boolean);
        const { photos, description } = await enrichWithHydratedMedia(
          candidateUrls,
          Array.isArray(item.posterUrls) ? item.posterUrls : [],
          typeof rawEv.description === 'string' ? rawEv.description.trim().slice(0, 5000) : '',
          rawList.length
        );

        // Match existing fan club by ID, handle, or name
        let matchedClubId = sanitizeOptionalString(rawEv.matchedClubId, 120);
        if (matchedClubId && !existingFanClubs.some((c) => c.id === matchedClubId)) {
          matchedClubId = undefined;
        }
        const orgName = sanitizeOptionalString(rawEv.clubName, 120) || sanitizeOptionalString(rawClub.name, 120) || '';
        const orgHandle = sanitizeOptionalString(rawEv.clubHandle, 80) || sanitizeOptionalString(rawClub.handle, 80) || '';
        if (!matchedClubId && (orgName || orgHandle)) {
          const normOrg = normalizeTextForDupMatch(orgName);
          const cleanHandle = orgHandle.replace(/^@/, '').toLowerCase();
          const found = existingFanClubs.find((c) => {
            if (cleanHandle && c.handle && c.handle.replace(/^@/, '').toLowerCase() === cleanHandle) return true;
            const normC = normalizeTextForDupMatch(c.name);
            return Boolean(normOrg && normC && (normC === normOrg || normC.includes(normOrg) || normOrg.includes(normC)));
          });
          if (found) matchedClubId = found.id;
        }

        const matchedExistingTitle = findDuplicateInExisting(evTitle, candidateUrls);

        const targetAmount = sanitizeNumberValue(rawEv.targetAmount, 0);
        const currentAmount = sanitizeNumberValue(rawEv.currentAmount, 0);
        const hasFundraisingGoal = Boolean(rawEv.hasFundraisingGoal) || targetAmount > 0;

        validated.push({
          id: `scan-fcev-${Date.now()}-${i}`,
          entryType: 'club_event',
          sourceName: sanitizeOptionalString(item.sourceName, 120),
          sourceLink: evLink || undefined,
          posterUrls: photos,
          confidence: item.confidence === 'medium' ? 'medium' : 'high',
          isPossibleDuplicate: Boolean(matchedExistingTitle),
          ...(matchedExistingTitle ? { matchedExistingTitle } : {}),
          clubEvent: {
            clubName: orgName || 'Fan Club Project',
            clubHandle: orgHandle || undefined,
            matchedClubId: matchedClubId || undefined,
            title: evTitle,
            category: evCategory,
            date: evDate,
            ...(endDate ? { endDate } : {}),
            time: sanitizeOptionalString(rawEv.time, 60),
            location: location || undefined,
            locationUrl: locationUrl || undefined,
            description,
            link: evLink || undefined,
            donationUrl,
            hasFundraisingGoal,
            ...(hasFundraisingGoal
              ? {
                  targetAmount,
                  currentAmount,
                  currency: sanitizeOptionalString(rawEv.currency, 10) || 'THB',
                }
              : {}),
          },
          club: {
            name: orgName || 'New Fan Club',
            handle: orgHandle || undefined,
            actor:
              typeof rawClub.actor === 'string' && VALID_CLUB_ACTORS.has(rawClub.actor.trim())
                ? rawClub.actor.trim()
                : safeFocus === 'all'
                  ? 'everyone'
                  : safeFocus,
            countryCode: sanitizeOptionalString(rawClub.countryCode, 12) || 'GLOBAL',
            countryName: sanitizeOptionalString(rawClub.countryName, 60) || 'Global / International',
            city: sanitizeOptionalString(rawClub.city, 60),
            flagEmoji: sanitizeOptionalString(rawClub.flagEmoji, 8) || '🌐',
            description: sanitizeOptionalString(rawClub.description, 1000) || '',
            socials: evLink
              ? [{ platform: inferSocialPlatformFromUrl(evLink), url: evLink }]
              : [],
          },
        });
      } else {
        const clubName = sanitizeOptionalString(rawClub.name, 140);
        if (!clubName) continue;
        const key = `club::${normalizeTextForDupMatch(clubName)}`;
        if (seenKeys.has(key)) continue;
        seenKeys.add(key);

        const socials: Array<{ platform: string; label?: string; url: string }> = [];
        const seenSoc = new Set<string>();
        if (Array.isArray(rawClub.socials)) {
          for (const s of rawClub.socials.slice(0, 8)) {
            if (!s || typeof s !== 'object') continue;
            const cleanUrl = sanitizeHttpUrl((s as any).url);
            if (!cleanUrl || seenSoc.has(cleanUrl.toLowerCase())) continue;
            seenSoc.add(cleanUrl.toLowerCase());
            const rawPlat = typeof (s as any).platform === 'string' ? (s as any).platform.trim().toLowerCase() : '';
            const platform = VALID_SOCIAL_PLATFORMS.has(rawPlat) ? rawPlat : inferSocialPlatformFromUrl(cleanUrl);
            socials.push({
              platform,
              label: sanitizeOptionalString((s as any).label, 40),
              url: cleanUrl,
            });
          }
        }
        if (sourceLink && !seenSoc.has(sourceLink.toLowerCase())) {
          socials.unshift({ platform: inferSocialPlatformFromUrl(sourceLink), url: sourceLink });
        }

        const candidateUrls = [sourceLink, ...socials.map((s) => s.url), ...sanitizedSourceUrls].filter(Boolean);
        const { photos, description } = await enrichWithHydratedMedia(
          candidateUrls,
          Array.isArray(item.posterUrls) ? item.posterUrls : [],
          typeof rawClub.description === 'string' ? rawClub.description.trim().slice(0, 4000) : '',
          rawList.length
        );

        const matchedExistingTitle = findDuplicateInExisting(clubName, candidateUrls);

        validated.push({
          id: `scan-fc-${Date.now()}-${i}`,
          entryType: 'club',
          sourceName: sanitizeOptionalString(item.sourceName, 120),
          sourceLink: sourceLink || undefined,
          posterUrls: photos,
          confidence: item.confidence === 'medium' ? 'medium' : 'high',
          isPossibleDuplicate: Boolean(matchedExistingTitle),
          ...(matchedExistingTitle ? { matchedExistingTitle } : {}),
          club: {
            name: clubName,
            handle: sanitizeOptionalString(rawClub.handle, 80),
            actor:
              typeof rawClub.actor === 'string' && VALID_CLUB_ACTORS.has(rawClub.actor.trim())
                ? rawClub.actor.trim()
                : safeFocus === 'all'
                  ? 'everyone'
                  : safeFocus,
            countryCode: sanitizeOptionalString(rawClub.countryCode, 12) || 'GLOBAL',
            countryName: sanitizeOptionalString(rawClub.countryName, 60) || 'Global / International',
            city: sanitizeOptionalString(rawClub.city, 60),
            flagEmoji: sanitizeOptionalString(rawClub.flagEmoji, 8) || '🌐',
            description,
            socials,
            hashtags: sanitizeOptionalString(rawClub.hashtags, 200),
            tags: Array.isArray(rawClub.tags)
              ? rawClub.tags
                  .map((t: unknown) => (typeof t === 'string' ? t.trim().slice(0, 40) : ''))
                  .filter(Boolean)
                  .slice(0, 8)
              : [],
          },
        });
      }
    }

    validated.sort((a, b) => Number(Boolean(a.isPossibleDuplicate)) - Number(Boolean(b.isPossibleDuplicate)));
    const newCount = validated.filter((f) => !f.isPossibleDuplicate).length;
    const duplicateCount = validated.length - newCount;

    return {
      status: 200,
      payload: {
        section: 'fanclubs',
        scannedAt: new Date().toISOString(),
        windowLabel: sectionWindowLabel,
        scanNote:
          modelNote ||
          (newCount > 0
            ? `Found ${newCount} new fan club item${newCount === 1 ? '' : 's'} ready for your approval.`
            : 'No new fan clubs or fan club events found beyond what is already in your directory.'),
        newCount,
        duplicateCount,
        fanClubs: validated,
        groundingSources,
      },
    };
  }

  // section === 'food_support'
  const rawList: any[] = Array.isArray(parsed?.foodProjects) ? parsed.foodProjects : [];
  const validated: Array<Record<string, unknown>> = [];
  const seenKeys = new Set<string>();

  for (let i = 0; i < rawList.length && validated.length < 20; i++) {
    const item = rawList[i];
    if (!item || typeof item !== 'object') continue;
    const title = sanitizeOptionalString(item.title, 180);
    if (!title) continue;
    const key = normalizeTextForDupMatch(title);
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);

    const actor =
      typeof item.actor === 'string' && VALID_CLUB_ACTORS.has(item.actor.trim())
        ? item.actor.trim()
        : safeFocus === 'all'
          ? 'everyone'
          : safeFocus;
    const supportType =
      typeof item.supportType === 'string' && VALID_SUPPORT_TYPES.has(item.supportType.trim())
        ? item.supportType.trim()
        : 'food_truck';
    const status =
      typeof item.status === 'string' && VALID_FOOD_STATUSES.has(item.status.trim())
        ? item.status.trim()
        : 'open';

    const announcementUrl = sanitizeHttpUrl(item.announcementUrl) || sanitizedSourceUrls[0] || '';
    const donationUrl = sanitizeHttpUrl(item.donationUrl) || undefined;
    const organizerContactUrl = sanitizeHttpUrl(item.organizerContactUrl) || announcementUrl || undefined;

    const candidateUrls = [announcementUrl, donationUrl || '', ...sanitizedSourceUrls].filter(Boolean);
    const { photos, description } = await enrichWithHydratedMedia(
      candidateUrls,
      Array.isArray(item.proofPhotos) ? item.proofPhotos : [],
      typeof item.description === 'string' ? item.description.trim().slice(0, 5000) : '',
      rawList.length
    );

    const matchedExistingTitle = findDuplicateInExisting(title, candidateUrls);

    validated.push({
      id: `scan-food-${Date.now()}-${i}`,
      title,
      actor,
      supportType,
      customSupportType: supportType === 'other' ? sanitizeOptionalString(item.customSupportType, 60) : undefined,
      status,
      eventName: sanitizeOptionalString(item.eventName, 140),
      eventDate: sanitizeOptionalDateKey(item.eventDate),
      deadline: sanitizeOptionalDateKey(item.deadline),
      location: sanitizeOptionalString(item.location, 160),
      countryCode: sanitizeOptionalString(item.countryCode, 12) || 'TH',
      countryName: sanitizeOptionalString(item.countryName, 60) || 'Thailand',
      flagEmoji: sanitizeOptionalString(item.flagEmoji, 8) || '🇹🇭',
      organizerName: sanitizeOptionalString(item.organizerName, 120) || 'Fan Support Team',
      organizerContactUrl,
      description,
      targetAmount: sanitizeNumberValue(item.targetAmount, 0),
      currentAmount: sanitizeNumberValue(item.currentAmount, 0),
      currency: sanitizeOptionalString(item.currency, 10) || 'THB',
      donationUrl,
      announcementUrl: announcementUrl || undefined,
      proofPhotos: photos,
      deliveryNotes: sanitizeOptionalString(item.deliveryNotes, 2000),
      hashtags: sanitizeOptionalString(item.hashtags, 200),
      tags: Array.isArray(item.tags)
        ? item.tags
            .map((t: unknown) => (typeof t === 'string' ? t.trim().slice(0, 40) : ''))
            .filter(Boolean)
            .slice(0, 8)
        : [],
      sourceName: sanitizeOptionalString(item.sourceName, 120),
      confidence: item.confidence === 'medium' ? 'medium' : 'high',
      isPossibleDuplicate: Boolean(matchedExistingTitle),
      ...(matchedExistingTitle ? { matchedExistingTitle } : {}),
    });
  }

  validated.sort((a, b) => Number(Boolean(a.isPossibleDuplicate)) - Number(Boolean(b.isPossibleDuplicate)));
  const newCount = validated.filter((p) => !p.isPossibleDuplicate).length;
  const duplicateCount = validated.length - newCount;

  return {
    status: 200,
    payload: {
      section: 'food_support',
      scannedAt: new Date().toISOString(),
      windowLabel: sectionWindowLabel,
      scanNote:
        modelNote ||
        (newCount > 0
          ? `Found ${newCount} new food support project${newCount === 1 ? '' : 's'} ready for your approval.`
          : 'No new food support projects found beyond what is already listed.'),
      newCount,
      duplicateCount,
      foodProjects: validated,
      groundingSources,
    },
  };
}

// Runtime-agnostic Owner-Only Schedule & Hub Scanner handler (works in Node Express and Cloudflare Workers)
export async function runOwnerScheduleScan(
  body: Record<string, any>,
  options: {
    apiKey?: string;
    firebaseConfig: FirebaseAppletConfig;
    clientIp: string;
    missingKeyHint?: string;
  }
): Promise<ApiHandlerResult> {
  try {
    const {
      ownerEmail,
      ownerPassword,
      targetSection = 'schedules',
      focusMember = 'all',
      windowMode = 'upcoming_60',
      targetMonth = '',
      customTopic = '',
      projectCategoryFocus = 'all',
      sourceUrls = [],
      existingEvents = [],
      existingItems = [],
      existingFanClubs = [],
    } = body || {};

    const safeTargetSection: ScannerTargetSection =
      targetSection === 'projects' || targetSection === 'fanclubs' || targetSection === 'food_support'
        ? targetSection
        : 'schedules';

    // 1. Server-side Owner verification (rejects Admins and Visitors)
    const authCheck = await verifyOwnerAccountServerSide(ownerEmail, ownerPassword, options.firebaseConfig);
    if (!authCheck.ok) {
      return {
        status: 403,
        payload: { error: authCheck.reason || 'Owner authorization required.' },
      };
    }

    // 2. Per-IP rate limit
    const rate = checkScanRateLimit(options.clientIp || 'unknown');
    if (!rate.allowed) {
      return {
        status: 429,
        payload: {
          error: `Too many schedule scans in a short time. Please wait ${rate.retryAfterSec}s before scanning again.`,
        },
      };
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

    // 4. Hydrate pasted X/Twitter, Instagram, and YouTube links up front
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
      } else if (YOUTUBE_VIDEO_URL_REGEX.test(url)) {
        const hydrated = await hydrateYouTubeVideo(url);
        if (hydrated) {
          hydratedInputThreads.push(hydrated);
          hydratedSourceUrlSet.add(url);
        }
      }
    }

    // 5. Verify Gemini API key
    const apiKey = options.apiKey;
    if (!apiKey) {
      return {
        status: 503,
        payload: {
          error:
            options.missingKeyHint ||
            'GEMINI_API_KEY is not configured on the server.',
        },
      };
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    // Route Projects, Fan Clubs, and Food Support to dedicated hub scanner
    if (safeTargetSection !== 'schedules') {
      const sanitizedExistingItems: Array<{ id?: string; title: string; subtitle?: string; link?: string }> = [];
      if (Array.isArray(existingItems)) {
        for (const item of existingItems.slice(0, 160)) {
          if (item && typeof item === 'object') {
            const t = sanitizeOptionalString((item as any).title, 180);
            if (t) {
              sanitizedExistingItems.push({
                id: sanitizeOptionalString((item as any).id, 120),
                title: t,
                subtitle: sanitizeOptionalString((item as any).subtitle, 100),
                link: sanitizeHttpUrl((item as any).link) || undefined,
              });
            }
          }
        }
      }

      const sanitizedExistingFanClubs: Array<{ id: string; name: string; handle?: string }> = [];
      if (Array.isArray(existingFanClubs)) {
        for (const club of existingFanClubs.slice(0, 120)) {
          if (club && typeof club === 'object') {
            const id = sanitizeOptionalString((club as any).id, 120);
            const name = sanitizeOptionalString((club as any).name, 140);
            if (id && name) {
              sanitizedExistingFanClubs.push({
                id,
                name,
                handle: sanitizeOptionalString((club as any).handle, 80),
              });
            }
          }
        }
      }

      return await runNonScheduleHubScan({
        ai,
        section: safeTargetSection,
        safeFocus,
        safeTopic,
        projectCategoryFocus: typeof projectCategoryFocus === 'string' ? projectCategoryFocus : 'all',
        todayBkk,
        sanitizedSourceUrls,
        hydratedInputThreads,
        hydratedSourceUrlSet,
        existingItems: sanitizedExistingItems,
        existingFanClubs: sanitizedExistingFanClubs,
      });
    }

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
   - Extract Registration period (e.g., Google Form submission window or giveaway entry window), Purchasing / Ticket Public Sale / Top Spender period, and Winner Announcement date into "registration", "purchasing", and "winnerAnnouncement" (keeping notes in the original language).
4. DATES, END DATES & TIMEZONES:
   - Convert Thai Buddhist Era years accurately (e.g. 2569 / 69 = 2026; 2570 / 70 = 2027) to YYYY-MM-DD.
   - ALWAYS include "endDate" (YYYY-MM-DD) whenever an event spans multiple days (e.g. 2-day concerts/fanmeetings, multi-day pop-up stores, exhibitions, or campaigns like "15-17 Dec 2026"). Leave "endDate": "" only for single-day events.
   - ALWAYS include "endDate" (and "endTime" if stated) inside "registration" and "purchasing" whenever a closing date/deadline is mentioned! For Fan Meetings ("category": "Fan Meeting"), the ticket purchasing deadline ("purchasing.endDate") is ALWAYS the event date itself ("endDate" if multi-day, otherwise "date").
   - Use the event's accurate local timezone code (e.g. "BKK" for Thailand, "HKT" for Hong Kong, "JST" for Japan, "KST" for Korea, "SGT" for Singapore, "CET" for Europe).
   - Format times like "5:00 PM" or "8:00 PM".
5. PHYSICAL VENUE (GOOGLE MAPS) vs ONLINE LIVESTREAM / ONLINE CAMPAIGN (SOCIAL PAGE):
   - If the event is at a PHYSICAL venue (mall, arena, hall, pop-up store, stadium, theater), put the venue in "location", search for its verified Google Maps link for "locationUrl", and set "isOnlineOnly": false.
   - If the event is an ONLINE-ONLY livestream or online-only social giveaway/campaign (TikTok Live, Facebook Live, YouTube Live, Instagram Live, Shopee Live, Lazada Live, X-only event/space, etc.), leave "location": "" and "locationUrl": "", set "isOnlineOnly": true, AND use any Resolved Short Link above or Google Search to find the official social media / channel page URL (for example, https://www.tiktok.com/@minorplus_, https://www.tiktok.com/@lavojoyth, or https://x.com/chasinrabbitsth) and put it in "watchPlatforms"!
   - If a physical venue event is ALSO streamed online, include BOTH "location"/"locationUrl" AND "watchPlatforms".
6. Set "members" to a non-empty subset of: "jimmy", "sea", "avocean" (e.g. if only Sea appears, set ["sea"]; if only Avocean appears with Jummo, set ["avocean"]; if JimmySea & Avocean, set ["jimmy", "sea", "avocean"]).
7. Set "category" to ONLY one of: "Event", "Fan Meeting", "Live", "Series", "Concert", "Brand Event", "TV Show", "Release".

${jsonSchemaInstructions}`;

      const allSourceUrlsHydrated =
        sanitizedSourceUrls.length > 0 && sanitizedSourceUrls.every((u) => hydratedSourceUrlSet.has(u));

      if (allSourceUrlsHydrated) {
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

      const thaiMonthHints = buildThaiWindowMonthHints(windowStart, windowEnd);

      const pass1Prompt = `You are a factual schedule researcher for Thai GMMTV actors Jimmy Jitaraphol, Sea Tawinan, JimmySea, and their mascot Avocean.
Today in Bangkok (UTC+7) is ${todayBkk}.
Search the web specifically for NEWLY ANNOUNCED fan meetings, concerts, international tours, ticket public sales, GMMTV events, TV shows, countdowns, and official appearances in ${windowStart} through ${windowEnd} (plus newly announced upcoming tours/fanmeetings) for:
${targetArtistsText}
${safeTopic ? `Extra search focus: "${safeTopic}"` : ''}

Try fresh search queries covering official GMMTV announcements, ticket sites (KKTIX, ThaiTicketMajor, Damai, Trip.com), event organizers (Wanxing, StarArena), mall countdowns, and recent news/social announcements for JimmySea & Avocean.

${sharedRules}`;

      const pass2Prompt = `You are a Thai entertainment & brand-event schedule researcher for Jimmy Jitaraphol (จิมมี่ จิตรพล), Sea Tawinan (ซี ทวินันท์), JimmySea (จิมมี่ซี), and Avocean (อะโวเชี่ยน / หลานเชี่ยน / @avocean_GMMTV).
Today in Bangkok (UTC+7) is ${todayBkk}.
Search the web in BOTH Thai and English specifically for NEWLY ANNOUNCED brand events, TikTok Live / Shopee Live / Lazada Live / Facebook Live / Exclusive Live sessions, mall appearances, pop-ups, giveaway/Exclusive Seats campaigns (กติกา / ลุ้นสิทธิ์), and top spender campaigns in ${windowStart} through ${windowEnd} for:
${targetArtistsText}
${safeTopic ? `Extra search focus: "${safeTopic}"` : ''}

Search using Thai & English schedule keywords combining Thai Buddhist Era month dates (${thaiMonthHints}) with terms like "ตารางงาน จิมมี่ซี", "จิมมี่ ซี กิจกรรม", "จิมมี่ซี ไลฟ์", "Jimmyyjp_ Sea_tawinan brand live", "กติกา Exclusive Live", and official Thai brand campaign/T&C pages (e.g., GrabFood, Lavojoy, MinorPlus, Mediheal, CeraVe, L'Oreal, mall press releases), X, Facebook, Instagram, and Thai news sites.

${sharedRules}`;

      const pass3AvoceanPrompt = `You are a specialist Thai & English schedule researcher focused specifically on **AVOCEAN** (อะโวเชี่ยน / หลานเชี่ยน / @avocean_GMMTV — JimmySea's official GMMTV Fandom Character mascot) and GMMTV mascot-squad brand campaigns!
Today in Bangkok (UTC+7) is ${todayBkk}.
CRITICAL CONTEXT: Avocean frequently appears in solo brand lives AND in **GMMTV Mascot Squad group campaigns** (especially **"HappyFamily"** / **"แก๊งมาสคอต"** alongside TOMAFOX, JUMMO, LUNAR, PERMPOON, POLCASAN, BABII, etc.) EVEN WHEN Jimmy and Sea are NOT mentioned by name in the campaign title or T&C page!
Search the web in BOTH Thai and English for NEWLY ANNOUNCED Avocean & HappyFamily mascot events, Exclusive Lives, brand giveaway/registration campaigns (กติกา / ลุ้นสิทธิ์ Exclusive Seats), mall pop-ups, and countdown shows in ${windowStart} through ${windowEnd}.
${safeTopic ? `Extra search focus: "${safeTopic}"` : ''}

Run fresh Thai & English search queries using Thai Buddhist Era dates (${thaiMonthHints}) such as:
- "HappyFamily" มาสคอต OR Exclusive OR กติกา ${thaiMonthHints}
- "AVOCEAN" OR "อะโวเชี่ยน" OR "หลานเชี่ยน" (ไลฟ์ OR กิจกรรม OR กติกา OR Exclusive OR Pop-up OR Countdown) ${thaiMonthHints}
- "TOMAFOX" "JUMMO" "AVOCEAN" OR "แก๊งมาสคอต" GMMTV ${thaiMonthHints}
Check official Thai brand campaign & T&C pages (like grab.com, themalllifestore.com, siamparagon, iconsiam, brand blogs/press releases) as well as X, Facebook, Instagram, and Thai news — because brand campaign T&C pages are often indexed on Google before X posts!
ONLY include a mascot-squad / HappyFamily event if AVOCEAN is actually part of that lineup, and set "members": ["avocean"] (unless Jimmy and/or Sea also appear).

${sharedRules}`;

      const searchTasks = [
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: pass1Prompt,
          config: {
            tools: [{ googleSearch: {} }],
            thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          },
        }),
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: pass2Prompt,
          config: {
            tools: [{ googleSearch: {} }],
            thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          },
        }),
      ];

      if (safeFocus === 'all' || safeFocus === 'avocean') {
        searchTasks.push(
          ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: pass3AvoceanPrompt,
            config: {
              tools: [{ googleSearch: {} }],
              thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
            },
          })
        );
      }

      const settled = await Promise.allSettled(searchTasks);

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

      const threadUpdates: string[] = [];
      if (Array.isArray(ev.threadUpdates)) {
        for (const note of ev.threadUpdates) {
          if (typeof note === 'string' && note.trim() && threadUpdates.length < 8) {
            threadUpdates.push(note.trim().slice(0, 240));
          }
        }
      }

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
        description = matchedHydratedParts
          .map((p) => p.text)
          .join('\n\n')
          .slice(0, 5000);
      }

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

      const allTitleTokens = new Set(normTitle.split(' ').filter((w) => w.length >= 3));
      const candidateStatusIds = new Set(
        threadLinks.map((u) => extractXStatusId(u)).filter((id): id is string => Boolean(id))
      );
      const candidateIgShortcodes = new Set(
        threadLinks.map((u) => extractInstagramShortcode(u)).filter((id): id is string => Boolean(id))
      );

      let matchedExistingTitle: string | undefined;
      for (const existing of sanitizedExisting) {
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

    return {
      status: 200,
      payload: {
        scannedAt: new Date().toISOString(),
        windowLabel: sanitizedSourceUrls.length > 0 ? 'Direct Post / Thread Scan' : windowLabel,
        scanNote,
        newCount,
        duplicateCount,
        events: validatedEvents,
        groundingSources,
      },
    };
  } catch (error: any) {
    console.error('Owner schedule scan error:', error);
    return {
      status: 500,
      payload: { error: error?.message || 'Failed to scan for new schedules. Please try again.' },
    };
  }
}
