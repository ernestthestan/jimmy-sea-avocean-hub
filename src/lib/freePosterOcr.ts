import type { ScannedSubPeriod, ScannedWinnerPeriod } from '../components/OwnerScheduleScannerModal';

export interface FreePosterOcrResult {
  purchasing?: ScannedSubPeriod;
  registration?: ScannedSubPeriod;
  winnerAnnouncement?: ScannedWinnerPeriod;
  eventTime?: string;
  eventEndTime?: string;
  postersScanned: number;
  matchedPosterIndex?: number;
}

const THAI_MONTH_ENTRIES: Array<[string, number]> = [
  ['มกราคม', 1],
  ['กุมภาพันธ์', 2],
  ['กุมภาพันธ', 2],
  ['มีนาคม', 3],
  ['เมษายน', 4],
  ['พฤษภาคม', 5],
  ['มิถุนายน', 6],
  ['กรกฎาคม', 7],
  ['สิงหาคม', 8],
  ['กันยายน', 9],
  ['ตุลาคม', 10],
  ['พฤศจิกายน', 11],
  ['ธันวาคม', 12],
  ['ม.ค.', 1],
  ['ก.พ.', 2],
  ['มี.ค.', 3],
  ['เม.ย.', 4],
  ['พ.ค.', 5],
  ['มิ.ย.', 6],
  ['ก.ค.', 7],
  ['ส.ค.', 8],
  ['ก.ย.', 9],
  ['ต.ค.', 10],
  ['พ.ย.', 11],
  ['ธ.ค.', 12],
  ['ม.ค', 1],
  ['ก.พ', 2],
  ['มี.ค', 3],
  ['เม.ย', 4],
  ['พ.ค', 5],
  ['มิ.ย', 6],
  ['ก.ค', 7],
  ['ส.ค', 8],
  ['ก.ย', 9],
  ['ต.ค', 10],
  ['พ.ย', 11],
  ['ธ.ค', 12],
];

const ENG_MONTH_MAP: Record<string, number> = {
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

function toArabicDigits(input: string): string {
  const thaiDigits = '๐๑๒๓๔๕๖๗๘๙';
  return input.replace(/[๐-๙]/g, (ch) => String(thaiDigits.indexOf(ch)));
}

function normalizeOcrLine(raw: string): string {
  return toArabicDigits(raw)
    .replace(/\u00a0/g, ' ')
    .replace(/[–—−~]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeYear(rawYear: number | undefined, anchorYear: number, month: number, anchorMonth: number): number {
  if (rawYear !== undefined && Number.isFinite(rawYear)) {
    if (rawYear >= 2400 && rawYear <= 2700) return rawYear - 543;
    if (rawYear >= 2000 && rawYear <= 2100) return rawYear;
    if (rawYear >= 60 && rawYear <= 99) return 2500 + rawYear - 543; // Thai 2-digit BE (e.g. 69 -> 2026, 70 -> 2027)
    if (rawYear >= 20 && rawYear <= 59) return 2000 + rawYear; // Western 2-digit CE
  }
  // No year given: handle Dec -> Jan rollover gracefully
  if (anchorMonth >= 11 && month <= 2) return anchorYear + 1;
  if (anchorMonth <= 2 && month >= 11) return anchorYear - 1;
  return anchorYear;
}

function buildDateKey(year: number, month: number, day: number): string | undefined {
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return undefined;
  if (year < 2020 || year > 2036 || month < 1 || month > 12 || day < 1 || day > 31) return undefined;
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) return undefined;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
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

interface ExtractedSpan {
  startDate: string;
  endDate?: string;
}

function lookupThaiMonth(token: string): number | undefined {
  const cleaned = token.replace(/\s+/g, '');
  for (const [k, m] of THAI_MONTH_ENTRIES) {
    if (cleaned === k) return m;
  }
  return undefined;
}

const THAI_MONTH_PATTERN = THAI_MONTH_ENTRIES.map(([k]) => k.replace(/\./g, '\\.')).join('|');

function extractDatesFromOcrLine(line: string, anchorDateKey: string): ExtractedSpan[] {
  const anchorParts = anchorDateKey.split('-').map((n) => parseInt(n, 10));
  const anchorYear = Number.isFinite(anchorParts[0]) ? anchorParts[0] : new Date().getFullYear();
  const anchorMonth = Number.isFinite(anchorParts[1]) ? anchorParts[1] : new Date().getMonth() + 1;

  const results: ExtractedSpan[] = [];
  const coveredRanges: Array<[number, number]> = [];
  const isCovered = (start: number, end: number) =>
    coveredRanges.some(([s, e]) => start < e && end > s);
  const markCovered = (start: number, end: number) => coveredRanges.push([start, end]);

  // 1. Cross-month / cross-year Thai range:
  //    "28 ธ.ค. 69 - 14 ม.ค. 70", "28 ธ.ค.69 - 14 ม.ค.70", "28 ธ.ค. - 14 ม.ค. 70"
  const thaiCrossRangeRe = new RegExp(
    `(?<!\\d)(\\d{1,2})\\s*(${THAI_MONTH_PATTERN})\\s*(\\d{2,4})?\\s*(?:-|ถึง)\\s*(\\d{1,2})\\s*(${THAI_MONTH_PATTERN})\\s*(\\d{2,4})?`,
    'g'
  );
  for (const m of line.matchAll(thaiCrossRangeRe)) {
    const idx = m.index ?? 0;
    const endIdx = idx + m[0].length;
    if (isCovered(idx, endIdx)) continue;
    const d1 = parseInt(m[1], 10);
    const mon1 = lookupThaiMonth(m[2]);
    const rawY1 = m[3] ? parseInt(m[3], 10) : undefined;
    const d2 = parseInt(m[4], 10);
    const mon2 = lookupThaiMonth(m[5]);
    const rawY2 = m[6] ? parseInt(m[6], 10) : undefined;
    if (!mon1 || !mon2) continue;

    const y2 = normalizeYear(rawY2 ?? rawY1, anchorYear, mon2, anchorMonth);
    let y1 = rawY1 !== undefined ? normalizeYear(rawY1, anchorYear, mon1, anchorMonth) : y2;
    if (rawY1 === undefined && mon1 > mon2) {
      y1 = y2 - 1;
    }
    const startKey = buildDateKey(y1, mon1, d1);
    const endKey = buildDateKey(y2, mon2, d2);
    if (startKey && endKey) {
      results.push({ startDate: startKey, endDate: endKey >= startKey ? endKey : undefined });
      markCovered(idx, endIdx);
    }
  }

  // 2. Same-month Thai range or single date:
  //    "25-28 มีนาคม 2570", "18 ม.ค. 70", "15 ม.ค.70"
  const thaiSingleOrSameMonthRe = new RegExp(
    `(?<!\\d)(\\d{1,2})(?:\\s*(?:-|ถึง)\\s*(\\d{1,2}))?\\s*(${THAI_MONTH_PATTERN})\\s*(\\d{2,4})?`,
    'g'
  );
  for (const m of line.matchAll(thaiSingleOrSameMonthRe)) {
    const idx = m.index ?? 0;
    const endIdx = idx + m[0].length;
    if (isCovered(idx, endIdx)) continue;
    const d1 = parseInt(m[1], 10);
    const d2 = m[2] ? parseInt(m[2], 10) : undefined;
    const mon = lookupThaiMonth(m[3]);
    const rawY = m[4] ? parseInt(m[4], 10) : undefined;
    if (!mon) continue;

    const y = normalizeYear(rawY, anchorYear, mon, anchorMonth);
    const startKey = buildDateKey(y, mon, d1);
    const endKey = d2 ? buildDateKey(y, mon, d2) : undefined;
    if (startKey) {
      results.push({ startDate: startKey, ...(endKey && endKey >= startKey ? { endDate: endKey } : {}) });
      markCovered(idx, endIdx);
    }
  }

  // 3. Cross-month English range: "28 Dec 2026 - 14 Jan 2027"
  const engMonthNames = Object.keys(ENG_MONTH_MAP).join('|');
  const engCrossRangeRe = new RegExp(
    `\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${engMonthNames})\\.?(?:\\s*,?\\s*(\\d{2,4}))?\\s*(?:-|to|until)\\s*(\\d{1,2})(?:st|nd|rd|th)?\\s+(${engMonthNames})\\.?(?:\\s*,?\\s*(\\d{2,4}))?\\b`,
    'gi'
  );
  for (const m of line.matchAll(engCrossRangeRe)) {
    const idx = m.index ?? 0;
    const endIdx = idx + m[0].length;
    if (isCovered(idx, endIdx)) continue;
    const d1 = parseInt(m[1], 10);
    const mon1 = ENG_MONTH_MAP[m[2].toLowerCase()];
    const rawY1 = m[3] ? parseInt(m[3], 10) : undefined;
    const d2 = parseInt(m[4], 10);
    const mon2 = ENG_MONTH_MAP[m[5].toLowerCase()];
    const rawY2 = m[6] ? parseInt(m[6], 10) : undefined;
    if (!mon1 || !mon2) continue;

    const y2 = normalizeYear(rawY2 ?? rawY1, anchorYear, mon2, anchorMonth);
    let y1 = rawY1 !== undefined ? normalizeYear(rawY1, anchorYear, mon1, anchorMonth) : y2;
    if (rawY1 === undefined && mon1 > mon2) y1 = y2 - 1;
    const startKey = buildDateKey(y1, mon1, d1);
    const endKey = buildDateKey(y2, mon2, d2);
    if (startKey && endKey) {
      results.push({ startDate: startKey, endDate: endKey >= startKey ? endKey : undefined });
      markCovered(idx, endIdx);
    }
  }

  // 4. English DD Month YYYY or DD-DD Month YYYY
  const engDmyRe = new RegExp(
    `\\b(\\d{1,2})(?:st|nd|rd|th)?(?:\\s*(?:-|to)\\s*(\\d{1,2})(?:st|nd|rd|th)?)?\\s+(${engMonthNames})\\.?(?:\\s*,?\\s*(\\d{2,4}))?\\b`,
    'gi'
  );
  for (const m of line.matchAll(engDmyRe)) {
    const idx = m.index ?? 0;
    const endIdx = idx + m[0].length;
    if (isCovered(idx, endIdx)) continue;
    const d1 = parseInt(m[1], 10);
    const d2 = m[2] ? parseInt(m[2], 10) : undefined;
    const mon = ENG_MONTH_MAP[m[3].toLowerCase()];
    const rawY = m[4] ? parseInt(m[4], 10) : undefined;
    if (!mon) continue;
    const y = normalizeYear(rawY, anchorYear, mon, anchorMonth);
    const startKey = buildDateKey(y, mon, d1);
    const endKey = d2 ? buildDateKey(y, mon, d2) : undefined;
    if (startKey) {
      results.push({ startDate: startKey, ...(endKey && endKey >= startKey ? { endDate: endKey } : {}) });
      markCovered(idx, endIdx);
    }
  }

  // 5. English Month DD, YYYY
  const engMdyRe = new RegExp(
    `\\b(${engMonthNames})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:\\s*(?:-|to)\\s*(\\d{1,2})(?:st|nd|rd|th)?)?(?:\\s*,?\\s*(\\d{2,4}))?\\b`,
    'gi'
  );
  for (const m of line.matchAll(engMdyRe)) {
    const idx = m.index ?? 0;
    const endIdx = idx + m[0].length;
    if (isCovered(idx, endIdx)) continue;
    const mon = ENG_MONTH_MAP[m[1].toLowerCase()];
    const d1 = parseInt(m[2], 10);
    const d2 = m[3] ? parseInt(m[3], 10) : undefined;
    const rawY = m[4] ? parseInt(m[4], 10) : undefined;
    if (!mon) continue;
    const y = normalizeYear(rawY, anchorYear, mon, anchorMonth);
    const startKey = buildDateKey(y, mon, d1);
    const endKey = d2 ? buildDateKey(y, mon, d2) : undefined;
    if (startKey) {
      results.push({ startDate: startKey, ...(endKey && endKey >= startKey ? { endDate: endKey } : {}) });
      markCovered(idx, endIdx);
    }
  }

  // 6. Numeric DD/MM/YYYY or DD.MM.YY (requires year to avoid confusing with HH.MM times)
  const numericRe = /(?<!\d)(\d{1,2})[/.](\d{1,2})[/.](\d{2,4})(?!\d)/g;
  for (const m of line.matchAll(numericRe)) {
    const idx = m.index ?? 0;
    const endIdx = idx + m[0].length;
    if (isCovered(idx, endIdx)) continue;
    const d = parseInt(m[1], 10);
    const mon = parseInt(m[2], 10);
    const rawY = parseInt(m[3], 10);
    const y = normalizeYear(rawY, anchorYear, mon, anchorMonth);
    const key = buildDateKey(y, mon, d);
    if (key) {
      results.push({ startDate: key });
      markCovered(idx, endIdx);
    }
  }

  // Combine two adjacent single dates separated by a dash/to/ถึง
  if (results.length === 2 && !results[0].endDate && !results[1].endDate && results[1].startDate >= results[0].startDate) {
    if (/(?:-|ถึง|\bto\b|\buntil\b|\bthrough\b)/i.test(line)) {
      return [{ startDate: results[0].startDate, endDate: results[1].startDate }];
    }
  }

  return results;
}

function extractTimesFromOcrLine(line: string): { time?: string; endTime?: string } {
  // 1. Thai/OCR 24h range: "16.00 - 18.00 น." / "16.00 - 18.00 U." / "เวลา 16.00 - 18.00"
  const thaiRange = line.match(
    /(?:(?:เวลา|เวสา|เวล่า)\s*)?(?<!\d)([01]?\d|2[0-3])[:.]([0-5]\d)\s*[-ถึง]\s*([01]?\d|2[0-3])[:.]([0-5]\d)\s*(?:น\.?|u\.?|hrs?\b)?/i
  );
  if (thaiRange && /(?:เวลา|เวสา|เวล่า|น\.?|u\.|hrs?\b|:)/i.test(thaiRange[0])) {
    const t1 = format12HourTime(parseInt(thaiRange[1], 10), parseInt(thaiRange[2], 10));
    const t2 = format12HourTime(parseInt(thaiRange[3], 10), parseInt(thaiRange[4], 10));
    if (t1) return { time: t1, ...(t2 ? { endTime: t2 } : {}) };
  }

  // 2. English 12h range: "7:00 PM - 9:00 PM"
  const eng12Range = line.match(
    /\b(\d{1,2})(?::(\d{2}))?\s*(AM|PM)\s*(?:-|to)\s*(\d{1,2})(?::(\d{2}))?\s*(AM|PM)\b/i
  );
  if (eng12Range) {
    const t1 = format12HourTime(to24Hour(parseInt(eng12Range[1], 10), eng12Range[3]), parseInt(eng12Range[2] || '0', 10));
    const t2 = format12HourTime(to24Hour(parseInt(eng12Range[4], 10), eng12Range[6]), parseInt(eng12Range[5] || '0', 10));
    if (t1) return { time: t1, ...(t2 ? { endTime: t2 } : {}) };
  }

  // 3. Thai/OCR single 24h with เวลา/เวสา prefix OR น./U./u./hrs suffix:
  //    "เวลา 23.00 U.", "เวสา 12.00 น.", "เวลา 18.00 น.", "18.00 น."
  const thaiKeywordSingle = line.match(
    /(?:เวลา|เวสา|เวล่า)\s*([01]?\d|2[0-3])[:.]([0-5]\d)(?:\s*(?:น\.?|u\.?|hrs?\b))?/i
  );
  if (thaiKeywordSingle) {
    const t1 = format12HourTime(parseInt(thaiKeywordSingle[1], 10), parseInt(thaiKeywordSingle[2], 10));
    if (t1) return { time: t1 };
  }

  const thaiSuffixSingle = line.match(/(?<!\d)([01]?\d|2[0-3])[:.]([0-5]\d)\s*(?:น\.?|u\.|hrs?\b)/i);
  if (thaiSuffixSingle) {
    const t1 = format12HourTime(parseInt(thaiSuffixSingle[1], 10), parseInt(thaiSuffixSingle[2], 10));
    if (t1) return { time: t1 };
  }

  // 4. English 12h single: "11:00 PM", "6 PM"
  const eng12Single = line.match(/\b(\d{1,2})(?::(\d{2}))?\s*(AM|PM)\b/i);
  if (eng12Single) {
    const t1 = format12HourTime(to24Hour(parseInt(eng12Single[1], 10), eng12Single[3]), parseInt(eng12Single[2] || '0', 10));
    if (t1) return { time: t1 };
  }

  // 5. Generic 24h with colon: "23:00", "18:00"
  const colonSingle = line.match(/(?<!\d)([01]?\d|2[0-3]):([0-5]\d)(?!\d)/);
  if (colonSingle) {
    const t1 = format12HourTime(parseInt(colonSingle[1], 10), parseInt(colonSingle[2], 10));
    if (t1) return { time: t1 };
  }

  return {};
}

export function parseSchedulePeriodsFromOcrText(
  rawText: string,
  anchorDateKey: string
): Omit<FreePosterOcrResult, 'postersScanned' | 'matchedPosterIndex'> {
  const lines = rawText
    .split(/\r?\n/)
    .map(normalizeOcrLine)
    .filter((l) => l.length >= 2);

  let purchasing: ScannedSubPeriod | undefined;
  let registration: ScannedSubPeriod | undefined;
  let winnerAnnouncement: ScannedWinnerPeriod | undefined;
  let eventTime: string | undefined;
  let eventEndTime: string | undefined;

  let pendingSection: 'purchasing' | 'registration' | 'winner' | null = null;
  let pendingSectionAge = 0;

  for (const line of lines) {
    const spans = extractDatesFromOcrLine(line, anchorDateKey);
    const timeInfo = extractTimesFromOcrLine(line);

    // Check Winner Announcement FIRST (since lines like "ประกาศผล TOP SPENDER วันที่ 18 ม.ค. 70" mention both!)
    const isWinnerLine =
      /ประกาศผล|ประกาศรายชื่อ|ประกาศผู้โชคดี|winner\s*(?:announcement|list|reveal)|announce(?:ment)?\s*(?:of\s*)?winners?|results?\s*announce/i.test(
        line
      );
    // Receipt submission / registration lines (note: OCR often reads ส่งใบเสร็จ as สั่งใบเสร็จ)
    const isRegLine =
      /ส่งใบเสร็จ|สั่งใบเสร็จ|อัปโหลดใบเสร็จ|ยืนยันใบเสร็จ|ลงทะเบียน|ยืนยันสิทธิ์|submit.*receipt|upload.*receipt|receipt\s*(?:submission|deadline)|registration|register\b/i.test(
        line
      );
    const isPurchaseHeadingOrLine =
      /top\s*spender|ท็อปสเปนเดอร์|lucky\s*fan|ลัคกี้แฟน|สะสมยอด|ซื้อสินค้า|ซื้อผลิตภัณฑ์|ระยะเวลากิจกรรม|ระยะเวลาการซื้อ|ระยะเวลาสะสมยอด|เปิดขาย|จำหน่ายบัตร|เปิดจอง|purchas(?:ing|e)\s*period|ticket\s*sale|pre-?order|campaign\s*period|activity\s*period|sale\s*period|สั่งซื้อสินค้า/i.test(
        line
      );
    const isRangePhraseLine = /ระหว่างวันที่|ตั้งแต่วันที่|ตั้งแต่\s*\d|ร่วมกิจกรรมได้ตั้งแต่/i.test(line);
    const isDisclaimerHeading = /หมายเหตุ|เงื่อนไขเพิ่มเติม|terms\s*(?:&|and)\s*conditions/i.test(line);

    if (spans.length === 0) {
      if (isWinnerLine) {
        pendingSection = 'winner';
        pendingSectionAge = 0;
      } else if (isRegLine) {
        pendingSection = 'registration';
        pendingSectionAge = 0;
      } else if (isPurchaseHeadingOrLine) {
        pendingSection = 'purchasing';
        pendingSectionAge = 0;
      } else if (isDisclaimerHeading) {
        pendingSection = null;
        pendingSectionAge = 0;
      } else if (pendingSection) {
        pendingSectionAge += 1;
        if (pendingSectionAge > 6) {
          pendingSection = null;
          pendingSectionAge = 0;
        }
      }
      continue;
    }

    const primary = spans[0];
    const isDeadlineOnlyPhrase = /ถึงวันที่|ได้ถึง|ภายในวันที่|จนถึง|until|deadline|by\s+\d/i.test(line);

    // Determine effective bucket with Winner > Registration > Purchasing priority
    let bucket: 'winner' | 'registration' | 'purchasing' | null = null;
    if (isWinnerLine) {
      bucket = 'winner';
    } else if (isRegLine) {
      bucket = 'registration';
    } else if (isPurchaseHeadingOrLine) {
      bucket = 'purchasing';
    } else if (pendingSection === 'winner') {
      bucket = 'winner';
    } else if (pendingSection === 'registration') {
      bucket = 'registration';
    } else if (pendingSection === 'purchasing' || (isRangePhraseLine && Boolean(primary.endDate))) {
      bucket = 'purchasing';
    }

    if (bucket === 'winner') {
      if (!winnerAnnouncement) {
        winnerAnnouncement = {
          date: primary.startDate,
          ...(timeInfo.time ? { time: timeInfo.time } : {}),
          notes: line.slice(0, 180),
        };
      } else if (!winnerAnnouncement.time && timeInfo.time) {
        winnerAnnouncement.time = timeInfo.time;
      }
      pendingSection = null;
      pendingSectionAge = 0;
    } else if (bucket === 'registration') {
      if (!registration) {
        if (!primary.endDate && isDeadlineOnlyPhrase) {
          registration = {
            endDate: primary.startDate,
            ...(timeInfo.time ? { endTime: timeInfo.time } : {}),
            notes: line.slice(0, 180),
          };
        } else {
          registration = {
            startDate: primary.startDate,
            ...(primary.endDate ? { endDate: primary.endDate } : {}),
            ...(primary.endDate && timeInfo.time && !timeInfo.endTime
              ? { endTime: timeInfo.time }
              : timeInfo.time
                ? { startTime: timeInfo.time }
                : {}),
            ...(timeInfo.endTime ? { endTime: timeInfo.endTime } : {}),
            notes: line.slice(0, 180),
          };
        }
      }
      // Keep purchasing context cleared once we hit registration
      pendingSection = null;
      pendingSectionAge = 0;
    } else if (bucket === 'purchasing') {
      if (!purchasing) {
        purchasing = {
          startDate: primary.startDate,
          ...(primary.endDate ? { endDate: primary.endDate } : {}),
          ...(primary.endDate && timeInfo.time && !timeInfo.endTime
            ? { endTime: timeInfo.time }
            : timeInfo.time
              ? { startTime: timeInfo.time }
              : {}),
          ...(timeInfo.endTime ? { endTime: timeInfo.endTime } : {}),
          notes: line.slice(0, 180),
        };
      } else if (!purchasing.endDate && primary.endDate) {
        purchasing.startDate = primary.startDate;
        purchasing.endDate = primary.endDate;
        if (timeInfo.time && !purchasing.endTime) purchasing.endTime = timeInfo.time;
        if (timeInfo.endTime) purchasing.endTime = timeInfo.endTime;
      }
      // Stay in purchasing context briefly in case a second line clarifies dates,
      // but reset age so subsequent explicit winner/receipt lines override cleanly.
      pendingSectionAge = 0;
    } else if (!eventTime && timeInfo.time && /event|วันงาน|จัดงาน|showtime|เริ่มงาน|ประตูเปิด/i.test(line)) {
      eventTime = timeInfo.time;
      if (timeInfo.endTime) eventEndTime = timeInfo.endTime;
    }
  }

  return {
    ...(purchasing ? { purchasing } : {}),
    ...(registration ? { registration } : {}),
    ...(winnerAnnouncement ? { winnerAnnouncement } : {}),
    ...(eventTime ? { eventTime } : {}),
    ...(eventEndTime ? { eventEndTime } : {}),
  };
}

function optimizePosterUrlForOcr(url: string): string {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes('twimg.com')) {
      parsed.searchParams.set('name', 'medium');
      return parsed.toString();
    }
  } catch {
    // ignore
  }
  return url;
}

function prioritizePosterUrls(posterUrls: string[], maxCount = 6): Array<{ originalIndex: number; url: string }> {
  const seen = new Set<string>();
  const unique: Array<{ originalIndex: number; url: string }> = [];
  posterUrls.forEach((u, idx) => {
    const trimmed = (u || '').trim();
    if (!trimmed || !/^https?:\/\//i.test(trimmed)) return;
    const baseKey = trimmed.split('?')[0];
    if (seen.has(baseKey)) return;
    seen.add(baseKey);
    unique.push({ originalIndex: idx, url: optimizePosterUrlForOcr(trimmed) });
  });

  if (unique.length <= 1) return unique;

  // On promo carousels, poster #2 (index 1) and #3 (index 2) almost always hold the rules & dates,
  // while poster #1 (index 0) is the main artist cover. Scan [1, 2, 0, 3, 4, 5] for fastest hits.
  const order = [1, 2, 0, 3, 4, 5];
  const prioritized: Array<{ originalIndex: number; url: string }> = [];
  for (const pos of order) {
    if (pos < unique.length && prioritized.length < maxCount) {
      prioritized.push(unique[pos]);
    }
  }
  return prioritized;
}

export async function extractMissingPeriodsFromPostersFree(
  posterUrls: string[],
  existing: {
    purchasing?: ScannedSubPeriod;
    registration?: ScannedSubPeriod;
    winnerAnnouncement?: ScannedWinnerPeriod;
    time?: string;
  },
  anchorDateKey: string,
  onProgress?: (status: string) => void
): Promise<FreePosterOcrResult> {
  const targets = prioritizePosterUrls(posterUrls, 6);
  if (targets.length === 0) {
    return { postersScanned: 0 };
  }

  onProgress?.('Loading free built-in poster reader (Thai + English)...');
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker(['tha', 'eng']);

  let purchasing = existing.purchasing;
  let registration = existing.registration;
  let winnerAnnouncement = existing.winnerAnnouncement;
  let eventTime = existing.time;
  let eventEndTime: string | undefined;
  let postersScanned = 0;
  let matchedPosterIndex: number | undefined;

  try {
    for (let i = 0; i < targets.length; i++) {
      const target = targets[i];
      onProgress?.(
        `Reading poster ${target.originalIndex + 1} of ${posterUrls.length} for Top Spender & Winner dates (free)...`
      );
      try {
        const {
          data: { text },
        } = await worker.recognize(target.url);
        postersScanned += 1;
        if (!text || text.trim().length < 10) continue;

        const parsed = parseSchedulePeriodsFromOcrText(text, anchorDateKey);
        let foundSomethingHere = false;

        if (!purchasing && parsed.purchasing) {
          purchasing = parsed.purchasing;
          foundSomethingHere = true;
        }
        if (!registration && parsed.registration) {
          registration = parsed.registration;
          foundSomethingHere = true;
        }
        if (!winnerAnnouncement && parsed.winnerAnnouncement) {
          winnerAnnouncement = parsed.winnerAnnouncement;
          foundSomethingHere = true;
        }
        if (!eventTime && parsed.eventTime) {
          eventTime = parsed.eventTime;
          eventEndTime = parsed.eventEndTime;
          foundSomethingHere = true;
        }

        if (foundSomethingHere && matchedPosterIndex === undefined) {
          matchedPosterIndex = target.originalIndex;
        }

        // Early exit as soon as we have both purchasing and winnerAnnouncement!
        if (purchasing && winnerAnnouncement) {
          break;
        }
      } catch {
        // Skip unreadable/CORS-blocked image and try next poster
      }
    }
  } finally {
    await worker.terminate().catch(() => {});
  }

  return {
    ...(purchasing && !existing.purchasing ? { purchasing } : {}),
    ...(registration && !existing.registration ? { registration } : {}),
    ...(winnerAnnouncement && !existing.winnerAnnouncement ? { winnerAnnouncement } : {}),
    ...(eventTime && !existing.time ? { eventTime, ...(eventEndTime ? { eventEndTime } : {}) } : {}),
    postersScanned,
    ...(matchedPosterIndex !== undefined ? { matchedPosterIndex } : {}),
  };
}
