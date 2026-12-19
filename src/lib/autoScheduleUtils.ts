import type { ScheduleEvent, RecurrenceType } from '../App';

export function formatOrdinal(n: number): string {
  const abs = Math.abs(Math.trunc(n));
  const mod100 = abs % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${abs}th`;
  switch (abs % 10) {
    case 1:
      return `${abs}st`;
    case 2:
      return `${abs}nd`;
    case 3:
      return `${abs}rd`;
    default:
      return `${abs}th`;
  }
}

/**
 * Returns today's calendar year/month/day in Bangkok time (UTC+7) so artist ages
 * and Thai broadcast/birthday milestones flip accurately on the exact date in Thailand.
 */
function getReferenceYMD(referenceDate?: Date): { year: number; month: number; day: number } {
  const now = referenceDate || new Date();
  try {
    const formatted = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Bangkok',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
    const parts = formatted.split('-').map(Number);
    if (parts.length === 3 && !parts.some(Number.isNaN)) {
      return { year: parts[0], month: parts[1], day: parts[2] };
    }
  } catch {
    // Fallback to local clock
  }
  return {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
  };
}

const MONTH_NAME_TO_NUM: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

interface ParsedDateInfo {
  year: number;
  month: number;
  day?: number;
}

function parseProfileDateString(text: string): ParsedDateInfo | null {
  const clean = text.trim();
  if (!clean) return null;

  // 1. "August 21, 1994" or "Aug 21 1994"
  const mdyMatch = clean.match(
    /\b(january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sept|sep|october|oct|november|nov|december|dec)\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b/i
  );
  if (mdyMatch) {
    const month = MONTH_NAME_TO_NUM[mdyMatch[1].toLowerCase()];
    const day = Number(mdyMatch[2]);
    const year = Number(mdyMatch[3]);
    if (month && day >= 1 && day <= 31 && year >= 1900 && year <= 2100) {
      return { year, month, day };
    }
  }

  // 2. "21 August 1994" or "21 Aug, 1994"
  const dmyMatch = clean.match(
    /\b(\d{1,2})(?:st|nd|rd|th)?\s+(january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sept|sep|october|oct|november|nov|december|dec)\.?,?\s+(\d{4})\b/i
  );
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = MONTH_NAME_TO_NUM[dmyMatch[2].toLowerCase()];
    const year = Number(dmyMatch[3]);
    if (month && day >= 1 && day <= 31 && year >= 1900 && year <= 2100) {
      return { year, month, day };
    }
  }

  // 3. ISO YYYY-MM-DD
  const isoMatch = clean.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31 && year >= 1900 && year <= 2100) {
      return { year, month, day };
    }
  }

  // 4. Month + Year (e.g. "Official Pairing Debut: July 2022")
  const myMatch = clean.match(
    /\b(january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sept|sep|october|oct|november|nov|december|dec)\.?,?\s+(\d{4})\b/i
  );
  if (myMatch) {
    const month = MONTH_NAME_TO_NUM[myMatch[1].toLowerCase()];
    const year = Number(myMatch[2]);
    if (month && year >= 1900 && year <= 2100) {
      return { year, month };
    }
  }

  return null;
}

/**
 * Automatically computes and keeps an Artist / Community Profile's age or years-since-debut
 * up-to-date every year (replaces any hardcoded "(Age 32)" / "(4 Years)" saved in Firestore).
 */
export function formatAutoAgeBirthDate(
  rawBirthDate?: string,
  profileKey?: 'jimmy' | 'avocean' | 'sea',
  referenceDate?: Date
): string {
  if (!rawBirthDate) return '';
  const trimmed = rawBirthDate.trim();
  if (!trimmed) return '';

  // Strip any previously hardcoded parenthetical age / years count so we always display the live value
  const hadExplicitAgeParen = /\(\s*(?:age\s*\d+|\d+\s*(?:years?\s*old|yrs?\s*old|y\/o))\s*\)/i.test(trimmed);
  const stripped = trimmed
    .replace(
      /\s*\(\s*(?:age\s*\d+|\d+\s*(?:years?\s*old|yrs?\s*old|years?|yrs?|y\/o)|\d+(?:st|nd|rd|th)\s*(?:anniversary|year))\s*\)\s*/gi,
      ' '
    )
    .replace(/\s{2,}/g, ' ')
    .trim();

  const parsed = parseProfileDateString(stripped);
  if (!parsed) return trimmed;

  const ref = getReferenceYMD(referenceDate);
  let years = ref.year - parsed.year;
  if (typeof parsed.day === 'number') {
    if (ref.month < parsed.month || (ref.month === parsed.month && ref.day < parsed.day)) {
      years -= 1;
    }
  } else {
    if (ref.month < parsed.month) {
      years -= 1;
    }
  }

  if (years < 0) {
    return stripped;
  }

  const isDebutOrAnniversaryLabel =
    /\b(debut|anniversary|founded|formed|est\.?|established|pairing)\b/i.test(stripped) &&
    !hadExplicitAgeParen;

  if (isDebutOrAnniversaryLabel || (profileKey === 'avocean' && typeof parsed.day !== 'number')) {
    if (years === 0) {
      const months = Math.max(0, (ref.year - parsed.year) * 12 + (ref.month - parsed.month));
      return months > 0 ? `${stripped} (${months} ${months === 1 ? 'Month' : 'Months'})` : stripped;
    }
    return `${stripped} (${years} ${years === 1 ? 'Year' : 'Years'})`;
  }

  // Personal birthday (Jimmy, Sea, or Avocean mascot birthday)
  if (years === 0 && typeof parsed.day === 'number') {
    let months = (ref.year - parsed.year) * 12 + (ref.month - parsed.month);
    if (ref.day < parsed.day) months -= 1;
    if (months > 0) {
      return `${stripped} (${months} ${months === 1 ? 'Month' : 'Months'} Old)`;
    }
  }

  return `${stripped} (Age ${years})`;
}

export function getLiveAgeBadgePreview(
  rawBirthDate?: string,
  profileKey?: 'jimmy' | 'avocean' | 'sea',
  referenceDate?: Date
): string | null {
  const formatted = formatAutoAgeBirthDate(rawBirthDate, profileKey, referenceDate);
  if (!formatted) return null;
  const match = formatted.match(/\((Age \d+|\d+ Years?|\d+ Months?(?: Old)?)\)\s*$/i);
  return match ? match[1] : null;
}

// ============================================================================
// YEARLY AUTO-UPDATING BIRTHDAYS & ANNIVERSARIES (CALENDAR & LIST VIEW)
// ============================================================================

const ONE_OFF_EVENT_PATTERN =
  /\b(fan\s*meet|fan\s*meeting|fancon|concert|party|cafe|café|cup\s*sleeve|cupsleeve|pop[-\s]?up|merch|boxset|photobook|live|stream|screening|project|support|charity|giveaway|top\s*spender|video\s*call|fansign|hi[-\s]?touch)\b/i;

export function isEffectiveRecurringYearly(ev: ScheduleEvent): boolean {
  if (ev.isRecurringYearly) return true;
  const cat = (ev.category || '').trim().toLowerCase();
  const title = (ev.title || '').trim();
  if ((cat === 'birthday' || cat === 'anniversary') && !ONE_OFF_EVENT_PATTERN.test(title)) {
    return true;
  }
  if (
    /\b((?:happy\s+)?birthday|anniversary)\b/i.test(title) &&
    !ONE_OFF_EVENT_PATTERN.test(title) &&
    !ev.hasPurchasingPeriod &&
    !ev.hasRegistration &&
    !ev.location
  ) {
    return true;
  }
  return false;
}

export function getEffectiveRecurrenceType(ev: ScheduleEvent): RecurrenceType {
  if (ev.recurrenceType) return ev.recurrenceType;
  const cat = (ev.category || '').trim().toLowerCase();
  const title = (ev.title || '').toLowerCase();
  if (cat === 'birthday' || /\b(birthday|bday|hbd)\b/i.test(title)) return 'birthday';
  if (cat === 'anniversary' || /\banniversary\b/i.test(title)) return 'anniversary';
  return 'yearly';
}

export function inferRecurringOriginYear(ev: ScheduleEvent): number | null {
  if (typeof ev.originYear === 'number' && Number.isFinite(ev.originYear) && ev.originYear >= 1900 && ev.originYear <= 2100) {
    return Math.trunc(ev.originYear);
  }

  const dateMatch = (ev.date || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  const baseYear = dateMatch ? Number(dateMatch[1]) : null;
  const monthDay = dateMatch ? `${dateMatch[2]}-${dateMatch[3]}` : '';
  const title = ev.title || '';
  const recType = getEffectiveRecurrenceType(ev);

  // 1. If the title already includes an ordinal or age/year count (e.g. "32nd Birthday", "4th Anniversary", "Age 32"),
  // compute originYear from the event's base date year so it automatically increments in future years!
  if (baseYear) {
    const ordinalMatch = title.match(/\b(\d{1,3})(?:st|nd|rd|th)\b/i);
    if (ordinalMatch) {
      const n = Number(ordinalMatch[1]);
      if (n > 0 && n <= 120) {
        const computed = baseYear - n;
        if (computed >= 1900 && computed <= baseYear) return computed;
      }
    }
    const ageOrYearsMatch = title.match(/\b(?:age|turns?)\s+(\d{1,3})\b|\b(\d{1,3})\s+years?\b/i);
    if (ageOrYearsMatch) {
      const n = Number(ageOrYearsMatch[1] || ageOrYearsMatch[2]);
      if (n > 0 && n <= 120) {
        const computed = baseYear - n;
        if (computed >= 1900 && computed <= baseYear) return computed;
      }
    }
  }

  // 2. Well-known Jimmy, Sea, & JimmySea/Avocean dates so existing calendar birthdays/anniversaries
  // automatically show live ages & years without requiring manual edits.
  const memberIds = ev.members || [];
  const lowerTitle = title.toLowerCase();
  if (recType === 'birthday') {
    const isJimmy =
      monthDay === '08-21' ||
      (/\bjimmy\b/i.test(lowerTitle) && !/\bsea\b/i.test(lowerTitle)) ||
      (memberIds.length === 1 && memberIds[0] === 'jimmy');
    if (isJimmy) return 1994;

    const isSea =
      monthDay === '04-13' ||
      (/\bsea\b/i.test(lowerTitle) && !/\bjimmy\b/i.test(lowerTitle)) ||
      (memberIds.length === 1 && memberIds[0] === 'sea');
    if (isSea) return 1999;

    if (baseYear && baseYear <= 2024) return baseYear;
  }

  if (recType === 'anniversary') {
    if (
      dateMatch &&
      dateMatch[2] === '07' &&
      /(jimmy\s*sea|avocean|vice\s*versa|debut|pairing)/i.test(lowerTitle)
    ) {
      return 2022;
    }
    if (baseYear && baseYear <= 2025) return baseYear;
  }

  return null;
}

export interface DynamicRecurringDisplay {
  isRecurring: boolean;
  recurrenceType: RecurrenceType;
  displayTitle: string;
  milestoneBadge: string | null;
  milestoneNumber: number | null;
  originYear: number | null;
}

export function resolveDynamicRecurringDisplay(
  ev: ScheduleEvent,
  contextYear: number
): DynamicRecurringDisplay {
  const isRecurring = isEffectiveRecurringYearly(ev);
  const recurrenceType = getEffectiveRecurrenceType(ev);
  if (!isRecurring) {
    return {
      isRecurring: false,
      recurrenceType,
      displayTitle: ev.title,
      milestoneBadge: null,
      milestoneNumber: null,
      originYear: null,
    };
  }

  const originYear = inferRecurringOriginYear(ev);
  const baseYear = Number((ev.date || '').slice(0, 4)) || contextYear;
  const milestoneNumber = originYear !== null ? contextYear - originYear : null;

  let displayTitle = ev.title || '';

  if (milestoneNumber !== null && milestoneNumber > 0) {
    // Auto-increment ordinal in title (e.g., "Jimmy's 32nd Birthday" -> "Jimmy's 33rd Birthday")
    if (/\b\d{1,3}(?:st|nd|rd|th)\b/i.test(displayTitle)) {
      displayTitle = displayTitle.replace(/\b\d{1,3}(?:st|nd|rd|th)\b/i, formatOrdinal(milestoneNumber));
    }
    // Auto-increment "Age 32" / "Turns 32" / "4 Years" in title
    if (/\b(age|turns?)\s+\d{1,3}\b/i.test(displayTitle)) {
      displayTitle = displayTitle.replace(/\b(age|turns?)\s+\d{1,3}\b/i, `$1 ${milestoneNumber}`);
    } else if (/\b\d{1,3}\s+(years?)\b/i.test(displayTitle)) {
      displayTitle = displayTitle.replace(
        /\b\d{1,3}\s+years?\b/i,
        `${milestoneNumber} ${milestoneNumber === 1 ? 'Year' : 'Years'}`
      );
    }
  }

  // Auto-update a literal 4-digit year in title matching the event's original saved year (e.g. "2026" -> "2027")
  if (baseYear && baseYear !== contextYear && baseYear >= 2000 && baseYear <= 2100) {
    const yearRegex = new RegExp(`\\b${baseYear}\\b`, 'g');
    if (yearRegex.test(displayTitle)) {
      displayTitle = displayTitle.replace(yearRegex, String(contextYear));
    }
  }

  let milestoneBadge: string | null = null;
  if (milestoneNumber !== null && milestoneNumber > 0) {
    if (recurrenceType === 'birthday') {
      milestoneBadge = `Turns ${milestoneNumber}`;
    } else if (recurrenceType === 'anniversary') {
      milestoneBadge = `${formatOrdinal(milestoneNumber)} Anniversary`;
    } else {
      milestoneBadge = `Year ${milestoneNumber}`;
    }
  }

  return {
    isRecurring: true,
    recurrenceType,
    displayTitle,
    milestoneBadge,
    milestoneNumber,
    originYear,
  };
}

// ============================================================================
// WEEKLY EPISODE SERIES & "I WILL ALWAYS SAVE YOU" (EP 1 – EP 10) SCHEDULE
// ============================================================================

export function addDaysToDateKey(dateKey: string, daysToAdd: number): string {
  const parts = dateKey.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateKey;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  dt.setDate(dt.getDate() + daysToAdd);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Replaces episode numbers cleanly inside titles, hashtags, or descriptions
 * (e.g. "EP.1" -> "EP.2", "Episode 1" -> "Episode 2", "#IWillAlwaysSaveYouEP1" -> "#IWillAlwaysSaveYouEP2").
 */
export function replaceEpisodeNumberInText(
  text: string,
  fromEp: number,
  toEp: number,
  options?: { isFinal?: boolean; appendIfMissing?: boolean }
): string {
  if (!text) return text;
  const fromStr = String(fromEp);
  const toStr = String(toEp);
  let replaced = false;

  // Match "Episode 1", "EP. 1", "EP.1", "EP 1", "EP1" (also inside hashtags like #IWillAlwaysSaveYouEP1)
  const epPattern = new RegExp(`(episode|ep)(\\s*\\.?\\s*)0?${fromStr}\\b`, 'gi');
  let out = text.replace(epPattern, (_match, prefix: string, sep: string) => {
    replaced = true;
    return `${prefix}${sep}${toStr}`;
  });

  if (!replaced && options?.appendIfMissing) {
    out = `${out.trim()} · EP.${toStr}`;
  }

  if (options?.isFinal && !/\b(final|finale)\b/i.test(out)) {
    out = `${out} (Final EP)`;
  }

  return out;
}

const IWASY_MATCH_REGEX =
  /(i\s*will\s*(?:always\s*)?save\s*you|โปรดอยู่ในความคุ้มครองของป้องปืน|\biwasy\b)/i;

export const I_WILL_ALWAYS_SAVE_YOU_EPISODES: Array<{ ep: number; date: string; isFinal?: boolean }> = [
  { ep: 1, date: '2026-12-19' },
  { ep: 2, date: '2026-12-26' },
  { ep: 3, date: '2027-01-02' },
  { ep: 4, date: '2027-01-09' },
  { ep: 5, date: '2027-01-16' },
  { ep: 6, date: '2027-01-23' },
  { ep: 7, date: '2027-01-30' },
  { ep: 8, date: '2027-02-06' },
  { ep: 9, date: '2027-02-13' },
  { ep: 10, date: '2027-02-20', isFinal: true },
];

export const IWASY_AUTO_ID_PREFIX = 'auto-iwasy-2026-ep-';

/**
 * Merges real Firestore events with auto-scheduled "I Will Always Save You" episodes (EP 1–10,
 * every Saturday from Dec 19, 2026 to Feb 20, 2027).
 * - Never duplicates EP 1 or any episode the Owner/Admin already added on that date.
 * - Inherits poster, watch links, time, timezone, members, and hashtag style directly from EP 1 if present in Firestore.
 * - Respects Owner deletions via `dismissedAutoEventIds`.
 */
export function mergeAutoSeriesEpisodes(
  events: ScheduleEvent[],
  dismissedAutoEventIds: string[] = []
): ScheduleEvent[] {
  const dismissedSet = new Set(dismissedAutoEventIds || []);
  const existingIds = new Set(events.map((e) => e.id));

  // Locate the owner's Episode 1 (Dec 19, 2026) or any IWASY episode in Firestore to inherit styling/posters/links
  const ep1Template =
    events.find(
      (ev) =>
        ev.date === '2026-12-19' &&
        (IWASY_MATCH_REGEX.test(ev.title || '') ||
          IWASY_MATCH_REGEX.test(ev.hashtags || '') ||
          IWASY_MATCH_REGEX.test(ev.description || ''))
    ) ||
    events.find(
      (ev) =>
        IWASY_MATCH_REGEX.test(ev.title || '') ||
        IWASY_MATCH_REGEX.test(ev.hashtags || '')
    );

  const templateEpNum = (() => {
    if (!ep1Template) return 1;
    const m = `${ep1Template.title || ''} ${ep1Template.hashtags || ''}`.match(/(?:episode|ep)\s*\.?\s*(\d{1,2})\b/i);
    return m ? Number(m[1]) : 1;
  })();

  const generated: ScheduleEvent[] = [];

  for (const slot of I_WILL_ALWAYS_SAVE_YOU_EPISODES) {
    const autoId = `${IWASY_AUTO_ID_PREFIX}${slot.ep}`;
    if (dismissedSet.has(autoId) || existingIds.has(autoId)) continue;

    // Skip if Firestore already has an "I Will Always Save You" event on this episode date
    const alreadyExistsOnDate = events.some(
      (ev) =>
        ev.date === slot.date &&
        (IWASY_MATCH_REGEX.test(ev.title || '') ||
          IWASY_MATCH_REGEX.test(ev.hashtags || '') ||
          IWASY_MATCH_REGEX.test(ev.description || ''))
    );
    if (alreadyExistsOnDate) continue;

    const episodeTitle = `I Will Always Save You Episode ${slot.ep}`;
    const episodeDescription = episodeTitle;
    const episodePosterUrl =
      'https://m.media-amazon.com/images/M/MV5BY2U2OGM2MDItYjcxNi00NTZkLTg0ZTgtN2Q2NzgxMDU2ZTA5XkEyXkFqcGc@._V1_FMjpg_UX1000_.jpg';
    const moreInfoUrl = 'https://x.com/AlwaysSaveYouTH?lang=en';
    const oneDWatchPlatform = {
      id: `${autoId}-wp-oned`,
      name: 'oneD App',
      platform: 'oneD',
      url: 'https://www.oned.net/video/6406830643112',
    };
    const iqiyiWatchPlatform = {
      id: `${autoId}-wp-iqiyi`,
      name: 'iQIYI',
      platform: 'iQIYI',
      url: 'https://www.iq.com/album/i-will-always-save-you-2026-sbqfz121up?lang=en_us',
    };

    const isOneDPlatform = (wp: { platform?: string; name?: string; url?: string }) =>
      /oned/i.test(wp.platform || '') ||
      /oned/i.test(wp.name || '') ||
      /oned\.net/i.test(wp.url || '');

    const isIqiyiPlatform = (wp: { platform?: string; name?: string; url?: string }) =>
      /iqiyi|iq\.com/i.test(wp.platform || '') ||
      /iqiyi|iq\.com/i.test(wp.name || '') ||
      /iq\.com|iqiyi\.com/i.test(wp.url || '');

    const baseWatchPlatforms =
      ep1Template?.watchPlatforms && ep1Template.watchPlatforms.length > 0
        ? ep1Template.watchPlatforms.map((wp, idx) => ({
            ...wp,
            id: `${autoId}-wp-${idx + 1}`,
          }))
        : [
            {
              id: `${autoId}-wp-1`,
              name: 'GMMTV Official',
              platform: 'YouTube',
              url: 'https://www.youtube.com/@gmmtv',
            },
            oneDWatchPlatform,
          ];

    let mergedWatchPlatforms = baseWatchPlatforms.map((wp) => {
      if (isOneDPlatform(wp)) {
        return { ...wp, url: oneDWatchPlatform.url };
      }
      if (isIqiyiPlatform(wp)) {
        return { ...wp, url: iqiyiWatchPlatform.url };
      }
      return wp;
    });

    if (!mergedWatchPlatforms.some(isOneDPlatform)) {
      mergedWatchPlatforms = [...mergedWatchPlatforms, oneDWatchPlatform];
    }
    if (!mergedWatchPlatforms.some(isIqiyiPlatform)) {
      mergedWatchPlatforms = [...mergedWatchPlatforms, iqiyiWatchPlatform];
    }

    const nextHashtags = ep1Template?.hashtags
      ? replaceEpisodeNumberInText(ep1Template.hashtags, templateEpNum, slot.ep)
      : `#IWillAlwaysSaveYouEP${slot.ep} #IWillAlwaysSaveYou #JimmySea #GMMTV`;

    generated.push({
      id: autoId,
      title: episodeTitle,
      date: slot.date,
      isAllDay: false,
      isRecurringYearly: false,
      time: '21:30',
      timezone: 'BKK',
      location: '',
      posterUrl: episodePosterUrl,
      posterUrls: [episodePosterUrl],
      posterFit: 'contain',
      members:
        ep1Template?.members && ep1Template.members.length > 0
          ? ep1Template.members
          : ['jimmy', 'sea'],
      category: 'Series Broadcast',
      link: moreInfoUrl,
      description: episodeDescription,
      hashtags: nextHashtags,
      watchPlatforms: mergedWatchPlatforms,
    });
  }

  if (generated.length === 0) return events;
  return [...events, ...generated].sort((a, b) => a.date.localeCompare(b.date));
}
