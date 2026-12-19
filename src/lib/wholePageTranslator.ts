import { TRANSLATION_LANGUAGES } from './translateService';

export const SITE_LANGUAGE_STORAGE_KEY = 'avocean_site_language';
const PAGE_TRANS_CACHE_STORAGE_KEY = 'avocean_page_trans_cache_v1';
const MAX_PERSISTED_CACHE_ENTRIES = 1500;

export type SiteLanguageCode = 'original' | string;

const SKIP_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'TEXTAREA',
  'INPUT',
  'SELECT',
  'OPTION',
  'CODE',
  'PRE',
  'SVG',
  'MATH',
  'IFRAME',
  'CANVAS',
]);

// Standalone proper nouns / brand names that should not be distorted by machine translation
const PROPER_NOUN_SKIP_SET = new Set([
  'jimmy',
  'sea',
  'jimmysea',
  'avocean',
  'gmmtv',
  'gmm25',
  'shopee',
  'lazada',
  'line',
  'line shopping',
  'line openchat',
  'youtube',
  'instagram',
  'tiktok',
  'facebook',
  'threads',
  'twitter',
  'x',
  'viki',
  'iqiyi',
  'viu',
  'wetv',
  'netflix',
  'spotify',
  'apple music',
  'bilibili',
  'trueid',
  'ais play',
  'disney+',
  'gagaoolala',
  'weibo',
  'oned',
  'one31',
  'bkk',
  'ict',
  'hkt',
  'jst',
  'kst',
  'sgt',
  'pht',
  'utc',
  'gmt',
  'am',
  'pm',
  'tba',
  'tbd',
  'ok',
]);

interface NodeRecord {
  original: string;
  lastApplied?: string;
  lastLang?: string;
}

const memoryCache = new Map<string, string>();
let cacheLoaded = false;
let cacheSaveTimer: ReturnType<typeof setTimeout> | null = null;
let gtxCooldownUntil = 0;

function loadPersistedCache(): void {
  if (cacheLoaded) return;
  cacheLoaded = true;
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(PAGE_TRANS_CACHE_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === 'string' && v.trim()) {
          memoryCache.set(k, v);
        }
      }
    }
  } catch {
    // Ignore storage read errors
  }
}

function scheduleSaveCache(): void {
  if (typeof window === 'undefined') return;
  if (cacheSaveTimer) return;
  cacheSaveTimer = setTimeout(() => {
    cacheSaveTimer = null;
    try {
      const entries = Array.from(memoryCache.entries());
      const trimmed =
        entries.length > MAX_PERSISTED_CACHE_ENTRIES
          ? entries.slice(entries.length - MAX_PERSISTED_CACHE_ENTRIES)
          : entries;
      if (trimmed.length !== entries.length) {
        memoryCache.clear();
        for (const [k, v] of trimmed) memoryCache.set(k, v);
      }
      const obj: Record<string, string> = {};
      for (const [k, v] of trimmed) obj[k] = v;
      window.localStorage.setItem(PAGE_TRANS_CACHE_STORAGE_KEY, JSON.stringify(obj));
    } catch {
      // Ignore quota errors
    }
  }, 800);
}

function cacheKey(lang: string, text: string): string {
  return `${lang}::${text}`;
}

export function getSavedSiteLanguage(): SiteLanguageCode {
  if (typeof window === 'undefined') return 'original';
  try {
    const saved = window.localStorage.getItem(SITE_LANGUAGE_STORAGE_KEY);
    if (!saved || saved === 'original') return 'original';
    if (TRANSLATION_LANGUAGES.some((l) => l.code === saved)) return saved;
  } catch {
    // Ignore storage errors
  }
  return 'original';
}

export function saveSiteLanguage(lang: SiteLanguageCode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SITE_LANGUAGE_STORAGE_KEY, lang);
  } catch {
    // Ignore storage errors
  }
}

function isInvalidTranslation(candidate: unknown): boolean {
  if (!candidate || typeof candidate !== 'string') return true;
  const upper = candidate.toUpperCase().trim();
  if (!upper) return true;
  if (upper.includes('QUERY LENGTH LIMIT')) return true;
  if (upper.startsWith('MYMEMORY WARNING')) return true;
  if (upper.includes('INVALID TARGET LANGUAGE')) return true;
  if (upper.includes('YOU HAVE USED ALL YOUR FREE QUOTA')) return true;
  if (upper.includes('PLEASE SELECT TWO DISTINCT LANGUAGES')) return true;
  if (upper.includes('IS NOT A VALID LANGUAGE')) return true;
  return false;
}

function detectNonLatinScript(text: string): string | null {
  if (/[\u0E00-\u0E7F]/.test(text)) return 'th';
  if (/[\u3040-\u30FF]/.test(text)) return 'ja';
  if (/[\uAC00-\uD7AF]/.test(text)) return 'ko';
  if (/[\u4E00-\u9FFF]/.test(text)) return 'zh-CN';
  if (/[\u0600-\u06FF]/.test(text)) return 'ar';
  return null;
}

function isAlreadyTargetScriptOnly(trimmed: string, targetLang: string): boolean {
  const targetPrefix = targetLang.split('-')[0].toLowerCase();
  const hasLatinWord = /[A-Za-z]{3,}/.test(
    trimmed
      .replace(/https?:\/\/\S+/gi, '')
      .replace(/[#@][\p{L}\p{N}_-]+/gu, '')
  );
  const hasThai = /[\u0E00-\u0E7F]/.test(trimmed);
  const hasJa = /[\u3040-\u30FF]/.test(trimmed);
  const hasKo = /[\uAC00-\uD7AF]/.test(trimmed);
  const hasZh = /[\u4E00-\u9FFF]/.test(trimmed);
  const hasAr = /[\u0600-\u06FF]/.test(trimmed);

  if (targetPrefix === 'th') return hasThai && !hasLatinWord && !hasJa && !hasKo && !hasZh;
  if (targetPrefix === 'ja') return hasJa && !hasLatinWord && !hasThai && !hasKo;
  if (targetPrefix === 'ko') return hasKo && !hasLatinWord && !hasThai && !hasJa;
  if (targetPrefix === 'zh') return hasZh && !hasJa && !hasLatinWord && !hasThai && !hasKo;
  if (targetPrefix === 'ar') return hasAr && !hasLatinWord && !hasThai;
  return false;
}

function shouldSkipText(raw: string, targetLang: string): boolean {
  const trimmed = raw.trim();
  if (trimmed.length < 2) return true;
  if (!/\p{L}/u.test(trimmed)) return true;

  const lower = trimmed.toLowerCase();
  if (PROPER_NOUN_SKIP_SET.has(lower)) return true;

  // Pure URL, email, handle, or hashtag-only string
  if (/^(?:https?:\/\/|www\.)\S+$/i.test(trimmed)) return true;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return true;
  if (/^(?:[#@][\p{L}\p{N}_.-]+\s*)+$/u.test(trimmed)) return true;

  // Pure clock / time / timezone / zoom / countdown tokens
  if (/^(?:a[-+]{1,2}|12h|24h|\d{1,2}(?::\d{2})?\s*(?:am|pm)(?:\s*[-–—]\s*\d{1,2}(?::\d{2})?\s*(?:am|pm))?(?:\s*\([A-Z]{2,5}\))?)$/i.test(trimmed)) {
    return true;
  }
  if (/^(?:\d+\s*[dhms]\s*)+$/i.test(trimmed)) return true;
  if (/^(?:gmt|utc)[+-]?\d{1,2}(?::\d{2})?$/i.test(trimmed)) return true;

  // Strip URLs, hashtags & handles — if no real translatable letters remain, skip
  const stripped = trimmed
    .replace(/https?:\/\/[^\s<>"')]+/gi, '')
    .replace(/(^|\s)[#@][\p{L}\p{N}_-]+/gu, '$1');
  if (!/\p{L}{2,}/u.test(stripped)) return true;

  if (isAlreadyTargetScriptOnly(trimmed, targetLang)) return true;

  return false;
}

function shouldSkipElement(el: Element | null): boolean {
  if (!el) return true;
  if (SKIP_TAGS.has(el.tagName)) return true;
  if ((el as HTMLElement).isContentEditable) return true;
  if (el.closest('[data-no-translate="true"], .notranslate, [translate="no"]')) {
    return true;
  }
  return false;
}

function protectInlineTokens(text: string): { protectedText: string; tokenMap: Map<string, string> } {
  const tokenMap = new Map<string, string>();
  let idx = 0;

  // Protect URLs first, then hashtags and @mentions so translation never corrupts them
  const protectedText = text.replace(
    /(https?:\/\/[^\s<>"'{}|\\^`]+|(?:^|(?<=\s))[#@][\p{L}\p{N}_]{2,})/gu,
    (match) => {
      let clean = match;
      let trailing = '';
      if (/^https?:\/\//i.test(clean)) {
        const punctMatch = clean.match(/[.,)>\];]+$/);
        if (punctMatch) {
          trailing = punctMatch[0];
          clean = clean.slice(0, clean.length - trailing.length);
        }
      }
      if (!clean) return match;
      const token = `__AVT${idx++}__`;
      tokenMap.set(token, clean);
      return `${token}${trailing}`;
    }
  );

  return { protectedText, tokenMap };
}

function restoreInlineTokens(text: string, tokenMap: Map<string, string>): string {
  if (tokenMap.size === 0) return text;
  let result = text;
  tokenMap.forEach((original, token) => {
    const id = token.replace(/\D/g, '');
    const re = new RegExp(`__\\s*AVT\\s*${id}\\s*__`, 'gi');
    result = result.replace(re, original);
  });
  return result;
}

async function translateBatchViaGTX(
  items: string[],
  targetLang: string,
  sourceLang = 'auto'
): Promise<string[] | null> {
  if (Date.now() < gtxCooldownUntil) return null;
  const sep = '\n§§§\n';
  const joined = items.join(sep);

  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(
      sourceLang
    )}&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(joined)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (res.status === 429 || res.status === 403) {
      gtxCooldownUntil = Date.now() + 60_000;
      return null;
    }
    if (!res.ok) return null;
    const data = await res.json();
    if (!Array.isArray(data) || !Array.isArray(data[0])) return null;

    let combined = '';
    for (const seg of data[0]) {
      if (typeof seg?.[0] === 'string') combined += seg[0];
    }

    if (items.length === 1) {
      const clean = combined.trim();
      return !isInvalidTranslation(clean) ? [clean] : null;
    }

    const parts = combined.split(/\s*§§§\s*/);
    if (parts.length === items.length) {
      return parts.map((p, idx) => {
        const clean = p.trim();
        return !isInvalidTranslation(clean) ? clean : items[idx];
      });
    }
  } catch {
    // Fall through to MyMemory fallback
  }
  return null;
}

async function translateBatchViaMyMemory(
  items: string[],
  targetLang: string,
  sourceLang: string
): Promise<string[] | null> {
  const tl = targetLang.split('-')[0].toLowerCase();
  const sl = sourceLang === 'auto' ? 'en' : sourceLang === 'zh-CN' ? 'zh' : sourceLang.split('-')[0].toLowerCase();
  if (sl === tl) return items;

  const sep = ' ||| ';
  const joined = items.join(sep);

  try {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
      joined
    )}&langpair=${encodeURIComponent(sl)}|${encodeURIComponent(tl)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const data = await res.json();
    const translated = data?.responseData?.translatedText;
    if (isInvalidTranslation(translated)) return null;

    if (items.length === 1) {
      return [translated.trim()];
    }

    const parts = translated.split(/\s*\|\|\|\s*/);
    if (parts.length === items.length) {
      return parts.map((p: string, idx: number) => {
        const clean = p.trim();
        return !isInvalidTranslation(clean) ? clean : items[idx];
      });
    }
  } catch {
    // Ignore failure
  }
  return null;
}

async function translateChunkList(items: string[], targetLang: string): Promise<string[]> {
  if (items.length === 0) return [];

  // Protect URLs/hashtags per item before batching
  const protectedItems = items.map((item) => protectInlineTokens(item));
  const rawProtected = protectedItems.map((p) => p.protectedText);

  // Determine uniform script if all items share one non-Latin script (greatly improves Thai->EN accuracy)
  const scripts = new Set(rawProtected.map((t) => detectNonLatinScript(t) || 'auto'));
  const uniformSource = scripts.size === 1 ? [...scripts][0] : 'auto';

  // 1. Try batched Google GTX first (supports large batches & auto-detect)
  const gtxResult = await translateBatchViaGTX(rawProtected, targetLang, uniformSource);
  if (gtxResult) {
    return gtxResult.map((res, idx) => restoreInlineTokens(res, protectedItems[idx].tokenMap));
  }

  // 2. Fallback to MyMemory in small <= 380 char batches
  const out = new Array<string>(items.length);
  const subBatches: Array<{ indices: number[]; texts: string[]; sourceLang: string }> = [];
  let curIndices: number[] = [];
  let curTexts: string[] = [];
  let curLen = 0;
  let curSource = '';

  for (let i = 0; i < rawProtected.length; i++) {
    const text = rawProtected[i];
    const detected = detectNonLatinScript(text) || 'en';
    const tlPrefix = targetLang.split('-')[0].toLowerCase();

    // Skip English->English calls in MyMemory fallback
    if (detected === tlPrefix) {
      out[i] = items[i];
      continue;
    }

    if (text.length > 360) {
      // Translate long single text by slicing sentences
      subBatches.push({ indices: [i], texts: [text.slice(0, 380)], sourceLang: detected });
      continue;
    }

    const nextLen = curLen + (curTexts.length > 0 ? 5 : 0) + text.length;
    if (curTexts.length > 0 && (nextLen > 380 || curTexts.length >= 8 || curSource !== detected)) {
      subBatches.push({ indices: curIndices, texts: curTexts, sourceLang: curSource });
      curIndices = [];
      curTexts = [];
      curLen = 0;
    }

    curSource = detected;
    curIndices.push(i);
    curTexts.push(text);
    curLen += (curTexts.length > 1 ? 5 : 0) + text.length;
  }

  if (curTexts.length > 0) {
    subBatches.push({ indices: curIndices, texts: curTexts, sourceLang: curSource });
  }

  for (const batch of subBatches) {
    const mmRes = await translateBatchViaMyMemory(batch.texts, targetLang, batch.sourceLang);
    if (mmRes) {
      batch.indices.forEach((origIdx, pos) => {
        out[origIdx] = restoreInlineTokens(mmRes[pos], protectedItems[origIdx].tokenMap);
      });
    } else if (batch.texts.length > 1) {
      // Retry individually if delimiter split mismatched
      for (let j = 0; j < batch.texts.length; j++) {
        const origIdx = batch.indices[j];
        const single = await translateBatchViaMyMemory([batch.texts[j]], targetLang, batch.sourceLang);
        out[origIdx] = single
          ? restoreInlineTokens(single[0], protectedItems[origIdx].tokenMap)
          : items[origIdx];
      }
    } else {
      const origIdx = batch.indices[0];
      out[origIdx] = items[origIdx];
    }
  }

  return out.map((val, idx) => val ?? items[idx]);
}

async function translateMultilineBlock(text: string, targetLang: string): Promise<string> {
  const lines = text.split('\n');
  const translatableIndices: number[] = [];
  const translatableLines: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!shouldSkipText(line, targetLang)) {
      translatableIndices.push(i);
      translatableLines.push(line.trim());
    }
  }

  if (translatableLines.length === 0) return text;

  const translatedLines = new Array<string>(translatableLines.length);
  // Chunk lines into batches of up to ~1100 chars
  let idx = 0;
  while (idx < translatableLines.length) {
    const batch: string[] = [];
    const batchPositions: number[] = [];
    let len = 0;
    while (idx < translatableLines.length && batch.length < 16) {
      const line = translatableLines[idx];
      if (batch.length > 0 && len + line.length + 6 > 1100) break;
      batch.push(line);
      batchPositions.push(idx);
      len += line.length + 6;
      idx++;
    }
    const res = await translateChunkList(batch, targetLang);
    batchPositions.forEach((pos, bIdx) => {
      translatedLines[pos] = res[bIdx];
    });
  }

  const rebuilt = [...lines];
  translatableIndices.forEach((lineIdx, pos) => {
    const orig = lines[lineIdx];
    const leadMatch = orig.match(/^(\s*)/);
    const trailMatch = orig.match(/(\s*)$/);
    const lead = leadMatch ? leadMatch[1] : '';
    const trail = trailMatch ? trailMatch[1] : '';
    rebuilt[lineIdx] = `${lead}${translatedLines[pos]}${trail}`;
  });

  return rebuilt.join('\n');
}

export class WholePageTranslatorEngine {
  private currentLang: SiteLanguageCode = 'original';
  private nodeRecords = new WeakMap<Text, NodeRecord>();
  private trackedNodes = new Set<Text>();
  private observer: MutationObserver | null = null;
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  private isApplyingMutations = false;
  private activeRunToken = 0;
  private pendingJobs = 0;
  private onBusyChange?: (busy: boolean) => void;

  constructor(onBusyChange?: (busy: boolean) => void) {
    this.onBusyChange = onBusyChange;
    loadPersistedCache();
  }

  private setBusyDelta(delta: number): void {
    const wasBusy = this.pendingJobs > 0;
    this.pendingJobs = Math.max(0, this.pendingJobs + delta);
    const isBusy = this.pendingJobs > 0;
    if (wasBusy !== isBusy && this.onBusyChange) {
      this.onBusyChange(isBusy);
    }
  }

  public start(): void {
    if (typeof document === 'undefined' || this.observer) return;
    this.observer = new MutationObserver((mutations) => {
      if (this.isApplyingMutations || this.currentLang === 'original') return;
      let hasRelevantChange = false;

      for (const m of mutations) {
        if (m.type === 'characterData' && m.target.nodeType === Node.TEXT_NODE) {
          const textNode = m.target as Text;
          if (!shouldSkipElement(textNode.parentElement)) {
            const rec = this.nodeRecords.get(textNode);
            const curVal = textNode.nodeValue || '';
            if (!rec || curVal !== rec.lastApplied) {
              // React updated this text node to fresh content — capture new original
              this.nodeRecords.set(textNode, { original: curVal });
              this.trackedNodes.add(textNode);
              hasRelevantChange = true;
            }
          }
        } else if (m.type === 'childList' && m.addedNodes.length > 0) {
          for (const added of Array.from(m.addedNodes)) {
            if (added.nodeType === Node.TEXT_NODE) {
              if (!shouldSkipElement((added as Text).parentElement)) {
                hasRelevantChange = true;
                break;
              }
            } else if (added.nodeType === Node.ELEMENT_NODE) {
              if (!shouldSkipElement(added as Element)) {
                hasRelevantChange = true;
                break;
              }
            }
          }
        }
        if (hasRelevantChange) break;
      }

      if (hasRelevantChange) {
        this.scheduleTranslatePass();
      }
    });

    this.observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });
  }

  public stop(): void {
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
    this.activeRunToken++;
  }

  public setLanguage(lang: SiteLanguageCode): void {
    this.currentLang = lang;
    this.activeRunToken++;
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }

    if (typeof document === 'undefined') return;

    if (lang === 'original') {
      this.restoreAllToOriginal();
      document.documentElement.lang = 'en';
      return;
    }

    document.documentElement.lang = lang;
    this.scheduleTranslatePass(30);
  }

  private restoreAllToOriginal(): void {
    this.isApplyingMutations = true;
    try {
      for (const node of Array.from(this.trackedNodes)) {
        if (!node.isConnected) {
          this.trackedNodes.delete(node);
          continue;
        }
        const rec = this.nodeRecords.get(node);
        if (rec && node.nodeValue !== rec.original) {
          node.nodeValue = rec.original;
          rec.lastApplied = undefined;
          rec.lastLang = undefined;
        }
      }
    } finally {
      this.isApplyingMutations = false;
    }
  }

  private scheduleTranslatePass(delayMs = 120): void {
    if (this.flushTimer) clearTimeout(this.flushTimer);
    this.flushTimer = setTimeout(() => {
      this.flushTimer = null;
      void this.translateDocumentNow();
    }, delayMs);
  }

  private collectTranslatableNodes(targetLang: string): Array<{
    node: Text;
    record: NodeRecord;
    leadWs: string;
    core: string;
    trailWs: string;
  }> {
    if (typeof document === 'undefined' || !document.body) return [];

    // Prune disconnected tracked nodes periodically
    if (this.trackedNodes.size > 2500) {
      for (const n of Array.from(this.trackedNodes)) {
        if (!n.isConnected) this.trackedNodes.delete(n);
      }
    }

    const candidates: Array<{
      node: Text;
      record: NodeRecord;
      leadWs: string;
      core: string;
      trailWs: string;
    }> = [];

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => {
        const parent = n.parentElement;
        if (shouldSkipElement(parent)) return NodeFilter.FILTER_REJECT;
        const val = n.nodeValue;
        if (!val || !val.trim()) return NodeFilter.FILTER_SKIP;
        return NodeFilter.FILTER_ACCEPT;
      },
    });

    let current = walker.nextNode() as Text | null;
    while (current) {
      const curVal = current.nodeValue || '';
      let rec = this.nodeRecords.get(current);
      if (!rec) {
        rec = { original: curVal };
        this.nodeRecords.set(current, rec);
        this.trackedNodes.add(current);
      } else if (rec.lastApplied !== undefined && curVal !== rec.lastApplied && curVal !== rec.original) {
        // React updated this node's text directly
        rec.original = curVal;
        rec.lastApplied = undefined;
        rec.lastLang = undefined;
      }

      if (rec.lastLang !== targetLang) {
        if (!shouldSkipText(rec.original, targetLang)) {
          const leadMatch = rec.original.match(/^(\s*)/);
          const trailMatch = rec.original.match(/(\s*)$/);
          const leadWs = leadMatch ? leadMatch[1] : '';
          const trailWs = trailMatch ? trailMatch[1] : '';
          const core = rec.original.trim();
          candidates.push({ node: current, record: rec, leadWs, core, trailWs });
        } else if (rec.lastApplied !== undefined && curVal !== rec.original) {
          // Restore node if switching to a language where this string should remain original
          this.isApplyingMutations = true;
          current.nodeValue = rec.original;
          rec.lastApplied = undefined;
          rec.lastLang = targetLang;
          this.isApplyingMutations = false;
        }
      }

      current = walker.nextNode() as Text | null;
    }

    return candidates;
  }

  private applyTranslationToGroup(
    group: Array<{ node: Text; record: NodeRecord; leadWs: string; core: string; trailWs: string }>,
    translatedCore: string,
    targetLang: string
  ): void {
    this.isApplyingMutations = true;
    try {
      for (const item of group) {
        if (!item.node.isConnected) continue;
        // Verify React hasn't changed the node since we collected it
        const curVal = item.node.nodeValue || '';
        if (
          curVal !== item.record.original &&
          curVal !== item.record.lastApplied
        ) {
          continue;
        }
        const finalVal = `${item.leadWs}${translatedCore}${item.trailWs}`;
        item.node.nodeValue = finalVal;
        item.record.lastApplied = finalVal;
        item.record.lastLang = targetLang;
      }
    } finally {
      this.isApplyingMutations = false;
    }
  }

  private async translateDocumentNow(): Promise<void> {
    const targetLang = this.currentLang;
    if (targetLang === 'original') return;
    const runToken = this.activeRunToken;

    const candidates = this.collectTranslatableNodes(targetLang);
    if (candidates.length === 0) return;

    // Group duplicate strings so repeated labels (e.g. "Upcoming", "Translate", month names) are only translated once
    const byCore = new Map<
      string,
      Array<{ node: Text; record: NodeRecord; leadWs: string; core: string; trailWs: string }>
    >();

    for (const item of candidates) {
      const list = byCore.get(item.core);
      if (list) list.push(item);
      else byCore.set(item.core, [item]);
    }

    const uncachedShort: string[] = [];
    const uncachedLong: string[] = [];

    for (const [core, group] of byCore.entries()) {
      const cached = memoryCache.get(cacheKey(targetLang, core));
      if (cached !== undefined) {
        this.applyTranslationToGroup(group, cached, targetLang);
      } else if (core.includes('\n') || core.length > 220) {
        uncachedLong.push(core);
      } else {
        uncachedShort.push(core);
      }
    }

    if (uncachedShort.length === 0 && uncachedLong.length === 0) return;

    this.setBusyDelta(1);
    try {
      // Build compact batches for short strings (<= 1,100 chars, <= 18 strings per batch)
      const shortBatches: string[][] = [];
      let curBatch: string[] = [];
      let curLen = 0;
      for (const s of uncachedShort) {
        if (curBatch.length > 0 && (curLen + s.length + 6 > 1100 || curBatch.length >= 18)) {
          shortBatches.push(curBatch);
          curBatch = [];
          curLen = 0;
        }
        curBatch.push(s);
        curLen += s.length + 6;
      }
      if (curBatch.length > 0) shortBatches.push(curBatch);

      // Process short UI batches with concurrency = 2 for snappy progressive rendering
      let batchCursor = 0;
      const shortWorkers = Array.from({ length: Math.min(2, shortBatches.length) }, async () => {
        while (batchCursor < shortBatches.length) {
          if (this.activeRunToken !== runToken || this.currentLang !== targetLang) return;
          const batch = shortBatches[batchCursor++];
          const translated = await translateChunkList(batch, targetLang);
          if (this.activeRunToken !== runToken || this.currentLang !== targetLang) return;

          batch.forEach((origCore, idx) => {
            const res = translated[idx] || origCore;
            memoryCache.set(cacheKey(targetLang, origCore), res);
            const group = byCore.get(origCore);
            if (group) this.applyTranslationToGroup(group, res, targetLang);
          });
          scheduleSaveCache();
        }
      });

      await Promise.all(shortWorkers);

      // Process longer multi-line descriptions & announcements (concurrency = 2)
      let longCursor = 0;
      const longWorkers = Array.from({ length: Math.min(2, uncachedLong.length) }, async () => {
        while (longCursor < uncachedLong.length) {
          if (this.activeRunToken !== runToken || this.currentLang !== targetLang) return;
          const origCore = uncachedLong[longCursor++];
          const translated = await translateMultilineBlock(origCore, targetLang);
          if (this.activeRunToken !== runToken || this.currentLang !== targetLang) return;

          memoryCache.set(cacheKey(targetLang, origCore), translated);
          const group = byCore.get(origCore);
          if (group) this.applyTranslationToGroup(group, translated, targetLang);
          scheduleSaveCache();
        }
      });

      await Promise.all(longWorkers);
    } finally {
      this.setBusyDelta(-1);
    }
  }
}
