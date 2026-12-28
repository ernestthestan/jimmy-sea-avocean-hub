import { GoogleGenAI, Type } from '@google/genai';

export interface FirebaseAppletConfig {
  projectId?: string;
  apiKey?: string;
  firestoreDatabaseId?: string;
}

export interface ApiHandlerResult {
  status: number;
  payload: Record<string, unknown>;
}

export type ScannerTargetSection = 'schedules' | 'projects' | 'fanclubs' | 'food_support';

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
      return { ok: false, reason: 'Only the Hub Owner can extract links into the hub.' };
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

// Per-IP rate limiter for Owner link extractor (max 30 extractions per 10 minutes — free & fast)
const SCAN_RATE_WINDOW_MS = 10 * 60 * 1000;
const SCAN_RATE_MAX_REQUESTS = 30;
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
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

function addDaysToDateKey(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

function daysBetweenDateKeys(a: string, b: string): number {
  const [ay, am, ad] = a.split('-').map(Number);
  const [by, bm, bd] = b.split('-').map(Number);
  const msA = Date.UTC(ay, am - 1, ad);
  const msB = Date.UTC(by, bm - 1, bd);
  return Math.abs(Math.round((msA - msB) / (24 * 60 * 60 * 1000)));
}

function signedDaysDiff(fromKey: string, toKey: string): number {
  const [ay, am, ad] = fromKey.split('-').map(Number);
  const [by, bm, bd] = toKey.split('-').map(Number);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / (24 * 60 * 60 * 1000));
}

function formatDateKey(year: number, month: number, day: number): string | null {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  if (year < 2018 || year > 2035 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (dt.getUTCFullYear() !== year || dt.getUTCMonth() !== month - 1 || dt.getUTCDate() !== day) {
    return null;
  }
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

interface HydratedSocialThread {
  sourceUrl: string;
  platform: 'x' | 'instagram' | 'youtube' | 'web';
  authorHandle: string;
  authorName?: string;
  authorAvatarUrl?: string;
  authorBannerUrl?: string;
  pageTitle?: string;
  postedDateBkk?: string;
  parts: Array<{
    id?: string;
    url: string;
    text: string;
    photos: string[];
  }>;
  allPhotos: string[];
  combinedText: string;
  resolvedLinks?: Array<{ shortUrl: string; resolvedUrl: string }>;
}

const X_STATUS_URL_REGEX =
  /^https?:\/\/(?:www\.|mobile\.)?(?:x|twitter|fxtwitter|vxtwitter|fixupx|fixvx)\.com\/([A-Za-z0-9_]{1,30})\/status\/(\d{5,25})(?:[/?#].*)?$/i;

const X_PROFILE_URL_REGEX =
  /^https?:\/\/(?:www\.|mobile\.)?(?:x|twitter|fxtwitter|vxtwitter|fixupx|fixvx)\.com\/([A-Za-z0-9_]{1,30})\/?(?:[?#].*)?$/i;

const X_RESERVED_PATHS = new Set([
  'home',
  'explore',
  'search',
  'notifications',
  'messages',
  'i',
  'settings',
  'compose',
  'intent',
  'hashtag',
  'login',
  'signup',
  'tos',
  'privacy',
  'share',
]);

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

function extractXProfileHandle(url: string): string | null {
  const match = url.trim().match(X_PROFILE_URL_REGEX);
  if (!match) return null;
  const handle = match[1];
  if (X_RESERVED_PATHS.has(handle.toLowerCase())) return null;
  return handle;
}

function upgradeXAvatarUrl(raw: unknown): string | undefined {
  const clean = sanitizePublicWebUrl(raw);
  if (!clean) return undefined;
  return clean.replace(/_(?:normal|bigger|mini|200x200)(\.(?:jpg|jpeg|png|webp))(?=$|\?)/i, '_400x400$1');
}

function upgradeXBannerUrl(raw: unknown): string | undefined {
  const clean = sanitizePublicWebUrl(raw);
  if (!clean) return undefined;
  if (/^https:\/\/pbs\.twimg\.com\/profile_banners\/\d+\/\d+\/?$/i.test(clean)) {
    return `${clean.replace(/\/$/, '')}/1500x500`;
  }
  return clean;
}

function extractInstagramShortcode(url: string): string | null {
  const match = url.trim().match(INSTAGRAM_POST_URL_REGEX);
  return match ? match[1] : null;
}

function extractYouTubeVideoId(url: string): string | null {
  const match = url.trim().match(YOUTUBE_VIDEO_URL_REGEX);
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

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function resolveAllowlistedShortLink(rawShortUrl: string): Promise<string | null> {
  const safe = sanitizePublicWebUrl(rawShortUrl);
  if (!safe) return null;
  try {
    const parsed = new URL(safe);
    if (!ALLOWLISTED_SHORTENER_HOSTS.has(parsed.hostname.toLowerCase())) {
      return null;
    }
    const resp = await fetchWithTimeout(
      parsed.toString(),
      {
        method: 'GET',
        redirect: 'manual',
        headers: { 'User-Agent': 'JimmySeaHub/1.0' },
      },
      4000
    );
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

async function resolveShortLinksInText(text: string): Promise<Array<{ shortUrl: string; resolvedUrl: string }>> {
  const resolvedLinks: Array<{ shortUrl: string; resolvedUrl: string }> = [];
  const urlMatches = text.match(/https?:\/\/[^\s<>"')]+/gi) || [];
  const seenShort = new Set<string>();
  for (const rawLink of urlMatches) {
    if (resolvedLinks.length >= 4) break;
    const cleanShort = rawLink.replace(/[.,;!?]+$/, '');
    if (seenShort.has(cleanShort)) continue;
    seenShort.add(cleanShort);
    const dest = await resolveAllowlistedShortLink(cleanShort);
    if (dest && dest !== cleanShort) {
      resolvedLinks.push({ shortUrl: cleanShort, resolvedUrl: dest });
    }
  }
  return resolvedLinks;
}

async function hydrateYouTubeVideo(rawUrl: string): Promise<HydratedSocialThread | null> {
  const videoId = extractYouTubeVideoId(rawUrl);
  if (!videoId) return null;
  const canonicalUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
  const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalUrl)}&format=json`;
  const thumbMaxRes = `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`;
  const thumbHq = `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;

  try {
    const resp = await fetchWithTimeout(
      oembedUrl,
      {
        method: 'GET',
        headers: { 'User-Agent': 'JimmySeaHub/1.0' },
      },
      6000
    );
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
      authorName: author,
      pageTitle: title || undefined,
      parts: [{ url: canonicalUrl, text, photos }],
      allPhotos: photos,
      combinedText: text,
    };
  } catch {
    return null;
  }
}

interface NormalizedXTweet {
  id: string;
  screenName: string;
  authorName?: string;
  authorAvatarUrl?: string;
  authorBannerUrl?: string;
  postedDateBkk?: string;
  text: string;
  photos: string[];
  parentId?: string | null;
  parentUser?: string | null;
}

function parseDateToBangkokKey(rawDate: unknown): string | undefined {
  if (typeof rawDate === 'number' && Number.isFinite(rawDate) && rawDate > 1_000_000_000) {
    const ms = rawDate > 1e12 ? rawDate : rawDate * 1000;
    const bkk = new Date(ms + 7 * 60 * 60 * 1000);
    return `${bkk.getUTCFullYear()}-${String(bkk.getUTCMonth() + 1).padStart(2, '0')}-${String(bkk.getUTCDate()).padStart(2, '0')}`;
  }
  if (typeof rawDate === 'string' && rawDate.trim()) {
    const parsedMs = Date.parse(rawDate.trim());
    if (Number.isFinite(parsedMs)) {
      const bkk = new Date(parsedMs + 7 * 60 * 60 * 1000);
      return `${bkk.getUTCFullYear()}-${String(bkk.getUTCMonth() + 1).padStart(2, '0')}-${String(bkk.getUTCDate()).padStart(2, '0')}`;
    }
  }
  return undefined;
}

async function fetchSingleXTweetWithFallbacks(
  user: string,
  id: string
): Promise<NormalizedXTweet | null> {
  const pushUniquePhoto = (arr: string[], u: unknown) => {
    const clean = sanitizePublicWebUrl(u);
    if (clean && !arr.includes(clean)) arr.push(clean);
  };

  // Tier 1: FxTwitter JSON API
  try {
    const fxUrl = `https://api.fxtwitter.com/${encodeURIComponent(user)}/status/${encodeURIComponent(id)}`;
    const resp = await fetchWithTimeout(
      fxUrl,
      {
        method: 'GET',
        headers: {
          'User-Agent': 'JimmySeaHub/1.0 (+https://fxtwitter.com)',
          Accept: 'application/json',
        },
      },
      9000
    );
    if (resp.ok) {
      const textBody = await resp.text();
      if (textBody.trim().startsWith('{')) {
        const json = JSON.parse(textBody) as any;
        const tweet = json?.tweet;
        if (tweet && typeof tweet === 'object') {
          const screenName =
            typeof tweet?.author?.screen_name === 'string' && tweet.author.screen_name.trim()
              ? tweet.author.screen_name.trim()
              : user;
          const photos: string[] = [];
          if (Array.isArray(tweet?.media?.photos)) {
            for (const p of tweet.media.photos) pushUniquePhoto(photos, p?.url);
          }
          if (Array.isArray(tweet?.media?.all)) {
            for (const item of tweet.media.all) {
              if (item?.type === 'photo') pushUniquePhoto(photos, item?.url);
              else if (item?.type === 'video' && item?.thumbnail_url) pushUniquePhoto(photos, item.thumbnail_url);
            }
          }
          let tweetText =
            (typeof tweet.text === 'string' && tweet.text.trim()) ||
            (typeof tweet?.raw_text?.text === 'string' && tweet.raw_text.text.trim()) ||
            (typeof tweet?.article?.preview_text === 'string' && tweet.article.preview_text.trim()) ||
            '';
          if (tweet?.quote && typeof tweet.quote === 'object') {
            const qText = typeof tweet.quote.text === 'string' ? tweet.quote.text.trim() : '';
            if (qText) {
              tweetText = tweetText ? `${tweetText}\n\n[Quoted post]: ${qText}` : qText;
            }
            if (Array.isArray(tweet.quote?.media?.photos)) {
              for (const qp of tweet.quote.media.photos) pushUniquePhoto(photos, qp?.url);
            }
          }
          const parentId =
            typeof tweet.replying_to_status === 'string' && /^\d{5,25}$/.test(tweet.replying_to_status)
              ? tweet.replying_to_status
              : null;
          const parentUser =
            typeof tweet.replying_to === 'string' && /^[A-Za-z0-9_]{1,30}$/.test(tweet.replying_to)
              ? tweet.replying_to
              : screenName;
          return {
            id,
            screenName,
            authorName: typeof tweet?.author?.name === 'string' ? tweet.author.name.trim() : undefined,
            authorAvatarUrl: upgradeXAvatarUrl(tweet?.author?.avatar_url),
            authorBannerUrl: upgradeXBannerUrl(tweet?.author?.banner_url),
            postedDateBkk: parseDateToBangkokKey(tweet.created_at || tweet.created_timestamp),
            text: tweetText,
            photos,
            parentId,
            parentUser,
          };
        }
      }
    }
  } catch {
    // Fall through to Tier 2
  }

  // Tier 2: VxTwitter JSON API (independent backend)
  try {
    const vxUrl = `https://api.vxtwitter.com/${encodeURIComponent(user)}/status/${encodeURIComponent(id)}`;
    const resp = await fetchWithTimeout(
      vxUrl,
      {
        method: 'GET',
        headers: {
          'User-Agent': 'JimmySeaHub/1.0',
          Accept: 'application/json',
        },
      },
      9000
    );
    if (resp.ok) {
      const textBody = await resp.text();
      if (textBody.trim().startsWith('{')) {
        const vx = JSON.parse(textBody) as any;
        if (vx && typeof vx === 'object' && (typeof vx.text === 'string' || Array.isArray(vx.mediaURLs))) {
          const screenName =
            typeof vx.user_screen_name === 'string' && vx.user_screen_name.trim()
              ? vx.user_screen_name.trim()
              : user;
          const photos: string[] = [];
          if (Array.isArray(vx.media_extended)) {
            for (const item of vx.media_extended) {
              if (item?.type === 'image') pushUniquePhoto(photos, item?.url);
              else if (item?.thumbnail_url) pushUniquePhoto(photos, item.thumbnail_url);
            }
          }
          if (Array.isArray(vx.mediaURLs)) {
            for (const mu of vx.mediaURLs) {
              if (typeof mu === 'string' && !/\.mp4(?:\?|$)/i.test(mu)) {
                pushUniquePhoto(photos, mu);
              }
            }
          }
          let tweetText = typeof vx.text === 'string' ? vx.text.trim() : '';
          if (vx.qrt && typeof vx.qrt === 'object') {
            const qText = typeof vx.qrt.text === 'string' ? vx.qrt.text.trim() : '';
            if (qText) {
              tweetText = tweetText ? `${tweetText}\n\n[Quoted post]: ${qText}` : qText;
            }
            if (Array.isArray(vx.qrt.mediaURLs)) {
              for (const qm of vx.qrt.mediaURLs) {
                if (typeof qm === 'string' && !/\.mp4(?:\?|$)/i.test(qm)) pushUniquePhoto(photos, qm);
              }
            }
          }
          const parentId =
            typeof vx.replyingToID === 'string' && /^\d{5,25}$/.test(vx.replyingToID)
              ? vx.replyingToID
              : null;
          const parentUser =
            typeof vx.replyingTo === 'string' && /^[A-Za-z0-9_]{1,30}$/.test(vx.replyingTo)
              ? vx.replyingTo
              : screenName;
          return {
            id,
            screenName,
            authorName: typeof vx.user_name === 'string' ? vx.user_name.trim() : undefined,
            authorAvatarUrl: upgradeXAvatarUrl(vx.user_profile_image_url),
            postedDateBkk: parseDateToBangkokKey(vx.date_epoch || vx.date),
            text: tweetText,
            photos,
            parentId,
            parentUser,
          };
        }
      }
    }
  } catch {
    // Fall through to Tier 3
  }

  // Tier 3: FxTwitter OpenGraph HTML tags (Discordbot UA)
  try {
    const ogUrl = `https://fxtwitter.com/${encodeURIComponent(user)}/status/${encodeURIComponent(id)}`;
    const resp = await fetchWithTimeout(
      ogUrl,
      {
        method: 'GET',
        headers: {
          'User-Agent': 'Discordbot/2.0 (+https://discordapp.com)',
          Accept: 'text/html',
        },
      },
      7000
    );
    if (resp.ok) {
      const html = (await resp.text()).slice(0, 60000);
      const getMeta = (prop: string): string => {
        const re1 = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]*content=["']([^"']*)["']`, 'i');
        const re2 = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${prop}["']`, 'i');
        return decodeHtmlEntities(html.match(re1)?.[1] || html.match(re2)?.[1] || '').trim();
      };
      const ogDesc = getMeta('og:description') || getMeta('twitter:description');
      const ogTitle = getMeta('og:title') || getMeta('twitter:title');
      const ogImg = getMeta('og:image') || getMeta('twitter:image');
      const photos: string[] = [];
      if (ogImg && !/fxtwitter\.com|favicon/i.test(ogImg)) pushUniquePhoto(photos, ogImg);
      if (ogDesc || photos.length > 0) {
        const handleMatch = ogTitle.match(/\(@([A-Za-z0-9_]{1,30})\)/);
        const screenName = handleMatch?.[1] || user;
        const authorName = ogTitle.replace(/\s*\(@[A-Za-z0-9_]+\).*$/, '').trim() || undefined;
        return {
          id,
          screenName,
          authorName,
          text: ogDesc,
          photos,
          parentId: null,
          parentUser: null,
        };
      }
    }
  } catch {
    // Fall through to Tier 4
  }

  // Tier 4: Official Twitter/X oEmbed API (never depends on third-party CF Workers)
  try {
    const canonicalTweetUrl = `https://x.com/${encodeURIComponent(user)}/status/${encodeURIComponent(id)}`;
    const oembedUrl = `https://publish.twitter.com/oembed?url=${encodeURIComponent(canonicalTweetUrl)}&omit_script=true`;
    const resp = await fetchWithTimeout(
      oembedUrl,
      {
        method: 'GET',
        headers: {
          'User-Agent': 'JimmySeaHub/1.0',
          Accept: 'application/json',
        },
      },
      8000
    );
    if (resp.ok) {
      const json = (await resp.json()) as any;
      const rawHtml = typeof json?.html === 'string' ? json.html : '';
      const pMatch = rawHtml.match(/<p[^>]*>([\s\S]*?)<\/p>/i);
      const cleanText = pMatch?.[1]
        ? decodeHtmlEntities(
            pMatch[1]
              .replace(/<br\s*\/?>/gi, '\n')
              .replace(/<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, (_m, href: string, inner: string) => {
                const innerText = inner.replace(/<[^>]+>/g, '').trim();
                if (/^(?:#|@)/.test(innerText)) return innerText;
                if (/pic\.twitter\.com|pic\.x\.com/i.test(innerText)) return '';
                if (/^https?:\/\//i.test(innerText)) return innerText;
                return href || innerText;
              })
              .replace(/<[^>]+>/g, '')
          )
            .replace(/\n{3,}/g, '\n\n')
            .trim()
        : '';
      if (cleanText) {
        const authorUrl = typeof json?.author_url === 'string' ? json.author_url : '';
        const authorHandleFromUrl = authorUrl.match(/(?:x|twitter)\.com\/([A-Za-z0-9_]{1,30})/i)?.[1];
        const dateLinkMatch = rawHtml.match(/<\/p>[\s\S]*?<a[^>]*>([^<]+)<\/a>\s*<\/blockquote>/i);
        const postedDateBkk = dateLinkMatch?.[1] ? parseDateToBangkokKey(dateLinkMatch[1]) : undefined;
        return {
          id,
          screenName: authorHandleFromUrl || user,
          authorName: typeof json?.author_name === 'string' ? json.author_name.trim() : undefined,
          postedDateBkk,
          text: cleanText,
          photos: [],
          parentId: null,
          parentUser: null,
        };
      }
    }
  } catch {
    // All tiers failed
  }

  return null;
}

async function hydrateXStatusThread(rawUrl: string): Promise<HydratedSocialThread | null> {
  const match = rawUrl.trim().match(X_STATUS_URL_REGEX);
  if (!match) return null;

  const [, initialUser, initialId] = match;
  const parts: Array<{ id?: string; url: string; text: string; photos: string[] }> = [];
  const visitedIds = new Set<string>();
  let currentUser = initialUser;
  let currentId: string | null = initialId;
  let rootAuthorLower = initialUser.toLowerCase();
  let authorName = '';
  let authorAvatarUrl: string | undefined;
  let authorBannerUrl: string | undefined;
  let postedDateBkk: string | undefined;

  for (let depth = 0; depth < 5 && currentId && !visitedIds.has(currentId); depth++) {
    visitedIds.add(currentId);
    const tweet = await fetchSingleXTweetWithFallbacks(currentUser, currentId);
    if (!tweet) break;

    const screenName = tweet.screenName || currentUser;
    if (depth === 0) {
      rootAuthorLower = screenName.toLowerCase();
      if (tweet.authorName) authorName = tweet.authorName;
      authorAvatarUrl = tweet.authorAvatarUrl;
      authorBannerUrl = tweet.authorBannerUrl;
      postedDateBkk = tweet.postedDateBkk;
    } else if (screenName.toLowerCase() !== rootAuthorLower) {
      break;
    }

    const canonicalUrl = `https://x.com/${screenName}/status/${currentId}`;
    parts.unshift({
      id: currentId,
      url: canonicalUrl,
      text: tweet.text,
      photos: tweet.photos,
    });

    if (tweet.parentId && (tweet.parentUser || screenName).toLowerCase() === rootAuthorLower) {
      currentId = tweet.parentId;
      currentUser = tweet.parentUser || screenName;
    } else {
      currentId = null;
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
    .map((p) => p.text)
    .filter(Boolean)
    .join('\n\n');

  const resolvedLinks = await resolveShortLinksInText(combinedText);

  return {
    sourceUrl: parts[0].url,
    platform: 'x',
    authorHandle: rootAuthorLower,
    ...(authorName ? { authorName } : {}),
    ...(authorAvatarUrl ? { authorAvatarUrl } : {}),
    ...(authorBannerUrl ? { authorBannerUrl } : {}),
    ...(postedDateBkk ? { postedDateBkk } : {}),
    parts,
    allPhotos,
    combinedText,
    ...(resolvedLinks.length > 0 ? { resolvedLinks } : {}),
  };
}

async function hydrateXProfile(rawUrl: string): Promise<HydratedSocialThread | null> {
  const handle = extractXProfileHandle(rawUrl);
  if (!handle) return null;

  // Tier 1: FxTwitter user JSON API
  try {
    const apiUrl = `https://api.fxtwitter.com/${encodeURIComponent(handle)}`;
    const resp = await fetchWithTimeout(
      apiUrl,
      {
        method: 'GET',
        headers: {
          'User-Agent': 'JimmySeaHub/1.0 (+https://fxtwitter.com)',
          Accept: 'application/json',
        },
      },
      9000
    );
    if (resp.ok) {
      const textBody = await resp.text();
      if (textBody.trim().startsWith('{')) {
        const json = JSON.parse(textBody) as any;
        const user = json?.user;
        if (user && typeof user === 'object') {
          const screenName =
            typeof user.screen_name === 'string' && user.screen_name.trim()
              ? user.screen_name.trim()
              : handle;
          const authorName = typeof user.name === 'string' && user.name.trim() ? user.name.trim() : screenName;
          const authorAvatarUrl = upgradeXAvatarUrl(user.avatar_url);
          const authorBannerUrl = upgradeXBannerUrl(user.banner_url);
          const bio = typeof user.description === 'string' ? user.description.trim() : '';
          const websiteUrl = sanitizePublicWebUrl(user?.website?.url);
          const canonicalUrl = `https://x.com/${screenName}`;
          const combinedText = [bio, websiteUrl ? `Website: ${websiteUrl}` : ''].filter(Boolean).join('\n\n');

          return {
            sourceUrl: canonicalUrl,
            platform: 'x',
            authorHandle: screenName.toLowerCase(),
            authorName,
            ...(authorAvatarUrl ? { authorAvatarUrl } : {}),
            ...(authorBannerUrl ? { authorBannerUrl } : {}),
            pageTitle: authorName,
            parts: [{ url: canonicalUrl, text: combinedText, photos: [] }],
            allPhotos: [],
            combinedText,
          };
        }
      }
    }
  } catch {
    // Fall through to Tier 2
  }

  // Tier 2: FxTwitter profile OpenGraph HTML
  try {
    const ogResp = await fetchWithTimeout(
      `https://fxtwitter.com/${encodeURIComponent(handle)}`,
      {
        method: 'GET',
        headers: {
          'User-Agent': 'Discordbot/2.0 (+https://discordapp.com)',
          Accept: 'text/html',
        },
      },
      7000
    );
    if (ogResp.ok) {
      const html = (await ogResp.text()).slice(0, 60000);
      const getMeta = (prop: string): string => {
        const re1 = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]*content=["']([^"']*)["']`, 'i');
        const re2 = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${prop}["']`, 'i');
        return decodeHtmlEntities(html.match(re1)?.[1] || html.match(re2)?.[1] || '').trim();
      };
      const ogTitle = getMeta('og:title') || handle;
      const ogDesc = getMeta('og:description');
      const ogImg = upgradeXAvatarUrl(getMeta('og:image'));
      if (ogDesc || ogImg) {
        const authorName = ogTitle.replace(/\s*\(@[A-Za-z0-9_]+\).*$/, '').trim() || handle;
        const canonicalUrl = `https://x.com/${handle}`;
        return {
          sourceUrl: canonicalUrl,
          platform: 'x',
          authorHandle: handle.toLowerCase(),
          authorName,
          ...(ogImg ? { authorAvatarUrl: ogImg } : {}),
          pageTitle: authorName,
          parts: [{ url: canonicalUrl, text: ogDesc, photos: [] }],
          allPhotos: [],
          combinedText: ogDesc,
        };
      }
    }
  } catch {
    // Fall through
  }

  return null;
}

async function hydrateInstagramPost(rawUrl: string): Promise<HydratedSocialThread | null> {
  const shortcode = extractInstagramShortcode(rawUrl);
  if (!shortcode) return null;

  const canonicalUrl = `https://www.instagram.com/p/${encodeURIComponent(shortcode)}/`;
  const embedUrl = `https://www.instagram.com/p/${encodeURIComponent(shortcode)}/embed/captioned/`;

  let authorHandle = '';
  let captionText = '';
  let postedDateBkk: string | undefined;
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
    const resp = await fetchWithTimeout(
      embedUrl,
      {
        method: 'GET',
        headers: {
          'User-Agent': 'curl/8.0',
          'Accept-Language': 'en-US,en;q=0.9,th;q=0.8',
        },
      },
      8000
    );
    if (resp.ok) {
      const html = await resp.text();

      const userMatch = html.match(/<a[^>]+class="[^"]*CaptionUsername[^"]*"[^>]*>([^<]+)<\/a>/i);
      if (userMatch?.[1]) {
        authorHandle = decodeHtmlEntities(userMatch[1]).trim().replace(/^@/, '');
      }

      const timeMatch = html.match(/<time[^>]+datetime="([^"]+)"/i);
      if (timeMatch?.[1]) {
        const ms = Date.parse(timeMatch[1]);
        if (Number.isFinite(ms)) {
          const bkk = new Date(ms + 7 * 60 * 60 * 1000);
          postedDateBkk = `${bkk.getUTCFullYear()}-${String(bkk.getUTCMonth() + 1).padStart(2, '0')}-${String(bkk.getUTCDate()).padStart(2, '0')}`;
        }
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

  if (!captionText || photos.length === 0 || !postedDateBkk) {
    try {
      const resp = await fetchWithTimeout(
        canonicalUrl,
        {
          method: 'GET',
          headers: {
            'User-Agent': 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
            'Accept-Language': 'en-US,en;q=0.9,th;q=0.8',
          },
        },
        8000
      );
      if (resp.ok) {
        const html = await resp.text();
        const ogDesc =
          html.match(/property="og:description"[^>]*content="([^"]*)"/i)?.[1] ||
          html.match(/content="([^"]*)"[^>]*property="og:description"/i)?.[1] ||
          '';
        if (ogDesc) {
          const decoded = decodeHtmlEntities(ogDesc).trim();
          const metaMatch = decoded.match(
            /^[\d,.KMB]+\s+likes?,\s+[\d,.KMB]+\s+comments?\s+-\s+([A-Za-z0-9._]+)\s+on\s+([A-Za-z]+\s+\d{1,2},\s+\d{4}):\s*"([\s\S]*?)"\.?$/i
          );
          if (metaMatch) {
            if (!authorHandle) authorHandle = metaMatch[1];
            if (!postedDateBkk) {
              const parsedMs = Date.parse(metaMatch[2]);
              if (Number.isFinite(parsedMs)) {
                const dt = new Date(parsedMs);
                postedDateBkk = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
              }
            }
            if (!captionText) captionText = metaMatch[3].trim();
          } else if (!captionText) {
            captionText = decoded;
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

  const resolvedLinks = await resolveShortLinksInText(captionText);

  return {
    sourceUrl: canonicalUrl,
    platform: 'instagram',
    authorHandle: authorHandle || 'instagram',
    ...(postedDateBkk ? { postedDateBkk } : {}),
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

async function hydrateGenericWebPage(rawUrl: string): Promise<HydratedSocialThread | null> {
  const safeUrl = sanitizePublicWebUrl(rawUrl);
  if (!safeUrl) return null;

  const host = new URL(safeUrl).hostname.replace(/^www\./i, '');
  let pageTitle = '';
  let description = '';
  let siteName = host;
  let postedDateBkk: string | undefined;
  const photos: string[] = [];

  const pushPhoto = (u: unknown) => {
    const clean = sanitizePublicWebUrl(u);
    if (clean && !photos.includes(clean) && photos.length < 8) photos.push(clean);
  };

  const fetchHtmlWithUA = async (ua: string): Promise<string | null> => {
    try {
      const resp = await fetchWithTimeout(
        safeUrl,
        {
          method: 'GET',
          redirect: 'follow',
          headers: {
            'User-Agent': ua,
            'Accept-Language': 'en-US,en;q=0.9,th;q=0.8',
          },
        },
        8000
      );
      if (!resp.ok) return null;
      const contentType = resp.headers.get('content-type') || '';
      if (!contentType.includes('text/html') && !contentType.includes('application/xhtml')) return null;
      const html = await resp.text();
      return html.slice(0, 120000);
    } catch {
      return null;
    }
  };

  const isFacebook = /(?:facebook\.com|fb\.com|fb\.watch)/i.test(host);
  const html =
    (await fetchHtmlWithUA(
      isFacebook
        ? 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)'
        : 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'
    )) || (await fetchHtmlWithUA('curl/8.0'));

  if (!html) return null;

  const getMeta = (prop: string): string => {
    const escaped = prop.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const r1 = new RegExp(`<meta[^>]+(?:property|name)=["']${escaped}["'][^>]*content=["']([^"']*)["']`, 'i');
    const r2 = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${escaped}["']`, 'i');
    const raw = html.match(r1)?.[1] || html.match(r2)?.[1] || '';
    return raw ? decodeHtmlEntities(raw).trim() : '';
  };

  pageTitle = getMeta('og:title') || getMeta('twitter:title') || decodeHtmlEntities(html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1] || '').trim();
  description = getMeta('og:description') || getMeta('twitter:description') || getMeta('description');
  siteName = getMeta('og:site_name') || host;

  const ogImg = getMeta('og:image') || getMeta('twitter:image');
  if (ogImg) pushPhoto(ogImg);

  const pubTime = getMeta('article:published_time') || getMeta('og:updated_time');
  if (pubTime) {
    const ms = Date.parse(pubTime);
    if (Number.isFinite(ms)) {
      const bkk = new Date(ms + 7 * 60 * 60 * 1000);
      postedDateBkk = `${bkk.getUTCFullYear()}-${String(bkk.getUTCMonth() + 1).padStart(2, '0')}-${String(bkk.getUTCDate()).padStart(2, '0')}`;
    }
  }

  const combinedText = [pageTitle, description].filter(Boolean).join('\n\n').trim();
  if (!combinedText && photos.length === 0) return null;

  const resolvedLinks = await resolveShortLinksInText(combinedText);

  return {
    sourceUrl: safeUrl,
    platform: 'web',
    authorHandle: siteName,
    authorName: siteName,
    pageTitle: pageTitle || undefined,
    ...(postedDateBkk ? { postedDateBkk } : {}),
    parts: [{ url: safeUrl, text: combinedText, photos }],
    allPhotos: photos,
    combinedText,
    ...(resolvedLinks.length > 0 ? { resolvedLinks } : {}),
  };
}

// =====================================================================
// FREE, ZERO-AI BILINGUAL (THAI + ENGLISH) STRUCTURED DATA EXTRACTOR
// =====================================================================

const THAI_MONTH_MAP: Array<{ pattern: string; month: number }> = [
  { pattern: 'มกราคม', month: 1 },
  { pattern: 'กุมภาพันธ์', month: 2 },
  { pattern: 'มีนาคม', month: 3 },
  { pattern: 'เมษายน', month: 4 },
  { pattern: 'พฤษภาคม', month: 5 },
  { pattern: 'มิถุนายน', month: 6 },
  { pattern: 'กรกฎาคม', month: 7 },
  { pattern: 'สิงหาคม', month: 8 },
  { pattern: 'กันยายน', month: 9 },
  { pattern: 'ตุลาคม', month: 10 },
  { pattern: 'พฤศจิกายน', month: 11 },
  { pattern: 'ธันวาคม', month: 12 },
  { pattern: 'ม\\.ค\\.?', month: 1 },
  { pattern: 'ก\\.พ\\.?', month: 2 },
  { pattern: 'มี\\.ค\\.?', month: 3 },
  { pattern: 'เม\\.ย\\.?', month: 4 },
  { pattern: 'พ\\.ค\\.?', month: 5 },
  { pattern: 'มิ\\.ย\\.?', month: 6 },
  { pattern: 'ก\\.ค\\.?', month: 7 },
  { pattern: 'ส\\.ค\\.?', month: 8 },
  { pattern: 'ก\\.ย\\.?', month: 9 },
  { pattern: 'ต\\.ค\\.?', month: 10 },
  { pattern: 'พ\\.ย\\.?', month: 11 },
  { pattern: 'ธ\\.ค\\.?', month: 12 },
  { pattern: 'มค\\.?', month: 1 },
  { pattern: 'กพ\\.?', month: 2 },
  { pattern: 'มีค\\.?', month: 3 },
  { pattern: 'เมย\\.?', month: 4 },
  { pattern: 'พค\\.?', month: 5 },
  { pattern: 'มิย\\.?', month: 6 },
  { pattern: 'กค\\.?', month: 7 },
  { pattern: 'สค\\.?', month: 8 },
  { pattern: 'กย\\.?', month: 9 },
  { pattern: 'ตค\\.?', month: 10 },
  { pattern: 'พย\\.?', month: 11 },
  { pattern: 'ธค\\.?', month: 12 },
];

const ENG_MONTH_MAP: Record<string, number> = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

function parseYearToken(rawYear: string | undefined, month: number, day: number, anchorDateKey: string): number {
  const [anchorY] = anchorDateKey.split('-').map(Number);
  if (rawYear) {
    const cleaned = rawYear.replace(/[^0-9]/g, '');
    const n = parseInt(cleaned, 10);
    if (cleaned.length === 4) {
      if (n >= 2500 && n <= 2650) return n - 543; // Thai Buddhist Era (2569 -> 2026)
      if (n >= 2018 && n <= 2035) return n;
    } else if (cleaned.length === 2) {
      if (n >= 61 && n <= 89) return 1957 + n; // Short Thai BE (69 -> 2026, 70 -> 2027)
      if (n >= 18 && n <= 39) return 2000 + n; // Short CE (26 -> 2026)
    }
  }
  const sameYearKey = formatDateKey(anchorY, month, day);
  if (sameYearKey && signedDaysDiff(anchorDateKey, sameYearKey) < -60) {
    return anchorY + 1;
  }
  return anchorY;
}

function lookupThaiMonth(token: string): number | null {
  const norm = token.trim().replace(/\s+/g, '');
  for (const entry of THAI_MONTH_MAP) {
    const re = new RegExp(`^${entry.pattern}$`);
    if (re.test(norm)) return entry.month;
  }
  return null;
}

interface ParsedDateSpan {
  startDate: string;
  endDate?: string;
}

function extractDatesFromLine(line: string, anchorDateKey: string): ParsedDateSpan[] {
  const results: ParsedDateSpan[] = [];
  const usedRanges: Array<[number, number]> = [];
  const overlaps = (start: number, end: number) =>
    usedRanges.some(([s, e]) => start < e && end > s);
  const recordSpan = (start: number, end: number, span: ParsedDateSpan) => {
    usedRanges.push([start, end]);
    results.push(span);
  };

  const thaiMonthAlt = THAI_MONTH_MAP.map((m) => m.pattern).join('|');
  const engMonthAlt =
    'january|february|march|april|may|june|july|august|september|october|november|december|sept|jan|feb|mar|apr|jun|jul|aug|sep|oct|nov|dec';

  // 1. Thai range across same month: "18 - 22 ธ.ค. 69" or "18-22 ธันวาคม 2569"
  const thaiSameMonthRangeRe = new RegExp(
    `(\\d{1,2})\\s*[-–—~ถึง]\\s*(\\d{1,2})\\s*(${thaiMonthAlt})\\s*(?:พ\\.ศ\\.\\s*)?(\\d{4}|\\d{2})?`,
    'g'
  );
  for (const m of line.matchAll(thaiSameMonthRangeRe)) {
    const idx = m.index ?? 0;
    const endIdx = idx + m[0].length;
    if (overlaps(idx, endIdx)) continue;
    const d1 = parseInt(m[1], 10);
    const d2 = parseInt(m[2], 10);
    const mon = lookupThaiMonth(m[3]);
    if (!mon) continue;
    const y = parseYearToken(m[4], mon, d1, anchorDateKey);
    const k1 = formatDateKey(y, mon, d1);
    const k2 = formatDateKey(y, mon, d2);
    if (k1) recordSpan(idx, endIdx, { startDate: k1, ...(k2 && k2 >= k1 ? { endDate: k2 } : {}) });
  }

  // 2. Thai cross-month range: "18 ธ.ค. 69 - 16 ม.ค. 70"
  const thaiCrossRangeRe = new RegExp(
    `(\\d{1,2})\\s*(${thaiMonthAlt})\\s*(?:พ\\.ศ\\.\\s*)?(\\d{4}|\\d{2})?\\s*(?:[-–—~]|ถึง)\\s*(\\d{1,2})\\s*(${thaiMonthAlt})\\s*(?:พ\\.ศ\\.\\s*)?(\\d{4}|\\d{2})?`,
    'g'
  );
  for (const m of line.matchAll(thaiCrossRangeRe)) {
    const idx = m.index ?? 0;
    const endIdx = idx + m[0].length;
    if (overlaps(idx, endIdx)) continue;
    const d1 = parseInt(m[1], 10);
    const mon1 = lookupThaiMonth(m[2]);
    const d2 = parseInt(m[4], 10);
    const mon2 = lookupThaiMonth(m[5]);
    if (!mon1 || !mon2) continue;
    const y1 = parseYearToken(m[3] || m[6], mon1, d1, anchorDateKey);
    let y2 = parseYearToken(m[6], mon2, d2, `${y1}-${String(mon1).padStart(2, '0')}-${String(d1).padStart(2, '0')}`);
    if (!m[6] && mon2 < mon1) y2 = y1 + 1;
    const k1 = formatDateKey(y1, mon1, d1);
    const k2 = formatDateKey(y2, mon2, d2);
    if (k1) recordSpan(idx, endIdx, { startDate: k1, ...(k2 && k2 >= k1 ? { endDate: k2 } : {}) });
  }

  // 3. Single Thai date: "19 ธ.ค. 69", "19 ธันวาคม 2569", "19 ธ.ค."
  const thaiSingleRe = new RegExp(
    `(\\d{1,2})\\s*(${thaiMonthAlt})(?:\\s*(?:พ\\.ศ\\.\\s*)?(\\d{4}|\\d{2})(?!\\s*[:.น]))?`,
    'g'
  );
  for (const m of line.matchAll(thaiSingleRe)) {
    const idx = m.index ?? 0;
    const endIdx = idx + m[0].length;
    if (overlaps(idx, endIdx)) continue;
    const d = parseInt(m[1], 10);
    const mon = lookupThaiMonth(m[2]);
    if (!mon) continue;
    const y = parseYearToken(m[3], mon, d, anchorDateKey);
    const k = formatDateKey(y, mon, d);
    if (k) recordSpan(idx, endIdx, { startDate: k });
  }

  // 4. English DD-DD Mon YYYY: "18 - 22 Dec 2026"
  const engSameMonthRangeRe = new RegExp(
    `\\b(\\d{1,2})\\s*[-–—~]\\s*(\\d{1,2})\\s+(${engMonthAlt})\\.?\\s*,?\\s*(\\d{4}|\\d{2})?\\b`,
    'gi'
  );
  for (const m of line.matchAll(engSameMonthRangeRe)) {
    const idx = m.index ?? 0;
    const endIdx = idx + m[0].length;
    if (overlaps(idx, endIdx)) continue;
    const d1 = parseInt(m[1], 10);
    const d2 = parseInt(m[2], 10);
    const mon = ENG_MONTH_MAP[m[3].toLowerCase()];
    if (!mon) continue;
    const y = parseYearToken(m[4], mon, d1, anchorDateKey);
    const k1 = formatDateKey(y, mon, d1);
    const k2 = formatDateKey(y, mon, d2);
    if (k1) recordSpan(idx, endIdx, { startDate: k1, ...(k2 && k2 >= k1 ? { endDate: k2 } : {}) });
  }

  // 5. English Mon DD-DD, YYYY: "Dec 18 - 22, 2026"
  const engMonRangeRe = new RegExp(
    `\\b(${engMonthAlt})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\s*[-–—~]\\s*(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s*(\\d{4}))?\\b`,
    'gi'
  );
  for (const m of line.matchAll(engMonRangeRe)) {
    const idx = m.index ?? 0;
    const endIdx = idx + m[0].length;
    if (overlaps(idx, endIdx)) continue;
    const mon = ENG_MONTH_MAP[m[1].toLowerCase()];
    const d1 = parseInt(m[2], 10);
    const d2 = parseInt(m[3], 10);
    if (!mon) continue;
    const y = parseYearToken(m[4], mon, d1, anchorDateKey);
    const k1 = formatDateKey(y, mon, d1);
    const k2 = formatDateKey(y, mon, d2);
    if (k1) recordSpan(idx, endIdx, { startDate: k1, ...(k2 && k2 >= k1 ? { endDate: k2 } : {}) });
  }

  // 6. English DD Mon YYYY: "19 Dec 2026", "19 December", "19th Dec 2026"
  const engDayFirstRe = new RegExp(
    `\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${engMonthAlt})\\.?(?:,?\\s*(\\d{4}))?\\b`,
    'gi'
  );
  for (const m of line.matchAll(engDayFirstRe)) {
    const idx = m.index ?? 0;
    const endIdx = idx + m[0].length;
    if (overlaps(idx, endIdx)) continue;
    const d = parseInt(m[1], 10);
    const mon = ENG_MONTH_MAP[m[2].toLowerCase()];
    if (!mon) continue;
    const y = parseYearToken(m[3], mon, d, anchorDateKey);
    const k = formatDateKey(y, mon, d);
    if (k) recordSpan(idx, endIdx, { startDate: k });
  }

  // 7. English Mon DD, YYYY: "Dec 19, 2026", "December 19"
  const engMonthFirstRe = new RegExp(
    `\\b(${engMonthAlt})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s*(\\d{4}))?\\b`,
    'gi'
  );
  for (const m of line.matchAll(engMonthFirstRe)) {
    const idx = m.index ?? 0;
    const endIdx = idx + m[0].length;
    if (overlaps(idx, endIdx)) continue;
    const mon = ENG_MONTH_MAP[m[1].toLowerCase()];
    const d = parseInt(m[2], 10);
    if (!mon) continue;
    const y = parseYearToken(m[3], mon, d, anchorDateKey);
    const k = formatDateKey(y, mon, d);
    if (k) recordSpan(idx, endIdx, { startDate: k });
  }

  // 8. ISO YYYY-MM-DD
  for (const m of line.matchAll(/\b(20\d{2})-(\d{2})-(\d{2})\b/g)) {
    const idx = m.index ?? 0;
    const endIdx = idx + m[0].length;
    if (overlaps(idx, endIdx)) continue;
    const k = formatDateKey(parseInt(m[1], 10), parseInt(m[2], 10), parseInt(m[3], 10));
    if (k) recordSpan(idx, endIdx, { startDate: k });
  }

  // 9. Numeric DD/MM/YYYY, DD/MM/YY, DD.MM.YYYY, DD.MM.YY
  for (const m of line.matchAll(/(?<!\d)(\d{1,2})[/.](\d{1,2})[/.](\d{4}|\d{2})(?!\d)/g)) {
    const idx = m.index ?? 0;
    const endIdx = idx + m[0].length;
    if (overlaps(idx, endIdx)) continue;
    const d = parseInt(m[1], 10);
    const mon = parseInt(m[2], 10);
    if (mon < 1 || mon > 12 || d < 1 || d > 31) continue;
    const y = parseYearToken(m[3], mon, d, anchorDateKey);
    const k = formatDateKey(y, mon, d);
    if (k) recordSpan(idx, endIdx, { startDate: k });
  }

  // 10. Relative Thai & English words if no explicit date found on this line
  if (results.length === 0) {
    if (/มะรืนนี้|\bday\s+after\s+tomorrow\b/i.test(line)) {
      results.push({ startDate: addDaysToDateKey(anchorDateKey, 2) });
    } else if (/พรุ่งนี้|\btomorrow\b/i.test(line)) {
      results.push({ startDate: addDaysToDateKey(anchorDateKey, 1) });
    } else if (/วันนี้|คืนนี้|เย็นนี้|\btoday\b|\btonight\b/i.test(line)) {
      results.push({ startDate: anchorDateKey });
    }
  }

  // Merge adjacent two single dates on same line separated by "-", "–", "to", "until", "ถึง"
  if (results.length === 2 && !results[0].endDate && !results[1].endDate && results[1].startDate >= results[0].startDate) {
    if (/(?:[-–—~]|ถึง|\bto\b|\buntil\b|\bthrough\b)/i.test(line)) {
      return [{ startDate: results[0].startDate, endDate: results[1].startDate }];
    }
  }

  return results;
}

function format12HourTime(hour24: number, minute: number): string | undefined {
  if (hour24 < 0 || hour24 > 24 || minute < 0 || minute > 59) return undefined;
  const hNorm = hour24 === 24 ? 0 : hour24;
  const suffix = hNorm >= 12 ? 'PM' : 'AM';
  const h12 = hNorm % 12 === 0 ? 12 : hNorm % 12;
  return `${h12}:${String(minute).padStart(2, '0')} ${suffix}`;
}

function to24Hour(h: number, ampm: string): number {
  const up = ampm.toUpperCase();
  if (up === 'AM') return h === 12 ? 0 : h;
  return h === 12 ? 12 : h + 12;
}

function extractTimesFromLine(line: string): { time?: string; endTime?: string; timezone?: string } {
  const tzMatch = line.match(/\b(BKK|ICT|HKT|JST|KST|SGT|PHT|CST|WIB|MYT|TST|UTC|GMT)\b/i);
  const timezone = tzMatch ? tzMatch[1].toUpperCase() : undefined;

  // 1. Thai 24h range: "16.00 - 18.00 น." or "19:30–21:00 น."
  const thaiRange = line.match(/(?<!\d)(\d{1,2})[:.](\d{2})\s*[-–—~ถึง]\s*(\d{1,2})[:.](\d{2})\s*(?:น\.?|hrs?\b)/i);
  if (thaiRange) {
    const t1 = format12HourTime(parseInt(thaiRange[1], 10), parseInt(thaiRange[2], 10));
    const t2 = format12HourTime(parseInt(thaiRange[3], 10), parseInt(thaiRange[4], 10));
    if (t1) return { time: t1, ...(t2 ? { endTime: t2 } : {}), ...(timezone ? { timezone } : {}) };
  }

  // 2. English 12h range: "7:00 PM - 9:00 PM" or "7 PM - 9 PM"
  const eng12Range = line.match(
    /\b(\d{1,2})(?::(\d{2}))?\s*(AM|PM)\s*[-–—~to]+\s*(\d{1,2})(?::(\d{2}))?\s*(AM|PM)\b/i
  );
  if (eng12Range) {
    const t1 = format12HourTime(to24Hour(parseInt(eng12Range[1], 10), eng12Range[3]), parseInt(eng12Range[2] || '0', 10));
    const t2 = format12HourTime(to24Hour(parseInt(eng12Range[4], 10), eng12Range[6]), parseInt(eng12Range[5] || '0', 10));
    if (t1) return { time: t1, ...(t2 ? { endTime: t2 } : {}), ...(timezone ? { timezone } : {}) };
  }

  // 3. Thai single 24h: "16.00 น." or "16:00 น." or "เวลา 16.00"
  const thaiSingle = line.match(/(?<!\d)(\d{1,2})[:.](\d{2})\s*(?:น\.?|hrs?\b)/i);
  if (thaiSingle) {
    const t1 = format12HourTime(parseInt(thaiSingle[1], 10), parseInt(thaiSingle[2], 10));
    if (t1) return { time: t1, ...(timezone ? { timezone } : {}) };
  }

  // 4. English 12h single: "7:00 PM", "4 PM"
  const eng12Single = line.match(/\b(\d{1,2})(?::(\d{2}))?\s*(AM|PM)\b/i);
  if (eng12Single) {
    const t1 = format12HourTime(to24Hour(parseInt(eng12Single[1], 10), eng12Single[3]), parseInt(eng12Single[2] || '0', 10));
    if (t1) return { time: t1, ...(timezone ? { timezone } : {}) };
  }

  // 5. Generic 24h range with colon: "19:00 - 21:00"
  const colonRange = line.match(/(?<!\d)([01]?\d|2[0-3]):([0-5]\d)\s*[-–—~]\s*([01]?\d|2[0-3]):([0-5]\d)(?!\d)/);
  if (colonRange) {
    const t1 = format12HourTime(parseInt(colonRange[1], 10), parseInt(colonRange[2], 10));
    const t2 = format12HourTime(parseInt(colonRange[3], 10), parseInt(colonRange[4], 10));
    if (t1) return { time: t1, ...(t2 ? { endTime: t2 } : {}), ...(timezone ? { timezone } : {}) };
  }

  // 6. Generic 24h single with colon: "19:00"
  const colonSingle = line.match(/(?<!\d)([01]?\d|2[0-3]):([0-5]\d)(?!\d)/);
  if (colonSingle) {
    const t1 = format12HourTime(parseInt(colonSingle[1], 10), parseInt(colonSingle[2], 10));
    if (t1) return { time: t1, ...(timezone ? { timezone } : {}) };
  }

  return timezone ? { timezone } : {};
}

function detectMembersFromText(text: string, authorHandle: string): string[] {
  const combined = `${text} ${authorHandle}`.toLowerCase();
  const members: string[] = [];

  const hasJimmySea =
    /jimmysea|จิมมี่ซี|จิมซี|#js\b|โปรดอยู่ในความคุ้มครองของป้องปืน|alwayssaveyou|i\s*will\s*(?:always\s*)?save\s*you/i.test(combined);
  const hasJimmy =
    hasJimmySea ||
    /jimmyyjp|jitaraphol|\bjimmy\b|จิมมี่|จิตรพล|หมอจิม/i.test(combined);
  const hasSea =
    hasJimmySea ||
    /sea_tawinan|tawinan|ซี\s*ทวินันท์|น้องซี|#seatawinan|\bsea\b/i.test(combined);
  const hasAvocean =
    /avocean|อะโวเชี่ยน|น้องอะโว|avocean_gmmtv|happyfamily|แก๊งมาสคอต/i.test(combined);

  if (hasJimmy) members.push('jimmy');
  if (hasSea) members.push('sea');
  if (hasAvocean) members.push('avocean');

  return members.length > 0 ? members : ['jimmy', 'sea'];
}

function detectProjectArtist(members: string[]): 'jimmysea' | 'jimmy' | 'sea' | 'avocean' {
  const hasJ = members.includes('jimmy');
  const hasS = members.includes('sea');
  const hasA = members.includes('avocean');
  if (hasJ && hasS) return 'jimmysea';
  if (hasJ) return 'jimmy';
  if (hasS) return 'sea';
  if (hasA) return 'avocean';
  return 'jimmysea';
}

function detectClubActor(members: string[]): string {
  const hasJ = members.includes('jimmy');
  const hasS = members.includes('sea');
  const hasA = members.includes('avocean');
  if (hasJ && hasS && hasA) return 'everyone';
  if (hasJ && hasS) return 'jimmysea';
  if (hasJ && hasA) return 'jimmy_avocean';
  if (hasS && hasA) return 'sea_avocean';
  if (hasJ) return 'jimmy';
  if (hasS) return 'sea';
  if (hasA) return 'avocean';
  return 'everyone';
}

function detectScheduleCategory(text: string, platform: HydratedSocialThread['platform']): string {
  const lower = text.toLowerCase();
  if (/fan\s*meeting|fanmeeting|fan\s*con|fancon|แฟนมีต|แฟนคอน|fan\s*sign|fansign/i.test(lower)) {
    return 'Fan Meeting';
  }
  if (/concert|คอนเสิร์ต|music\s*fest|festival/i.test(lower)) {
    return 'Concert';
  }
  if (/tiktok\s*live|shopee\s*live|lazada\s*live|ig\s*live|instagram\s*live|fb\s*live|facebook\s*live|youtube\s*live|livestream|live\s*stream|ไลฟ์|x\s*space/i.test(lower)) {
    return 'Live';
  }
  if (
    /\bep\.?\s*\d+\b|\bepisode\s*\d+\b|basedon2stories|high\s*season|school\s*rangers|arm\s*share|talk\s*show|variety|รายการ|youtube\s*:\s*gmmtv|gmm25/i.test(lower)
  ) {
    return 'TV Show';
  }
  if (/series|ซีรีส์|ละคร|official\s*trailer|pilot\s*trailer/i.test(lower)) {
    return 'Series';
  }
  if (
    platform === 'youtube' ||
    /official\s*mv|music\s*video|\bost\b|ปล่อยเพลง|photobook|magazine|pre-?order|collection|merch/i.test(lower)
  ) {
    return 'Release';
  }
  if (
    /top\s*spender|grand\s*opening|pop-?up|presenter|brand|collab|ซื้อสินค้า|ใบเสร็จ|grab|lavojoy|nola|anello|minorplus|chasin/i.test(lower)
  ) {
    return 'Brand Event';
  }
  return 'Event';
}

const ONLINE_ONLY_LOCATION_REGEX =
  /^(?:online|tba|tbd|to be announced|live(?:\s*stream|\s*broadcast|\s+\d|\s*[:|•\-]|$)|livestream|tiktok(?:\s*live)?|youtube(?:\s*live)?|shopee(?:\s*live)?|lazada(?:\s*live)?|instagram(?:\s*live)?|ig\s*live|facebook(?:\s*live)?|fb\s*live|x\s*spaces?|twitter\s*spaces?|zoom|weverse|line\s*voom|v\s*live|gmm25|gmmtv\s*official|oned|iqiyi|wetv|viu|trueid|netflix|ช่องทาง\s*(?:tiktok|youtube|facebook|ig|shopee|lazada|x|line|ออนไลน์)|ทาง\s*(?:youtube|tiktok|facebook|ig|shopee|lazada|ออนไลน์)|ออนไลน์|ไลฟ์)\b/i;

function stripLoneSurrogates(input: string): string {
  // Prevent URIError ("URI malformed") if any string contains an unpaired UTF-16 surrogate
  let out = '';
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = i + 1 < input.length ? input.charCodeAt(i + 1) : 0;
      if (next >= 0xdc00 && next <= 0xdfff) {
        out += input[i] + input[i + 1];
        i++;
      }
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      // Skip unpaired low surrogate
    } else {
      out += input[i];
    }
  }
  return out;
}

function isOnlineOnlyLocation(location: string): boolean {
  const trimmed = stripLoneSurrogates(location).trim();
  if (!trimmed || trimmed.length < 2) return true;
  if (ONLINE_ONLY_LOCATION_REGEX.test(trimmed)) return true;
  if (
    /\b(?:tiktok\s*live|youtube\s*live|youtube\s*[:：\/]|tiktok\s*[:：\/]|shopee\s*live|lazada\s*live|ig\s*live|instagram\s*live|facebook\s*live|fb\s*live|online\s*only|livestream\s*only|gmmtv\s*official)\b/i.test(
      trimmed
    )
  ) {
    return true;
  }
  // Reject pure date/time schedule headers placed after a 📍 pin emoji (e.g. "LIVE 26 DEC | 5:00 PM")
  if (/\b\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\b/i.test(trimmed) && /\b\d{1,2}:\d{2}\s*(?:am|pm)?\b/i.test(trimmed)) {
    return true;
  }
  return false;
}

function buildGoogleMapsSearchUrl(location: string): string {
  const trimmed = stripLoneSurrogates(location).trim().slice(0, 180);
  if (!trimmed || isOnlineOnlyLocation(trimmed)) return '';
  try {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(trimmed)}`;
  } catch {
    return '';
  }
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

function extractAllUrlsFromThread(thread: HydratedSocialThread): string[] {
  const urls: string[] = [];
  const push = (u: string) => {
    const clean = sanitizePublicWebUrl(u.replace(/[.,;!?)\]]+$/, ''));
    if (clean && !urls.includes(clean)) urls.push(clean);
  };
  for (const rl of thread.resolvedLinks || []) {
    push(rl.resolvedUrl);
  }
  const matches = thread.combinedText.match(/https?:\/\/[^\s<>"')\]]+/gi) || [];
  for (const m of matches) {
    const clean = m.replace(/[.,;!?)\]]+$/, '');
    const mapped = (thread.resolvedLinks || []).find((rl) => rl.shortUrl === clean);
    push(mapped ? mapped.resolvedUrl : clean);
  }
  return urls;
}

function extractHashtags(text: string): string | undefined {
  const matches = text.match(/#[A-Za-z0-9_\u0E00-\u0E7F]+/g) || [];
  const unique: string[] = [];
  for (const tag of matches) {
    if (!unique.some((u) => u.toLowerCase() === tag.toLowerCase()) && unique.length < 12) {
      unique.push(tag);
    }
  }
  return unique.length > 0 ? unique.join(' ') : undefined;
}

function extractHeadlineTitle(thread: HydratedSocialThread): string {
  if (thread.pageTitle && thread.pageTitle.trim().length >= 3) {
    return thread.pageTitle.trim().slice(0, 160);
  }

  const lines = thread.combinedText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !/^\[Quoted post\]:/i.test(l) && !/^https?:\/\//i.test(l));

  if (lines.length === 0) {
    return `@${thread.authorHandle} Announcement`;
  }

  // Prefer the first substantive line (skip pure hashtag-only line if a descriptive line exists)
  const nonHashtagOnly = lines.find((l) => {
    const withoutTags = l.replace(/#[A-Za-z0-9_\u0E00-\u0E7F]+/g, '').trim();
    return withoutTags.length >= 6;
  });

  const chosen = (nonHashtagOnly || lines[0])
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (chosen.length <= 130) return chosen;
  return `${chosen.slice(0, 127).trim()}...`;
}

function extractLocationInfo(
  text: string,
  allUrls: string[]
): { location?: string; locationUrl?: string } {
  let locationUrl = '';
  for (const u of allUrls) {
    const gm = sanitizeGoogleMapsUrl(u);
    if (gm) {
      locationUrl = gm;
      break;
    }
  }

  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  let location = '';

  for (const line of lines) {
    if (/กติกา|เงื่อนไข/i.test(line)) continue;
    const markerMatch = line.match(
      /^(?:(?:📍|🏟️?|🏛️?|🗺️?)\s*|(?:venue|location|place|สถานที่|ที่อยู่|พิกัด)\s*[:：\-]?\s*|ณ\s+)(.+)$/i
    );
    if (markerMatch?.[1]) {
      const candidate = stripLoneSurrogates(markerMatch[1]).replace(/https?:\/\/\S+/g, '').trim();
      if (
        candidate.length >= 2 &&
        candidate.length <= 140 &&
        !/^ใน\s+/i.test(candidate) &&
        !/วันที่\s*\d/.test(candidate) &&
        !isOnlineOnlyLocation(candidate)
      ) {
        location = candidate;
        break;
      }
    }
    const inlineAtMatch = line.match(/(?:สถานที่\s*[:：]|ณ\s+)([^\n|•]{3,100})/);
    if (inlineAtMatch?.[1]) {
      const candidate = inlineAtMatch[1].replace(/https?:\/\/\S+/g, '').trim();
      if (candidate.length >= 3 && !/วันที่\s*\d/.test(candidate)) {
        location = candidate;
        break;
      }
    }
  }

  if (location && isOnlineOnlyLocation(location)) {
    location = '';
  }

  if (location && !locationUrl && !isOnlineOnlyLocation(location)) {
    locationUrl = buildGoogleMapsSearchUrl(location);
  }

  return {
    ...(location ? { location } : {}),
    ...(locationUrl ? { locationUrl } : {}),
  };
}

function inferWatchPlatformLabel(url: string): string {
  const lower = url.toLowerCase();
  if (lower.includes('tiktok.com')) return 'TikTok Live';
  if (lower.includes('youtube.com') || lower.includes('youtu.be')) return 'YouTube';
  if (lower.includes('facebook.com') || lower.includes('fb.com') || lower.includes('fb.watch')) return 'Facebook Live';
  if (lower.includes('instagram.com')) return 'Instagram Live';
  if (lower.includes('shopee.')) return 'Shopee Live';
  if (lower.includes('lazada.')) return 'Lazada Live';
  if (lower.includes('twitch.tv')) return 'Twitch';
  if (lower.includes('wetv.')) return 'WeTV';
  if (lower.includes('iq.com')) return 'iQIYI';
  if (lower.includes('trueid.')) return 'TrueID';
  if (lower.includes('oned.net') || lower.includes('one31.')) return 'oneD';
  return 'Live Stream';
}

function extractWatchPlatforms(
  text: string,
  allUrls: string[],
  sourceUrl: string
): Array<{ id: string; name: string; platform: string; url: string }> {
  const platforms: Array<{ id: string; name: string; platform: string; url: string }> = [];
  const seenUrls = new Set<string>();

  const pushPlat = (name: string, platform: string, url: string) => {
    if (!url || seenUrls.has(url)) return;
    seenUrls.add(url);
    platforms.push({
      id: `wp-${Date.now()}-${platforms.length}`,
      name,
      platform,
      url,
    });
  };

  for (const u of allUrls) {
    if (u === sourceUrl) continue;
    const lower = u.toLowerCase();
    if (
      lower.includes('youtube.com') ||
      lower.includes('youtu.be') ||
      lower.includes('tiktok.com') ||
      lower.includes('shopee.') ||
      lower.includes('lazada.') ||
      lower.includes('twitch.tv') ||
      lower.includes('wetv.') ||
      lower.includes('iq.com') ||
      lower.includes('trueid.') ||
      lower.includes('oned.net') ||
      lower.includes('fb.watch')
    ) {
      const label = inferWatchPlatformLabel(u);
      pushPlat(label, label, u);
    }
  }

  // Recognize explicit YouTube / Facebook / TikTok / Instagram : GMMTV mentions when no direct link is in the tweet
  const gmmtvChannelMatches = [
    ...text.matchAll(
      /((?:youtube|facebook|fb|tiktok|ig|instagram)(?:\s*(?:[/,&|]|and|และ)\s*(?:youtube|facebook|fb|tiktok|ig|instagram))*)\s*[:：\-]\s*gmmtv(?:\s*official)?/gi
    ),
  ];
  const gmmtvChannelsStr = gmmtvChannelMatches.map((m) => m[1] || '').join(' ').toLowerCase();

  if (!platforms.some((p) => p.platform === 'YouTube')) {
    if (/youtube\s*[:：\-]?\s*gmmtv(?:\s*official)?\b/i.test(text) || gmmtvChannelsStr.includes('youtube')) {
      pushPlat('GMMTV Official (YouTube)', 'YouTube', 'https://www.youtube.com/@gmmtv');
    }
  }
  if (!platforms.some((p) => p.platform === 'Facebook Live' || p.platform === 'Facebook')) {
    if (/(?:facebook|fb)\s*[:：\-]?\s*gmmtv\b/i.test(text) || /\b(?:facebook|fb)\b/.test(gmmtvChannelsStr)) {
      pushPlat('GMMTV (Facebook)', 'Facebook Live', 'https://www.facebook.com/gmmtvofficial');
    }
  }
  if (!platforms.some((p) => p.platform === 'TikTok Live' || p.platform === 'TikTok')) {
    if (/tiktok\s*[:：\-]?\s*gmmtv\b/i.test(text) || gmmtvChannelsStr.includes('tiktok')) {
      pushPlat('GMMTV (TikTok)', 'TikTok Live', 'https://www.tiktok.com/@gmmtv');
    }
  }
  if (!platforms.some((p) => p.platform === 'Instagram Live' || p.platform === 'Instagram')) {
    if (/(?:instagram|ig)\s*[:：\-]?\s*gmmtv\b/i.test(text) || /\b(?:instagram|ig)\b/.test(gmmtvChannelsStr)) {
      pushPlat('GMMTV (Instagram)', 'Instagram Live', 'https://www.instagram.com/gmmtv');
    }
  }

  return platforms;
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
  if (lower.includes('shopee.')) return { platform: 'Shopee', label: 'Shopee Official Store' };
  if (lower.includes('lazada.')) return { platform: 'Lazada', label: 'Lazada Official Store' };
  if (lower.includes('shop.line.me')) return { platform: 'LINE Shopping', label: 'LINE Shopping' };
  if (lower.includes('instagram.com')) return { platform: 'Instagram', label: 'Instagram' };
  if (lower.includes('x.com') || lower.includes('twitter.com')) return { platform: 'X', label: 'X / Twitter' };
  if (lower.includes('tiktok.com')) return { platform: 'TikTok', label: 'TikTok' };
  if (lower.includes('facebook.com')) return { platform: 'Facebook', label: 'Facebook' };
  return { platform: 'Website', label: 'Official Link' };
}

const GENERIC_DUP_STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'live', 'event', 'gmmtv', 'jimmy', 'sea',
  'jimmysea', 'avocean', '2025', '2026', '2027', 'thailand', 'bangkok', 'official',
  'fan', 'show', 'special', 'day', 'tour', 'present', 'presents', 'new',
]);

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

function findMatchingExistingEvent(
  candidate: { title: string; date: string; link?: string },
  existingEvents: Array<{ title: string; date: string; link?: string }>
): { isPossibleDuplicate: boolean; matchedExistingTitle?: string } {
  const candLink = (candidate.link || '').trim().toLowerCase();
  const candStatusId = candidate.link ? extractXStatusId(candidate.link) : null;
  const candTokens = extractDistinctDupTokens(candidate.title);

  for (const ex of existingEvents) {
    if (ex.link) {
      const exLink = ex.link.trim().toLowerCase();
      if (candLink && exLink === candLink) {
        return { isPossibleDuplicate: true, matchedExistingTitle: ex.title };
      }
      if (candStatusId && extractXStatusId(ex.link) === candStatusId) {
        return { isPossibleDuplicate: true, matchedExistingTitle: ex.title };
      }
    }
    if (ex.date && candidate.date && daysBetweenDateKeys(ex.date, candidate.date) <= 1) {
      const exTokens = extractDistinctDupTokens(ex.title);
      const overlap = candTokens.filter((t) => exTokens.includes(t));
      if (overlap.length >= 2) {
        return { isPossibleDuplicate: true, matchedExistingTitle: ex.title };
      }
    }
  }
  return { isPossibleDuplicate: false };
}

function findMatchingExistingItem(
  title: string,
  link: string | undefined,
  existingItems: Array<{ id?: string; title: string; subtitle?: string; link?: string }>
): { isPossibleDuplicate: boolean; matchedExistingTitle?: string } {
  const normTitle = normalizeTextForDupMatch(title);
  const candTokens = extractDistinctDupTokens(title);
  const candLink = (link || '').trim().toLowerCase();
  const candStatusId = link ? extractXStatusId(link) : null;

  for (const ex of existingItems) {
    if (ex.link && candLink && ex.link.trim().toLowerCase() === candLink) {
      return { isPossibleDuplicate: true, matchedExistingTitle: ex.title };
    }
    if (candStatusId && ex.link && extractXStatusId(ex.link) === candStatusId) {
      return { isPossibleDuplicate: true, matchedExistingTitle: ex.title };
    }
    const exNorm = normalizeTextForDupMatch(ex.title);
    if (normTitle && exNorm && (normTitle === exNorm || (normTitle.length >= 8 && (exNorm.includes(normTitle) || normTitle.includes(exNorm))))) {
      return { isPossibleDuplicate: true, matchedExistingTitle: ex.title };
    }
    const exTokens = extractDistinctDupTokens(ex.title);
    const overlap = candTokens.filter((t) => exTokens.includes(t));
    if (overlap.length >= 2 && overlap.length >= Math.min(candTokens.length, exTokens.length) * 0.6) {
      return { isPossibleDuplicate: true, matchedExistingTitle: ex.title };
    }
  }
  return { isPossibleDuplicate: false };
}

function detectCountryAndFlag(text: string): { countryCode: string; countryName: string; flagEmoji: string; city?: string } {
  const lower = text.toLowerCase();
  const table: Array<{ re: RegExp; code: string; name: string; flag: string; city?: string }> = [
    { re: /\bhong\s*kong\b|ฮ่องกง|🇭🇰/i, code: 'HK', name: 'Hong Kong', flag: '🇭🇰', city: 'Hong Kong' },
    { re: /\bphilippines?\b|\bmanila\b|\bcebu\b|ฟิลิปปินส์|🇵🇭/i, code: 'PH', name: 'Philippines', flag: '🇵🇭', city: 'Manila' },
    { re: /\bjapan\b|\btokyo\b|\bosaka\b|ญี่ปุ่น|โตเกียว|🇯🇵/i, code: 'JP', name: 'Japan', flag: '🇯🇵' },
    { re: /\btaiwan\b|\btaipei\b|ไต้หวัน|ไทเป|🇹🇼/i, code: 'TW', name: 'Taiwan', flag: '🇹🇼', city: 'Taipei' },
    { re: /\bmacau\b|\bmacao\b|มาเก๊า|🇲🇴/i, code: 'MO', name: 'Macau', flag: '🇲🇴', city: 'Macau' },
    { re: /\bsingapore\b|สิงคโปร์|🇸🇬/i, code: 'SG', name: 'Singapore', flag: '🇸🇬', city: 'Singapore' },
    { re: /\bmalaysia\b|\bkuala\s*lumpur\b|มาเลเซีย|🇲🇾/i, code: 'MY', name: 'Malaysia', flag: '🇲🇾' },
    { re: /\bindonesia\b|\bjakarta\b|อินโดนีเซีย|🇮🇩/i, code: 'ID', name: 'Indonesia', flag: '🇮🇩' },
    { re: /\bvietnam\b|\bhanoi\b|\bho\s*chi\s*minh\b|เวียดนาม|🇻🇳/i, code: 'VN', name: 'Vietnam', flag: '🇻🇳' },
    { re: /\bkorea\b|\bseoul\b|เกาหลี|โซล|🇰🇷/i, code: 'KR', name: 'South Korea', flag: '🇰🇷' },
    { re: /\bchina\b|\bshanghai\b|\bbeijing\b|\bchengdu\b|\bguangzhou\b|จีน|🇨🇳/i, code: 'CN', name: 'China', flag: '🇨🇳' },
    { re: /\busa\b|\bunited\s*states\b|\bnew\s*york\b|\blos\s*angeles\b|🇺🇸/i, code: 'US', name: 'United States', flag: '🇺🇸' },
    { re: /\bbrazil\b|\bmexico\b|\blatam\b|🇧🇷|🇲🇽/i, code: 'LATAM', name: 'Latin America', flag: '🌎' },
    { re: /\bthailand\b|\bbangkok\b|กรุงเทพ|ไทย|🇹🇭|[\u0E00-\u0E7F]/i, code: 'TH', name: 'Thailand', flag: '🇹🇭', city: 'Bangkok' },
  ];
  for (const entry of table) {
    if (entry.re.test(lower)) {
      return { countryCode: entry.code, countryName: entry.name, flagEmoji: entry.flag, ...(entry.city ? { city: entry.city } : {}) };
    }
  }
  return { countryCode: 'GLOBAL', countryName: 'Global / International', flagEmoji: '🌍' };
}

function extractFundraisingNumbers(text: string): { targetAmount: number; currentAmount: number; currency: string } {
  let currency = 'THB';
  if (/\$|usd/i.test(text)) currency = 'USD';
  else if (/₱|php/i.test(text)) currency = 'PHP';
  else if (/hk\$|hkd/i.test(text)) currency = 'HKD';
  else if (/¥|jpy/i.test(text)) currency = 'JPY';
  else if (/sgd|s\$/i.test(text)) currency = 'SGD';
  else if (/rm\s*\d|myr/i.test(text)) currency = 'MYR';
  else if (/idr|rp\.?\s*\d/i.test(text)) currency = 'IDR';
  else if (/฿|thb|บาท/i.test(text)) currency = 'THB';

  const targetMatch = text.match(
    /(?:goal|target|budget|เป้าหมาย|ยอดเป้า)\s*[:：]?\s*(?:THB|USD|PHP|HKD|JPY|SGD|MYR|IDR|฿|\$|₱|¥|RM)?\s*([\d,]{3,12})/i
  );
  const currentMatch = text.match(
    /(?:current|raised|collected|ยอดปัจจุบัน|ยอดสะสม|ได้แล้ว)\s*[:：]?\s*(?:THB|USD|PHP|HKD|JPY|SGD|MYR|IDR|฿|\$|₱|¥|RM)?\s*([\d,]{2,12})/i
  );
  const genericAmount = text.match(/(?:฿|\$|₱|THB|USD|PHP)\s*([\d,]{3,12})|([\d,]{3,12})\s*(?:บาท|THB|USD|PHP)/i);

  const parseNum = (s?: string) => (s ? parseInt(s.replace(/,/g, ''), 10) || 0 : 0);
  const targetAmount = parseNum(targetMatch?.[1]) || parseNum(genericAmount?.[1] || genericAmount?.[2]);
  const currentAmount = parseNum(currentMatch?.[1]);

  return { targetAmount, currentAmount, currency };
}

function formatSourceLabel(thread: HydratedSocialThread): string {
  if (thread.platform === 'x') return `X (@${thread.authorHandle})`;
  if (thread.platform === 'instagram') return `Instagram (@${thread.authorHandle})`;
  if (thread.platform === 'youtube') return `YouTube (${thread.authorHandle})`;
  return thread.authorName || thread.authorHandle || 'Web Link';
}

function buildScheduleCandidateFromThread(
  thread: HydratedSocialThread,
  idx: number,
  todayBkk: string,
  existingEvents: Array<{ title: string; date: string; link?: string }>
) {
  const anchorDate = thread.postedDateBkk || todayBkk;
  const text = thread.combinedText || '';
  const allUrls = extractAllUrlsFromThread(thread);
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  let eventDate = '';
  let eventEndDate: string | undefined;
  let eventTime: string | undefined;
  let eventEndTime: string | undefined;
  let timezone = 'BKK';

  let purchasing: {
    startDate?: string;
    startTime?: string;
    endDate?: string;
    endTime?: string;
    url?: string;
    notes?: string;
  } | undefined;

  let registration: {
    startDate?: string;
    startTime?: string;
    endDate?: string;
    endTime?: string;
    url?: string;
    notes?: string;
  } | undefined;

  let winnerAnnouncement: {
    date?: string;
    time?: string;
    url?: string;
    notes?: string;
  } | undefined;

  const fallbackDates: Array<{ span: ParsedDateSpan; timeInfo: ReturnType<typeof extractTimesFromLine>; line: string }> = [];
  let pendingSection: 'winner' | 'purchasing' | 'registration' | 'event' | null = null;

  for (const line of lines) {
    const spans = extractDatesFromLine(line, anchorDate);
    const timeInfo = extractTimesFromLine(line);
    if (timeInfo.timezone) timezone = timeInfo.timezone;

    const isWinnerLine =
      /ประกาศผล|ประกาศรายชื่อ|วันประกาศผล|ผลผู้โชคดี|รายชื่อผู้โชคดี|ประกาศ.*ผู้โชคดี|winner\s*announcement|winners?\s+will\s+be\s+announced|announce(?:d|ment).*(?:winner|lucky)|lucky\s*fans?\s*(?:announcement|list|result)|result\s*announcement/i.test(
        line
      );
    const isPurchaseLine =
      /top\s*spender|ท็อปสเปนเดอร์|สะสมยอด|ยอดสะสม|นับยอด|เริ่มสะสมยอด|ซื้อสินค้า|สั่งซื้อ|ยอดซื้อ|เปิดจำหน่ายบัตร|จำหน่ายบัตร|เปิดขาย|เปิดจอง|ระยะเวลาการซื้อ|ระยะเวลาสั่งซื้อ|ระยะเวลากิจกรรม|ระยะเวลาร่วมสนุก|รอบซื้อ|ticket\s*sale|public\s*sale|general\s*sale|pre-?sale|pre-?order|early\s*bird|purchase\s*period|purchasing\s*period|buying\s*period|order\s*period|spending\s*period|sales?\s*period|campaign\s*period|promo(?:tion)?\s*period|on\s*sale/i.test(
        line
      );
    const isRegLine =
      /ลงทะเบียน|ส่งใบเสร็จ|กรอกฟอร์ม|กรอกข้อมูล|แบบฟอร์ม|ฟอร์มปิด|ร่วมกิจกรรม|ระยะเวลาร่วมกิจกรรม|registration|register\s*(?:period|from|on|by)|submit\s*receipt|entry\s*form/i.test(
        line
      );
    const isExplicitEventLine =
      /วันงาน|วันจัดงาน|วันเดินทาง|กำหนดการเดินทาง|เจอกัน|พบกับ|ออนแอร์|ออกอากาศ|ไลฟ์|event\s*date|trip\s*date|travel\s*date|show\s*date|date\s*[:：]|see\s*you|airing|broadcast|live\s*on|พรุ่งนี้|วันนี้|คืนนี้|tomorrow|tonight/i.test(
        line
      );

    if (spans.length === 0) {
      if (isWinnerLine) {
        pendingSection = 'winner';
      } else if (isPurchaseLine && !isRegLine) {
        pendingSection = 'purchasing';
      } else if (isRegLine) {
        pendingSection = 'registration';
      } else if (isExplicitEventLine) {
        pendingSection = 'event';
      } else if (line.length > 90) {
        pendingSection = null;
      }

      if (timeInfo.time && !eventTime && /เวลา|time|น\.|am|pm|live|ไลฟ์|ออนแอร์|ออกอากาศ|start/i.test(line)) {
        eventTime = timeInfo.time;
        if (timeInfo.endTime) eventEndTime = timeInfo.endTime;
      }
      continue;
    }

    const primarySpan = spans[0];
    const lineUrls = (line.match(/https?:\/\/[^\s<>"')\]]+/gi) || [])
      .map((u) => {
        const clean = u.replace(/[.,;!?)\]]+$/, '');
        const mapped = (thread.resolvedLinks || []).find((rl) => rl.shortUrl === clean);
        return sanitizePublicWebUrl(mapped ? mapped.resolvedUrl : clean);
      })
      .filter(Boolean);

    const effectiveWinner = isWinnerLine || (!isPurchaseLine && !isRegLine && !isExplicitEventLine && pendingSection === 'winner');
    const effectivePurchase = isPurchaseLine || (!isWinnerLine && !isRegLine && !isExplicitEventLine && pendingSection === 'purchasing');
    const effectiveReg = isRegLine || (!isWinnerLine && !isPurchaseLine && !isExplicitEventLine && pendingSection === 'registration');
    const effectiveEvent = isExplicitEventLine || (!isWinnerLine && !isPurchaseLine && !isRegLine && pendingSection === 'event');
    pendingSection = null;

    if (effectiveWinner && !winnerAnnouncement) {
      winnerAnnouncement = {
        date: primarySpan.startDate,
        ...(timeInfo.time ? { time: timeInfo.time } : {}),
        ...(lineUrls[0] ? { url: lineUrls[0] } : {}),
        notes: line.slice(0, 180),
      };
    } else if (effectivePurchase) {
      if (!purchasing) {
        purchasing = {
          startDate: primarySpan.startDate,
          ...(primarySpan.endDate && timeInfo.time && !timeInfo.endTime
            ? { endTime: timeInfo.time }
            : timeInfo.time
              ? { startTime: timeInfo.time }
              : {}),
          ...(primarySpan.endDate ? { endDate: primarySpan.endDate } : {}),
          ...(timeInfo.endTime ? { endTime: timeInfo.endTime } : {}),
          ...(lineUrls[0] ? { url: lineUrls[0] } : {}),
          notes: line.slice(0, 180),
        };
      } else if (!purchasing.endDate && primarySpan.endDate) {
        purchasing.startDate = primarySpan.startDate;
        purchasing.endDate = primarySpan.endDate;
        if (timeInfo.time && !purchasing.endTime) purchasing.endTime = timeInfo.time;
        if (timeInfo.endTime) purchasing.endTime = timeInfo.endTime;
      }
    } else if (effectiveReg) {
      if (!registration) {
        registration = {
          startDate: primarySpan.startDate,
          ...(primarySpan.endDate ? { endDate: primarySpan.endDate } : {}),
          ...(primarySpan.endDate && timeInfo.time && !timeInfo.endTime
            ? { endTime: timeInfo.time }
            : timeInfo.time
              ? { startTime: timeInfo.time }
              : {}),
          ...(timeInfo.endTime ? { endTime: timeInfo.endTime } : {}),
          ...(lineUrls[0] ? { url: lineUrls[0] } : {}),
          notes: line.slice(0, 180),
        };
      } else {
        if (!registration.endDate && primarySpan.endDate) {
          registration.startDate = primarySpan.startDate;
          registration.endDate = primarySpan.endDate;
          if (timeInfo.time && !registration.endTime) registration.endTime = timeInfo.time;
        }
        if (!registration.url && lineUrls[0]) {
          registration.url = lineUrls[0];
        }
      }
    } else if (effectiveEvent) {
      if (!eventDate) {
        eventDate = primarySpan.startDate;
        eventEndDate = primarySpan.endDate;
      }
      if (!eventTime && timeInfo.time) {
        eventTime = timeInfo.time;
        if (timeInfo.endTime) eventEndTime = timeInfo.endTime;
      }
    } else {
      fallbackDates.push({ span: primarySpan, timeInfo, line });
    }
  }

  if (!eventDate && fallbackDates.length > 0) {
    eventDate = fallbackDates[0].span.startDate;
    eventEndDate = fallbackDates[0].span.endDate;
    if (!eventTime && fallbackDates[0].timeInfo.time) {
      eventTime = fallbackDates[0].timeInfo.time;
      eventEndTime = fallbackDates[0].timeInfo.endTime;
    }
  }

  // Fallback to purchasing start date or posted/today date so the owner always gets a valid editable card
  if (!eventDate) {
    eventDate = purchasing?.endDate || purchasing?.startDate || registration?.startDate || anchorDate;
  }

  const members = detectMembersFromText(text, thread.authorHandle);
  const category = detectScheduleCategory(text, thread.platform);
  const title = extractHeadlineTitle(thread);
  const { location, locationUrl } = extractLocationInfo(text, allUrls);
  const watchPlatforms = extractWatchPlatforms(text, allUrls, thread.sourceUrl);
  const hashtags = extractHashtags(text);

  // Fan meeting purchasing deadline is always the event date itself
  if (category === 'Fan Meeting' && purchasing && eventDate) {
    purchasing.endDate = eventDate;
  }

  // Attach ticket/shop URL to purchasing if not set on the same line
  if (purchasing && !purchasing.url) {
    const ticketUrl = allUrls.find((u) =>
      /thaiticketmajor|allticket|eventpop|ticketmelon|ticketmaster|damai|trip\.com|shopee|lazada|grab|lin\.ee|forms\.gle|docs\.google\.com\/forms/i.test(u)
    );
    if (ticketUrl) purchasing.url = ticketUrl;
  }
  if (registration && !registration.url) {
    const formUrl = allUrls.find((u) => /forms\.gle|docs\.google\.com\/forms|lin\.ee|register|typeform/i.test(u));
    if (formUrl) registration.url = formUrl;
  }

  const threadLinks = thread.parts.map((p) => p.url).filter(Boolean);
  const threadUpdates =
    thread.parts.length > 1
      ? thread.parts.slice(1).map((p) => p.text).filter(Boolean)
      : undefined;

  const dup = findMatchingExistingEvent({ title, date: eventDate, link: thread.sourceUrl }, existingEvents);

  return {
    id: `link-ev-${Date.now()}-${idx}`,
    title,
    date: eventDate,
    ...(eventEndDate && eventEndDate > eventDate ? { endDate: eventEndDate } : {}),
    isAllDay: !eventTime,
    ...(eventTime ? { time: eventTime } : {}),
    ...(eventEndTime ? { endTime: eventEndTime } : {}),
    timezone,
    ...(location ? { location } : {}),
    ...(locationUrl ? { locationUrl } : {}),
    ...(watchPlatforms.length > 0 ? { watchPlatforms } : {}),
    members,
    category,
    description: text,
    ...(hashtags ? { hashtags } : {}),
    link: thread.sourceUrl,
    ...(threadLinks.length > 1 ? { threadLinks } : {}),
    ...(threadUpdates && threadUpdates.length > 0 ? { threadUpdates } : {}),
    ...(thread.allPhotos.length > 0 ? { posterUrls: thread.allPhotos } : {}),
    ...(registration ? { registration } : {}),
    ...(purchasing ? { purchasing } : {}),
    ...(winnerAnnouncement ? { winnerAnnouncement } : {}),
    sourceName: formatSourceLabel(thread),
    confidence: eventDate && text.length >= 15 ? ('high' as const) : ('medium' as const),
    isPossibleDuplicate: dup.isPossibleDuplicate,
    ...(dup.matchedExistingTitle ? { matchedExistingTitle: dup.matchedExistingTitle } : {}),
  };
}

function buildProjectCandidateFromThread(
  thread: HydratedSocialThread,
  idx: number,
  todayBkk: string,
  existingItems: Array<{ id?: string; title: string; subtitle?: string; link?: string }>
) {
  const anchorDate = thread.postedDateBkk || todayBkk;
  const text = thread.combinedText || '';
  const lower = text.toLowerCase();
  const allUrls = extractAllUrlsFromThread(thread);
  const members = detectMembersFromText(text, thread.authorHandle);
  const artist = detectProjectArtist(members);
  const title = extractHeadlineTitle(thread);

  let category: 'shows' | 'guest_appearances' | 'movies' | 'music_videos' | 'owned_brands' | 'partner_brands' = 'shows';
  if (/official\s*mv|music\s*video|\bost\b|single|เพลงประกอบ|ปล่อยเพลง/i.test(lower)) {
    category = 'music_videos';
  } else if (/\bmovie\b|\bfilm\b|ภาพยนตร์|เข้าฉายในโรง/i.test(lower)) {
    category = 'movies';
  } else if (/presenter|ambassador|friend\s*of\s*the\s*brand|brand\s*campaign|collab|พรีเซนเตอร์|แบรนด์|lavojoy|grab|nola|anello|chasin/i.test(lower)) {
    category = 'partner_brands';
  } else if (/my\s*brand|founder|ceo|own\s*brand|แบรนด์ของ/i.test(lower)) {
    category = 'owned_brands';
  } else if (/guest|variety|talk\s*show|ep\.?\s*\d+|basedon2stories|high\s*season|school\s*rangers|รายการ/i.test(lower)) {
    category = 'guest_appearances';
  } else if (thread.platform === 'youtube') {
    category = /mv|ost|lyric|audio/i.test(lower) ? 'music_videos' : 'guest_appearances';
  }

  let releaseDate = '';
  for (const line of text.split(/\r?\n/)) {
    const spans = extractDatesFromLine(line, anchorDate);
    if (spans.length > 0) {
      releaseDate = spans[0].startDate;
      break;
    }
  }
  if (!releaseDate && thread.postedDateBkk) {
    releaseDate = thread.postedDateBkk;
  }
  const year = (releaseDate || anchorDate).slice(0, 4);
  const status: 'released' | 'upcoming' | 'ongoing' | 'active' | 'guest' =
    category === 'guest_appearances'
      ? 'guest'
      : category === 'partner_brands' || category === 'owned_brands'
        ? 'active'
        : releaseDate && releaseDate > todayBkk
          ? 'upcoming'
          : 'released';

  const watchLinks: Array<{ label: string; platform?: string; url: string }> = [];
  const seenWatch = new Set<string>();
  const addWatch = (u: string) => {
    if (!u || seenWatch.has(u)) return;
    seenWatch.add(u);
    const info = inferProjectWatchPlatform(u);
    watchLinks.push({ label: info.label, platform: info.platform, url: u });
  };
  if (thread.platform === 'youtube') addWatch(thread.sourceUrl);
  for (const u of allUrls) {
    if (/youtube\.com|youtu\.be|spotify\.com|apple\.com|netflix\.com|viki\.com|iq\.com|viu\.com|wetv\.|gagaoolala\.com|disneyplus|trueid|oned\.net|gmm-tv\.com|shopee\.|lazada\.|shop\.line\.me|tiktok\.com/i.test(u)) {
      addWatch(u);
    }
  }

  let role = '';
  if (/brand\s*ambassador|แบรนด์แอมบาสเดอร์/i.test(lower)) role = 'Brand Ambassador';
  else if (/friend\s*of\s*the\s*brand|เฟรนด์ออฟเดอะแบรนด์/i.test(lower)) role = 'Friend of the Brand';
  else if (/presenter|พรีเซ็นเตอร์/i.test(lower)) role = 'Presenter';

  const isBrandCategory = category === 'partner_brands' || category === 'owned_brands';
  const twitterUrl =
    thread.platform === 'x'
      ? isBrandCategory && thread.authorHandle
        ? `https://x.com/${thread.authorHandle}`
        : thread.sourceUrl
      : allUrls.find((u) => /x\.com|twitter\.com/i.test(u));
  const instagramUrl = thread.platform === 'instagram' ? thread.sourceUrl : allUrls.find((u) => /instagram\.com/i.test(u));
  const officialWebsiteUrl = allUrls.find((u) => !/x\.com|twitter\.com|instagram\.com|youtube\.com|youtu\.be|t\.co|tiktok\.com/i.test(u));

  const tags = (text.match(/#[A-Za-z0-9_\u0E00-\u0E7F]+/g) || [])
    .map((t) => t.replace(/^#/, ''))
    .filter((v, i, arr) => arr.indexOf(v) === i)
    .slice(0, 8);

  const dup = findMatchingExistingItem(title, thread.sourceUrl, existingItems);

  return {
    id: `link-proj-${Date.now()}-${idx}`,
    title,
    category,
    artist,
    status,
    year,
    ...(releaseDate ? { releaseDate } : {}),
    ...(role ? { role } : {}),
    platform:
      category === 'partner_brands'
        ? thread.authorName || watchLinks[0]?.platform || 'Brand Campaign'
        : watchLinks[0]?.platform || (thread.platform === 'youtube' ? 'YouTube' : thread.platform === 'x' ? 'GMMTV / X' : 'Official'),
    description: text,
    ...(thread.authorAvatarUrl ? { avatarUrl: thread.authorAvatarUrl } : {}),
    ...(thread.authorBannerUrl ? { bannerUrl: thread.authorBannerUrl } : {}),
    ...(thread.allPhotos.length > 0 ? { posterUrls: thread.allPhotos } : {}),
    primaryLink: thread.platform === 'youtube' ? thread.sourceUrl : thread.sourceUrl || watchLinks[0]?.url,
    ...(watchLinks.length > 0 ? { watchLinks } : {}),
    ...(twitterUrl ? { twitterUrl } : {}),
    ...(instagramUrl ? { instagramUrl } : {}),
    ...(officialWebsiteUrl ? { officialWebsiteUrl } : {}),
    ...(tags.length > 0 ? { tags } : {}),
    sourceName: formatSourceLabel(thread),
    confidence: 'high' as const,
    isPossibleDuplicate: dup.isPossibleDuplicate,
    ...(dup.matchedExistingTitle ? { matchedExistingTitle: dup.matchedExistingTitle } : {}),
  };
}

function buildFanClubCandidateFromThread(
  thread: HydratedSocialThread,
  idx: number,
  todayBkk: string,
  existingItems: Array<{ id?: string; title: string; subtitle?: string; link?: string }>,
  existingFanClubs: Array<{ id: string; name: string; handle?: string }>
) {
  const anchorDate = thread.postedDateBkk || todayBkk;
  const text = thread.combinedText || '';
  const lower = text.toLowerCase();
  const allUrls = extractAllUrlsFromThread(thread);
  const members = detectMembersFromText(text, thread.authorHandle);
  const actor = detectClubActor(members);
  const country = detectCountryAndFlag(text);
  const title = extractHeadlineTitle(thread);
  const hashtags = extractHashtags(text);
  const { location, locationUrl } = extractLocationInfo(text, allUrls);

  let eventDate = '';
  let eventEndDate: string | undefined;
  let eventTime: string | undefined;
  for (const line of text.split(/\r?\n/)) {
    const spans = extractDatesFromLine(line, anchorDate);
    if (spans.length > 0 && !eventDate) {
      eventDate = spans[0].startDate;
      eventEndDate = spans[0].endDate;
      const t = extractTimesFromLine(line);
      if (t.time) eventTime = t.time;
    }
  }

  let eventCategory: 'cup_sleeve' | 'donation_drive' | 'watch_party' | 'gathering' | 'concert_support' | 'charity' | 'exhibit' | 'birthday' | 'other' = 'other';
  if (/cup\s*sleeve|cupsleeve|cafe\s*event|คาเฟ่|คัพสลีฟ/i.test(lower)) eventCategory = 'cup_sleeve';
  else if (/birthday|bday|hbd|วันเกิด/i.test(lower)) eventCategory = 'birthday';
  else if (/watch\s*party|viewing\s*party|screening|ดูสด/i.test(lower)) eventCategory = 'watch_party';
  else if (/charity|การกุศล|มูลนิธิ/i.test(lower)) eventCategory = 'charity';
  else if (/donation|fundrais|โดเนท|สมทบทุน/i.test(lower)) eventCategory = 'donation_drive';
  else if (/concert\s*support|fan\s*project|โปรเจกต์|โปรเจค/i.test(lower)) eventCategory = 'concert_support';
  else if (/exhibit|gallery|นิทรรศการ/i.test(lower)) eventCategory = 'exhibit';
  else if (/gathering|meetup|meet\s*up|มีตติ้ง/i.test(lower)) eventCategory = 'gathering';

  const isClubEvent = Boolean(eventDate) || eventCategory !== 'other';
  const entryType: 'club' | 'club_event' = isClubEvent ? 'club_event' : 'club';

  const handleClean = thread.authorHandle ? `@${thread.authorHandle.replace(/^@/, '')}` : undefined;
  const clubDisplayName = thread.authorName || handleClean || title;

  // Try matching existing Fan Club by handle or name
  let matchedClubId = '';
  const handleLower = (thread.authorHandle || '').toLowerCase().replace(/^@/, '');
  for (const c of existingFanClubs) {
    const cHandle = (c.handle || '').toLowerCase().replace(/^@/, '');
    if (handleLower && cHandle && (cHandle === handleLower || c.name.toLowerCase().includes(handleLower))) {
      matchedClubId = c.id;
      break;
    }
  }

  const socials: Array<{ platform: string; label?: string; url: string }> = [];
  const addSocial = (u: string) => {
    const plat = inferSocialPlatformFromUrl(u);
    if (!socials.some((s) => s.url === u)) {
      socials.push({ platform: plat, url: u });
    }
  };
  addSocial(thread.sourceUrl);
  for (const u of allUrls) {
    if (socials.length < 5) addSocial(u);
  }

  const funding = extractFundraisingNumbers(text);
  const donationUrl = allUrls.find((u) => /forms\.gle|docs\.google\.com\/forms|paypal|ko-fi|gofundme|tmn|donate|lin\.ee/i.test(u));
  const dup = findMatchingExistingItem(title, thread.sourceUrl, existingItems);

  return {
    id: `link-fc-${Date.now()}-${idx}`,
    entryType,
    sourceName: formatSourceLabel(thread),
    sourceLink: thread.sourceUrl,
    ...(thread.allPhotos.length > 0 ? { posterUrls: thread.allPhotos } : {}),
    confidence: 'high' as const,
    isPossibleDuplicate: dup.isPossibleDuplicate,
    ...(dup.matchedExistingTitle ? { matchedExistingTitle: dup.matchedExistingTitle } : {}),
    club: {
      name: clubDisplayName,
      ...(handleClean ? { handle: handleClean } : {}),
      actor,
      countryCode: country.countryCode,
      countryName: country.countryName,
      ...(country.city ? { city: country.city } : {}),
      flagEmoji: country.flagEmoji,
      description: text,
      socials,
      ...(hashtags ? { hashtags } : {}),
    },
    ...(entryType === 'club_event'
      ? {
          clubEvent: {
            clubName: clubDisplayName,
            ...(handleClean ? { clubHandle: handleClean } : {}),
            ...(matchedClubId ? { matchedClubId } : {}),
            title,
            category: eventCategory,
            date: eventDate || anchorDate,
            ...(eventEndDate && eventEndDate > (eventDate || anchorDate) ? { endDate: eventEndDate } : {}),
            ...(eventTime ? { time: eventTime } : {}),
            ...(location ? { location } : {}),
            ...(locationUrl ? { locationUrl } : {}),
            description: text,
            link: thread.sourceUrl,
            ...(donationUrl ? { donationUrl } : {}),
            ...(funding.targetAmount > 0
              ? {
                  hasFundraisingGoal: true,
                  targetAmount: funding.targetAmount,
                  currentAmount: funding.currentAmount,
                  currency: funding.currency,
                }
              : {}),
          },
        }
      : {}),
  };
}

function buildFoodSupportCandidateFromThread(
  thread: HydratedSocialThread,
  idx: number,
  todayBkk: string,
  existingItems: Array<{ id?: string; title: string; subtitle?: string; link?: string }>
) {
  const anchorDate = thread.postedDateBkk || todayBkk;
  const text = thread.combinedText || '';
  const lower = text.toLowerCase();
  const allUrls = extractAllUrlsFromThread(thread);
  const members = detectMembersFromText(text, thread.authorHandle);
  const actor = detectClubActor(members);
  const country = detectCountryAndFlag(text);
  const title = extractHeadlineTitle(thread);
  const hashtags = extractHashtags(text);
  const { location } = extractLocationInfo(text, allUrls);

  let supportType:
    | 'food_truck'
    | 'coffee_cart'
    | 'snack_boxes'
    | 'flower_stand'
    | 'custom_cake'
    | 'gifting'
    | 'led_billboard'
    | 'other' = 'food_truck';

  if (/coffee\s*truck|coffee\s*cart|รถกาแฟ|ซุ้มกาแฟ/i.test(lower)) supportType = 'coffee_cart';
  else if (/food\s*truck|ฟู้ดทรัค|รถอาหาร/i.test(lower)) supportType = 'food_truck';
  else if (/snack\s*box|lunch\s*box|catering|ข้าวกล่อง|ขนม|เบรค/i.test(lower)) supportType = 'snack_boxes';
  else if (/flower|bouquet|ดอกไม้|ช่อดอกไม้|แบ็คดรอป/i.test(lower)) supportType = 'flower_stand';
  else if (/cake|เค้ก/i.test(lower)) supportType = 'custom_cake';
  else if (/led|billboard|screen|จอบิลบอร์ด|จอ\s*led|ป้ายไฟ/i.test(lower)) supportType = 'led_billboard';
  else if (/gift|ของขวัญ|โดเนท/i.test(lower)) supportType = 'gifting';

  let status: 'open' | 'reached' | 'delivered' = 'open';
  if (/delivered|completed|thank\s*you|ส่งมอบ|เรียบร้อยแล้ว|ขอบคุณทุกคน/i.test(lower)) status = 'delivered';
  else if (/goal\s*reached|closed|ครบยอด|ปิดรับ/i.test(lower)) status = 'reached';

  let eventDate = '';
  let deadline = '';
  for (const line of text.split(/\r?\n/)) {
    const spans = extractDatesFromLine(line, anchorDate);
    if (spans.length === 0) continue;
    if (/deadline|ปิดรับ|ภายในวันที่|ถึงวันที่|close/i.test(line) && !deadline) {
      deadline = spans[0].endDate || spans[0].startDate;
    } else if (!eventDate) {
      eventDate = spans[0].startDate;
    }
  }

  const funding = extractFundraisingNumbers(text);
  const organizerName = thread.authorName || (thread.authorHandle ? `@${thread.authorHandle}` : 'Fanbase Organizer');
  const donationUrl = allUrls.find((u) => /forms\.gle|docs\.google\.com\/forms|paypal|ko-fi|gofundme|tmn|donate|lin\.ee/i.test(u));
  const dup = findMatchingExistingItem(title, thread.sourceUrl, existingItems);

  return {
    id: `link-food-${Date.now()}-${idx}`,
    title,
    actor,
    supportType,
    status,
    ...(eventDate ? { eventDate } : {}),
    ...(deadline ? { deadline } : {}),
    ...(location ? { location } : {}),
    countryCode: country.countryCode,
    countryName: country.countryName,
    flagEmoji: country.flagEmoji,
    organizerName,
    organizerContactUrl: thread.sourceUrl,
    description: text,
    targetAmount: funding.targetAmount,
    currentAmount: funding.currentAmount,
    currency: funding.currency,
    ...(donationUrl ? { donationUrl } : {}),
    announcementUrl: thread.sourceUrl,
    ...(thread.allPhotos.length > 0 ? { proofPhotos: thread.allPhotos } : {}),
    ...(hashtags ? { hashtags } : {}),
    sourceName: formatSourceLabel(thread),
    confidence: 'high' as const,
    isPossibleDuplicate: dup.isPossibleDuplicate,
    ...(dup.matchedExistingTitle ? { matchedExistingTitle: dup.matchedExistingTitle } : {}),
  };
}

const GENERIC_CAMPAIGN_HASHTAGS = new Set([
  '#gmmtv',
  '#jimmysea',
  '#jimmy',
  '#sea',
  '#sea_tawinan',
  '#seatawinan',
  '#jimmyyjp',
  '#jitaraphol',
  '#avocean',
  '#จิมมี่ซี',
  '#จิมมี่',
  '#ซีทวินันท์',
  '#อะโวเชี่ยน',
]);

function extractCampaignHashtags(text: string): Set<string> {
  const matches = text.match(/#[A-Za-z0-9_\u0E00-\u0E7F]+/g) || [];
  const tags = new Set<string>();
  for (const tag of matches) {
    const low = tag.toLowerCase();
    if (low.length >= 4 && !GENERIC_CAMPAIGN_HASHTAGS.has(low)) {
      tags.add(low);
    }
  }
  return tags;
}

function getThreadSortKey(th: HydratedSocialThread): string {
  const firstId = th.parts[0]?.id;
  if (firstId && /^\d+$/.test(firstId)) {
    return firstId.padStart(25, '0');
  }
  return th.postedDateBkk || '9999-99-99';
}

function combineThreadPair(target: HydratedSocialThread, incoming: HydratedSocialThread): HydratedSocialThread {
  const partMap = new Map<string, HydratedSocialThread['parts'][number]>();
  for (const p of [...target.parts, ...incoming.parts]) {
    const key = p.id || p.url;
    if (!partMap.has(key)) partMap.set(key, p);
  }
  const combinedParts = [...partMap.values()].sort((a, b) => {
    const aNum = Boolean(a.id && /^\d+$/.test(a.id));
    const bNum = Boolean(b.id && /^\d+$/.test(b.id));
    if (aNum && bNum) {
      return a.id!.length !== b.id!.length ? a.id!.length - b.id!.length : a.id!.localeCompare(b.id!);
    }
    // Keep status posts before bare profile entries so the announcement post leads
    if (aNum && !bNum) return -1;
    if (!aNum && bNum) return 1;
    return 0;
  });
  const allPhotos: string[] = [];
  for (const p of combinedParts) {
    for (const ph of p.photos) {
      if (!allPhotos.includes(ph)) allPhotos.push(ph);
    }
  }
  const hasStatusPost = combinedParts.some((p) => Boolean(p.id));
  const textParts = hasStatusPost
    ? combinedParts.filter((p) => Boolean(p.id)).map((p) => p.text).filter(Boolean)
    : combinedParts.map((p) => p.text).filter(Boolean);
  const combinedText = textParts.join('\n\n---\n\n');
  const resolvedMap = new Map<string, string>();
  for (const rl of [...(target.resolvedLinks || []), ...(incoming.resolvedLinks || [])]) {
    resolvedMap.set(rl.shortUrl, rl.resolvedUrl);
  }
  const leadPageTitle = hasStatusPost
    ? (target.parts.some((p) => Boolean(p.id)) ? target.pageTitle : undefined) ||
      (incoming.parts.some((p) => Boolean(p.id)) ? incoming.pageTitle : undefined)
    : target.pageTitle || incoming.pageTitle;
  return {
    ...target,
    sourceUrl: combinedParts[0]?.url || target.sourceUrl,
    authorName: target.authorName || incoming.authorName,
    authorAvatarUrl: target.authorAvatarUrl || incoming.authorAvatarUrl,
    authorBannerUrl: target.authorBannerUrl || incoming.authorBannerUrl,
    pageTitle: leadPageTitle,
    postedDateBkk: target.postedDateBkk || incoming.postedDateBkk,
    parts: combinedParts,
    allPhotos,
    combinedText,
    resolvedLinks:
      resolvedMap.size > 0
        ? [...resolvedMap.entries()].map(([shortUrl, resolvedUrl]) => ({ shortUrl, resolvedUrl }))
        : undefined,
  };
}

// Merge pasted links that belong to the same thread, same-author same-day/campaign burst, or when combineIntoSingle is enabled
function mergeRelatedThreads(
  threads: HydratedSocialThread[],
  combineIntoSingle = false
): HydratedSocialThread[] {
  if (threads.length <= 1) return threads;

  // Sort chronologically first so the earliest/lead announcement becomes the primary title & hero photo
  const sorted = [...threads].sort((a, b) => getThreadSortKey(a).localeCompare(getThreadSortKey(b)));

  if (combineIntoSingle) {
    return [sorted.reduce((acc, next) => combineThreadPair(acc, next))];
  }

  const merged: HydratedSocialThread[] = [];
  for (const th of sorted) {
    const thIds = new Set(th.parts.map((p) => p.id).filter(Boolean));
    const thCampaignTags = extractCampaignHashtags(th.combinedText);
    const thIsBareXProfile = th.platform === 'x' && th.parts.every((p) => !p.id);

    const existingIdx = merged.findIndex((m) => {
      const sameHandle =
        Boolean(m.authorHandle && th.authorHandle) &&
        m.authorHandle.toLowerCase() === th.authorHandle.toLowerCase();

      // 1. Overlapping X status IDs (same self-reply thread)
      if (
        m.platform === 'x' &&
        th.platform === 'x' &&
        sameHandle &&
        m.parts.some((p) => p.id && thIds.has(p.id))
      ) {
        return true;
      }

      // 2. Bare X profile link merged with status post(s) from the same X account
      if (
        m.platform === 'x' &&
        th.platform === 'x' &&
        sameHandle &&
        (thIsBareXProfile || m.parts.every((p) => !p.id))
      ) {
        return true;
      }

      // 3. Same author posting multiple standalone posts on the same day / within 1 day (e.g. brand launch burst)
      if (
        sameHandle &&
        m.postedDateBkk &&
        th.postedDateBkk &&
        daysBetweenDateKeys(m.postedDateBkk, th.postedDateBkk) <= 1
      ) {
        return true;
      }

      // 4. Same author sharing a specific campaign hashtag
      if (sameHandle && thCampaignTags.size > 0) {
        const mTags = extractCampaignHashtags(m.combinedText);
        for (const tag of thCampaignTags) {
          if (mTags.has(tag)) return true;
        }
      }

      return false;
    });

    if (existingIdx === -1) {
      merged.push(th);
    } else {
      merged[existingIdx] = combineThreadPair(merged[existingIdx], th);
    }
  }
  return merged;
}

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

// Runtime-safe ArrayBuffer -> Base64 encoder (works in both Node.js and Cloudflare Workers without Buffer)
function arrayBufferToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function toCompactPosterFetchUrl(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    if (u.hostname.endsWith('twimg.com') && u.pathname.includes('/media/')) {
      u.searchParams.set('name', 'medium');
      return u.toString();
    }
  } catch {}
  return rawUrl;
}

function isValidIsoDateStr(v: unknown): v is string {
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.trim());
}

function normalizeVisionTimeStr(v: unknown): string | undefined {
  if (typeof v !== 'string') return undefined;
  const trimmed = v.trim();
  const m = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return undefined;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return undefined;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

interface PosterVisionResult {
  status: 'ok' | 'skipped' | 'billing_required' | 'unavailable';
  fields?: {
    eventDate?: string;
    eventEndDate?: string;
    eventTime?: string;
    eventEndTime?: string;
    location?: string;
    purchasing?: {
      startDate?: string;
      startTime?: string;
      endDate?: string;
      endTime?: string;
      notes?: string;
    };
    registration?: {
      startDate?: string;
      startTime?: string;
      endDate?: string;
      endTime?: string;
      notes?: string;
    };
    winnerAnnouncement?: {
      date?: string;
      time?: string;
      notes?: string;
    };
  };
}

// Read Thai/English event details printed inside attached poster images via Gemini Vision (Interactions API)
async function extractScheduleDetailsFromPostersWithGemini(
  posterUrls: string[],
  captionText: string,
  anchorDate: string,
  apiKey?: string
): Promise<PosterVisionResult> {
  if (!apiKey || posterUrls.length === 0) {
    return { status: 'skipped' };
  }

  try {
    const targetUrls = posterUrls.slice(0, 6).map(toCompactPosterFetchUrl);
    const fetchedImages = await Promise.all(
      targetUrls.map(async (url) => {
        try {
          const res = await fetchWithTimeout(url, { headers: { Accept: 'image/*' } }, 7000);
          if (!res.ok) return null;
          const contentType = (res.headers.get('content-type') || 'image/jpeg').split(';')[0].trim().toLowerCase();
          if (!contentType.startsWith('image/')) return null;
          const buf = await res.arrayBuffer();
          if (buf.byteLength === 0 || buf.byteLength > 4 * 1024 * 1024) return null;
          return {
            type: 'image' as const,
            mime_type: contentType,
            data: arrayBufferToBase64(buf),
          };
        } catch {
          return null;
        }
      })
    );

    const imageBlocks = fetchedImages.filter((img): img is NonNullable<typeof img> => Boolean(img));
    if (imageBlocks.length === 0) {
      return { status: 'skipped' };
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const prompt = `Read ALL text inside these Thai/English fan event poster images carefully and extract schedule periods that may be missing from the post caption.
Reference post date (Bangkok): ${anchorDate}.
Post caption for context:
${captionText.slice(0, 1200)}

RULES:
1. Convert Thai Buddhist Era years accurately: 2569 = 2026, 2570 = 2027, 2571 = 2028, 69 = 2026, 70 = 2027.
2. Return dates strictly as YYYY-MM-DD and times as 24-hour HH:MM (Bangkok time). Return "" (empty string) for any field NOT explicitly printed in the posters.
3. "purchasing" covers Top Spender spending/accumulating periods (สะสมยอด / Top Spender / ระยะเวลากิจกรรม / ซื้อสินค้า / สั่งซื้อ / Ticket Sale / Pre-order).
4. "registration" covers receipt submission / form registration periods (ลงทะเบียน / ส่งใบเสร็จ / กรอกฟอร์ม).
5. "winnerAnnouncement" covers Winner / Lucky Fan / Top Spender announcement date & time (ประกาศผล / ประกาศรายชื่อผู้โชคดี).
6. Keep notes concise (max 160 chars) summarizing key rules/eligibility if shown.`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: [
        ...imageBlocks,
        {
          type: 'text',
          text: prompt,
        },
      ],
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            eventDate: { type: 'string' },
            eventEndDate: { type: 'string' },
            eventTime: { type: 'string' },
            eventEndTime: { type: 'string' },
            location: { type: 'string' },
            purchasingStartDate: { type: 'string' },
            purchasingStartTime: { type: 'string' },
            purchasingEndDate: { type: 'string' },
            purchasingEndTime: { type: 'string' },
            purchasingNotes: { type: 'string' },
            registrationStartDate: { type: 'string' },
            registrationStartTime: { type: 'string' },
            registrationEndDate: { type: 'string' },
            registrationEndTime: { type: 'string' },
            registrationNotes: { type: 'string' },
            winnerAnnouncementDate: { type: 'string' },
            winnerAnnouncementTime: { type: 'string' },
            winnerAnnouncementNotes: { type: 'string' },
          },
        },
      },
    });

    const rawText = interaction.output_text?.trim() || '';
    if (!rawText) return { status: 'unavailable' };

    const parsed = JSON.parse(rawText) as Record<string, unknown>;
    const purchasing =
      isValidIsoDateStr(parsed.purchasingStartDate) || isValidIsoDateStr(parsed.purchasingEndDate)
        ? {
            ...(isValidIsoDateStr(parsed.purchasingStartDate) ? { startDate: parsed.purchasingStartDate.trim() } : {}),
            ...(normalizeVisionTimeStr(parsed.purchasingStartTime)
              ? { startTime: normalizeVisionTimeStr(parsed.purchasingStartTime) }
              : {}),
            ...(isValidIsoDateStr(parsed.purchasingEndDate) ? { endDate: parsed.purchasingEndDate.trim() } : {}),
            ...(normalizeVisionTimeStr(parsed.purchasingEndTime)
              ? { endTime: normalizeVisionTimeStr(parsed.purchasingEndTime) }
              : {}),
            ...(typeof parsed.purchasingNotes === 'string' && parsed.purchasingNotes.trim()
              ? { notes: parsed.purchasingNotes.trim().slice(0, 180) }
              : {}),
          }
        : undefined;

    const registration =
      isValidIsoDateStr(parsed.registrationStartDate) || isValidIsoDateStr(parsed.registrationEndDate)
        ? {
            ...(isValidIsoDateStr(parsed.registrationStartDate)
              ? { startDate: parsed.registrationStartDate.trim() }
              : {}),
            ...(normalizeVisionTimeStr(parsed.registrationStartTime)
              ? { startTime: normalizeVisionTimeStr(parsed.registrationStartTime) }
              : {}),
            ...(isValidIsoDateStr(parsed.registrationEndDate) ? { endDate: parsed.registrationEndDate.trim() } : {}),
            ...(normalizeVisionTimeStr(parsed.registrationEndTime)
              ? { endTime: normalizeVisionTimeStr(parsed.registrationEndTime) }
              : {}),
            ...(typeof parsed.registrationNotes === 'string' && parsed.registrationNotes.trim()
              ? { notes: parsed.registrationNotes.trim().slice(0, 180) }
              : {}),
          }
        : undefined;

    const winnerAnnouncement = isValidIsoDateStr(parsed.winnerAnnouncementDate)
      ? {
          date: parsed.winnerAnnouncementDate.trim(),
          ...(normalizeVisionTimeStr(parsed.winnerAnnouncementTime)
            ? { time: normalizeVisionTimeStr(parsed.winnerAnnouncementTime) }
            : {}),
          ...(typeof parsed.winnerAnnouncementNotes === 'string' && parsed.winnerAnnouncementNotes.trim()
            ? { notes: parsed.winnerAnnouncementNotes.trim().slice(0, 180) }
            : {}),
        }
      : undefined;

    return {
      status: 'ok',
      fields: {
        ...(isValidIsoDateStr(parsed.eventDate) ? { eventDate: parsed.eventDate.trim() } : {}),
        ...(isValidIsoDateStr(parsed.eventEndDate) ? { eventEndDate: parsed.eventEndDate.trim() } : {}),
        ...(normalizeVisionTimeStr(parsed.eventTime) ? { eventTime: normalizeVisionTimeStr(parsed.eventTime) } : {}),
        ...(normalizeVisionTimeStr(parsed.eventEndTime)
          ? { eventEndTime: normalizeVisionTimeStr(parsed.eventEndTime) }
          : {}),
        ...(typeof parsed.location === 'string' && parsed.location.trim() && !isOnlineOnlyLocation(parsed.location)
          ? { location: parsed.location.trim().slice(0, 140) }
          : {}),
        ...(purchasing ? { purchasing } : {}),
        ...(registration ? { registration } : {}),
        ...(winnerAnnouncement ? { winnerAnnouncement } : {}),
      },
    };
  } catch (err: any) {
    const statusCode = err?.statusCode || err?.cause?.statusCode || err?.status;
    const msg = String(err?.cause?.error?.message || err?.message || '');
    if (statusCode === 402 || /payment_required|credits are depleted|billing/i.test(msg)) {
      return { status: 'billing_required' };
    }
    return { status: 'unavailable' };
  }
}

// Runtime-agnostic Owner-Only Direct Link Extractor (with automatic Gemini Vision poster reading when dates are inside images)
export async function runOwnerScheduleScan(
  body: Record<string, any>,
  options: {
    apiKey?: string;
    firebaseConfig: FirebaseAppletConfig;
    clientIp?: string;
    missingKeyHint?: string;
  }
): Promise<ApiHandlerResult> {
  try {
    const {
      ownerEmail,
      ownerPassword,
      targetSection = 'schedules',
      existingEvents = [],
      existingItems = [],
      existingFanClubs = [],
      sourceUrls = [],
      combineIntoSingle = false,
      clientHydratedThreads = [],
    } = body || {};

    const safeTargetSection: ScannerTargetSection =
      targetSection === 'projects' || targetSection === 'fanclubs' || targetSection === 'food_support'
        ? targetSection
        : 'schedules';

    // 1. Verify Hub Owner server-side against Firestore admin_accounts
    const authCheck = await verifyOwnerAccountServerSide(
      ownerEmail,
      ownerPassword,
      options.firebaseConfig
    );
    if (!authCheck.ok) {
      return { status: 403, payload: { error: authCheck.reason || 'Forbidden' } };
    }

    // 2. Per-IP rate limit
    const rate = checkScanRateLimit(options.clientIp || 'unknown');
    if (!rate.allowed) {
      return {
        status: 429,
        payload: {
          error: `Please wait ${rate.retryAfterSec}s before running another link extraction.`,
        },
      };
    }

    // 3. Validate & sanitize pasted URLs (required — Auto-Scan Web is removed)
    const sanitizedSourceUrls: string[] = [];
    if (Array.isArray(sourceUrls)) {
      for (const rawU of sourceUrls) {
        const clean = sanitizePublicWebUrl(rawU);
        if (clean && !sanitizedSourceUrls.includes(clean) && sanitizedSourceUrls.length < 8) {
          sanitizedSourceUrls.push(clean);
        }
      }
    }

    if (sanitizedSourceUrls.length === 0) {
      return {
        status: 400,
        payload: {
          error: 'Paste at least one valid X/Twitter, Instagram, YouTube, Facebook, or web URL to extract.',
        },
      };
    }

    // Sanitize optional browser-side pre-hydrated X/Twitter fallback threads (used when edge workers cannot reach fxtwitter/vxtwitter)
    const clientThreadByKey = new Map<string, HydratedSocialThread>();
    if (Array.isArray(clientHydratedThreads)) {
      for (const rawTh of clientHydratedThreads.slice(0, 8)) {
        if (!rawTh || typeof rawTh !== 'object') continue;
        const safeSource = sanitizePublicWebUrl((rawTh as any).sourceUrl);
        if (!safeSource) continue;
        const statusId = extractXStatusId(safeSource);
        const profileHandle = statusId ? null : extractXProfileHandle(safeSource);
        if (!statusId && !profileHandle) continue;

        const cleanPhotos = Array.isArray((rawTh as any).allPhotos)
          ? (rawTh as any).allPhotos
              .map((p: unknown) => sanitizePublicWebUrl(p))
              .filter(Boolean)
              .slice(0, 12)
          : [];
        const cleanText =
          typeof (rawTh as any).combinedText === 'string'
            ? (rawTh as any).combinedText.trim().slice(0, 12000)
            : '';
        if (!cleanText && cleanPhotos.length === 0) continue;

        const authorHandle =
          typeof (rawTh as any).authorHandle === 'string' && (rawTh as any).authorHandle.trim()
            ? (rawTh as any).authorHandle.trim().replace(/^@/, '').toLowerCase().slice(0, 40)
            : (profileHandle || 'x').toLowerCase();
        const authorName =
          typeof (rawTh as any).authorName === 'string' && (rawTh as any).authorName.trim()
            ? (rawTh as any).authorName.trim().slice(0, 120)
            : undefined;
        const authorAvatarUrl = upgradeXAvatarUrl((rawTh as any).authorAvatarUrl);
        const authorBannerUrl = upgradeXBannerUrl((rawTh as any).authorBannerUrl);
        const postedDateBkk =
          typeof (rawTh as any).postedDateBkk === 'string' && /^\d{4}-\d{2}-\d{2}$/.test((rawTh as any).postedDateBkk)
            ? (rawTh as any).postedDateBkk
            : undefined;

        const normalizedClientThread: HydratedSocialThread = {
          sourceUrl: safeSource,
          platform: 'x',
          authorHandle,
          ...(authorName ? { authorName } : {}),
          ...(authorAvatarUrl ? { authorAvatarUrl } : {}),
          ...(authorBannerUrl ? { authorBannerUrl } : {}),
          ...(postedDateBkk ? { postedDateBkk } : {}),
          parts: [
            {
              ...(statusId ? { id: statusId } : {}),
              url: safeSource,
              text: cleanText,
              photos: cleanPhotos,
            },
          ],
          allPhotos: cleanPhotos,
          combinedText: cleanText,
        };

        const lookupKey = statusId ? `status:${statusId}` : `profile:${profileHandle!.toLowerCase()}`;
        clientThreadByKey.set(lookupKey, normalizedClientThread);
      }
    }

    const todayBkk = getBangkokTodayKey();

    // 4. Hydrate every pasted link directly (100% free, zero AI calls)
    const hydratedRaw: HydratedSocialThread[] = [];
    const failedUrls: string[] = [];

    await Promise.all(
      sanitizedSourceUrls.map(async (u) => {
        let th: HydratedSocialThread | null = null;
        const xStatusId = extractXStatusId(u);
        const xProfileHandle = xStatusId ? null : extractXProfileHandle(u);

        if (xStatusId) {
          th = await hydrateXStatusThread(u);
          const clientFallback = clientThreadByKey.get(`status:${xStatusId}`);
          if (clientFallback) {
            if (!th) {
              const resolvedLinks = await resolveShortLinksInText(clientFallback.combinedText);
              th = {
                ...clientFallback,
                ...(resolvedLinks.length > 0 ? { resolvedLinks } : {}),
              };
            } else if (th.allPhotos.length === 0 && clientFallback.allPhotos.length > 0) {
              // Merge HD photos/avatar/banner from browser hydration when server used oEmbed fallback
              th = {
                ...th,
                allPhotos: clientFallback.allPhotos,
                parts: th.parts.map((pt, i) =>
                  i === 0 && pt.photos.length === 0 ? { ...pt, photos: clientFallback.allPhotos } : pt
                ),
                ...(!th.authorAvatarUrl && clientFallback.authorAvatarUrl
                  ? { authorAvatarUrl: clientFallback.authorAvatarUrl }
                  : {}),
                ...(!th.authorBannerUrl && clientFallback.authorBannerUrl
                  ? { authorBannerUrl: clientFallback.authorBannerUrl }
                  : {}),
                ...(!th.postedDateBkk && clientFallback.postedDateBkk
                  ? { postedDateBkk: clientFallback.postedDateBkk }
                  : {}),
              };
            }
          }
        } else if (xProfileHandle) {
          th = await hydrateXProfile(u);
          const clientFallback = clientThreadByKey.get(`profile:${xProfileHandle.toLowerCase()}`);
          if (!th && clientFallback) {
            th = clientFallback;
          }
        } else if (extractInstagramShortcode(u)) {
          th = await hydrateInstagramPost(u);
        } else if (extractYouTubeVideoId(u)) {
          th = await hydrateYouTubeVideo(u);
        } else {
          th = await hydrateGenericWebPage(u);
        }

        if (th) {
          hydratedRaw.push(th);
        } else {
          failedUrls.push(u);
        }
      })
    );

    if (hydratedRaw.length === 0) {
      return {
        status: 422,
        payload: {
          error:
            'Could not read public content from the pasted link(s). Make sure the post is public (X/Twitter, Instagram, YouTube, or an open webpage) and try again.',
        },
      };
    }

    const hydratedThreads = mergeRelatedThreads(hydratedRaw, Boolean(combineIntoSingle));

    const safeExistingEvents: Array<{ title: string; date: string; link?: string }> = Array.isArray(existingEvents)
      ? existingEvents
          .filter((ev: any) => ev && typeof ev.title === 'string' && typeof ev.date === 'string')
          .slice(0, 160)
          .map((ev: any) => ({
            title: ev.title.trim().slice(0, 180),
            date: ev.date.trim().slice(0, 10),
            ...(typeof ev.link === 'string' && ev.link.trim() ? { link: ev.link.trim() } : {}),
          }))
      : [];

    const safeExistingItems: Array<{ id?: string; title: string; subtitle?: string; link?: string }> = Array.isArray(existingItems)
      ? existingItems
          .filter((it: any) => it && typeof it.title === 'string')
          .slice(0, 160)
          .map((it: any) => ({
            ...(typeof it.id === 'string' ? { id: it.id } : {}),
            title: it.title.trim().slice(0, 180),
            ...(typeof it.subtitle === 'string' ? { subtitle: it.subtitle.trim().slice(0, 120) } : {}),
            ...(typeof it.link === 'string' && it.link.trim() ? { link: it.link.trim() } : {}),
          }))
      : [];

    const safeExistingFanClubs: Array<{ id: string; name: string; handle?: string }> = Array.isArray(existingFanClubs)
      ? existingFanClubs
          .filter((c: any) => c && typeof c.id === 'string' && typeof c.name === 'string')
          .slice(0, 120)
          .map((c: any) => ({
            id: c.id.trim().slice(0, 80),
            name: c.name.trim().slice(0, 120),
            ...(typeof c.handle === 'string' && c.handle.trim() ? { handle: c.handle.trim().slice(0, 80) } : {}),
          }))
      : [];

    const failedNote =
      failedUrls.length > 0
        ? ` (${failedUrls.length} link${failedUrls.length === 1 ? '' : 's'} could not be fetched publicly.)`
        : '';

    const scannedAt = new Date().toISOString();

    if (safeTargetSection === 'projects') {
      const projects = hydratedThreads.map((th, idx) =>
        buildProjectCandidateFromThread(th, idx, todayBkk, safeExistingItems)
      );
      return {
        status: 200,
        payload: {
          targetSection: 'projects',
          projects,
          scanNote: `Extracted ${projects.length} project${projects.length === 1 ? '' : 's'} directly from your pasted link${sanitizedSourceUrls.length === 1 ? '' : 's'} (free direct fetch).${failedNote}`,
          windowLabel: 'Direct Link Extraction • Projects',
          scannedAt,
        },
      };
    }

    if (safeTargetSection === 'fanclubs') {
      const fanClubs = hydratedThreads.map((th, idx) =>
        buildFanClubCandidateFromThread(th, idx, todayBkk, safeExistingItems, safeExistingFanClubs)
      );
      return {
        status: 200,
        payload: {
          targetSection: 'fanclubs',
          fanClubs,
          scanNote: `Extracted ${fanClubs.length} fan club item${fanClubs.length === 1 ? '' : 's'} directly from your pasted link${sanitizedSourceUrls.length === 1 ? '' : 's'} (free direct fetch).${failedNote}`,
          windowLabel: 'Direct Link Extraction • Fan Clubs',
          scannedAt,
        },
      };
    }

    if (safeTargetSection === 'food_support') {
      const foodProjects = hydratedThreads.map((th, idx) =>
        buildFoodSupportCandidateFromThread(th, idx, todayBkk, safeExistingItems)
      );
      return {
        status: 200,
        payload: {
          targetSection: 'food_support',
          foodProjects,
          scanNote: `Extracted ${foodProjects.length} food support project${foodProjects.length === 1 ? '' : 's'} directly from your pasted link${sanitizedSourceUrls.length === 1 ? '' : 's'} (free direct fetch).${failedNote}`,
          windowLabel: 'Direct Link Extraction • Food Support',
          scannedAt,
        },
      };
    }

    // Default: schedules (100% free — attached poster OCR runs automatically in the Owner's browser via tesseract.js)
    const events = hydratedThreads.map((th, idx) =>
      buildScheduleCandidateFromThread(th, idx, todayBkk, safeExistingEvents)
    );

    return {
      status: 200,
      payload: {
        targetSection: 'schedules',
        events,
        scanNote: `Extracted ${events.length} schedule${events.length === 1 ? '' : 's'} & all attached photos directly from your pasted link${sanitizedSourceUrls.length === 1 ? '' : 's'} (100% free). Review or click Edit First if you want to tweak any field.${failedNote}`,
        windowLabel: 'Direct Link Extraction • Schedules',
        scannedAt,
      },
    };
  } catch (error: any) {
    console.error('Owner link extraction error:', error);
    return {
      status: 500,
      payload: {
        error: error?.message || 'Could not extract data from the pasted link(s). Please try again.',
      },
    };
  }
}
