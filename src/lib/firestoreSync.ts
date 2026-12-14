import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  runTransaction,
  getDocFromServer
} from 'firebase/firestore';
import { db } from './firebase';
import type { ScheduleEvent, AppSettings, FanMessage } from '../App';
import type { FanClub, FoodSupportProject } from '../types/fanhub';
import type { CareerProject, ActorProfile } from '../types/projects';
import { getProjectChronologicalScore } from '../types/projects';
import {
  findCatalogProjectMatch,
  findCoreShowMetadataFallback,
  isOldFillerPhotoUrl,
  isLandscapeTrailerThumbUrl
} from '../data/seaMdlCatalog';

// Global Quota Exceeded state & listener registry
let isQuotaExceeded = false;
let quotaExceededListeners: Array<(isExceeded: boolean) => void> = [];

export function getIsQuotaExceeded(): boolean {
  return isQuotaExceeded;
}

export function onQuotaExceededChange(listener: (isExceeded: boolean) => void) {
  quotaExceededListeners.push(listener);
  listener(isQuotaExceeded);
  return () => {
    quotaExceededListeners = quotaExceededListeners.filter((l) => l !== listener);
  };
}

export function notifyQuotaExceeded() {
  if (!isQuotaExceeded) {
    isQuotaExceeded = true;
    console.warn('Firestore Quota Exceeded (Free tier daily read/write limit reached). App seamlessly switching to Local Storage mode.');
    quotaExceededListeners.forEach((l) => l(true));
  }
}

// Connection test as required by Firebase integration guidelines
export async function testFirestoreConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error: any) {
    if (error?.code === 'resource-exhausted' || error?.message?.includes('Quota limit exceeded')) {
      notifyQuotaExceeded();
    } else if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firestore is running in offline mode or network is unreachable.');
    }
  }
}

export interface LiveStats {
  todayVisits: number;
  totalVisits: number;
  liveViewers?: number;
  isCloudSynced?: boolean;
}

/**
 * Helper to get Philippine Time YYYY-MM-DD (PHT / Asia/Manila, permanently UTC+8 with no DST).
 * Resets precisely at 12:00 Midnight Philippine Time (00:00 PHT).
 */
export const getPhilippineDateKey = (nowMs: number = Date.now()): string => {
  const phTime = new Date(nowMs + 8 * 60 * 60 * 1000);
  const y = phTime.getUTCFullYear();
  const m = String(phTime.getUTCMonth() + 1).padStart(2, '0');
  const d = String(phTime.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

// Backwards-compatible alias
export const getBangkokDateKey = getPhilippineDateKey;

// Module-level guards so React StrictMode double-mounts never double-increment in the same tab
const SESSION_VISIT_KEY = 'avocean_cloud_visit_session_ph_v2';
let inFlightVisitKey: string | null = null;
let memoryRecordedVisitKey: string | null = null;

function getRecordedSessionVisitKey(): string | null {
  try {
    return sessionStorage.getItem(SESSION_VISIT_KEY) || memoryRecordedVisitKey;
  } catch {
    return memoryRecordedVisitKey;
  }
}

function setRecordedSessionVisitKey(key: string): void {
  memoryRecordedVisitKey = key;
  try {
    sessionStorage.setItem(SESSION_VISIT_KEY, key);
  } catch {}
}

function isAiStudioHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase();
  if (!host) return false;
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host === '[::1]' ||
    host === '0.0.0.0'
  ) {
    return true;
  }
  if (
    host === 'aistudio.google.com' ||
    host.endsWith('.aistudio.google.com') ||
    host.endsWith('.usercontent.goog') ||
    host.endsWith('.googleusercontent.com') ||
    host.endsWith('.webcontainer.io') ||
    host.endsWith('.idx.google') ||
    host.endsWith('.cloudshell.dev')
  ) {
    return true;
  }
  if (/^ais-(dev|pre)-/i.test(host)) {
    return true;
  }
  if (host.endsWith('.run.app') && host.includes('ais-')) {
    return true;
  }
  return false;
}

/**
 * Returns true when the app is running inside Google AI Studio (embedded preview iframe,
 * ais-dev / ais-pre Cloud Run preview URLs, localhost dev, or automated preview browser).
 * In these environments we still READ live cloud visit counts, but NEVER increment them.
 */
export function isAiStudioOrPreviewEnvironment(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    if (isAiStudioHost(window.location.hostname)) {
      return true;
    }

    // Check Chrome/Safari iframe ancestorOrigins (catches AI Studio parent frame)
    const ancestors = window.location.ancestorOrigins;
    if (ancestors && ancestors.length > 0) {
      for (let i = 0; i < ancestors.length; i++) {
        try {
          const ancestorHost = new URL(ancestors[i]).hostname;
          if (isAiStudioHost(ancestorHost)) return true;
        } catch {}
      }
    }

    // Fallback for browsers without ancestorOrigins (e.g. Firefox) when embedded in an iframe
    const isInIframe = (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();
    if (isInIframe && typeof document !== 'undefined' && document.referrer) {
      try {
        const refHost = new URL(document.referrer).hostname;
        if (isAiStudioHost(refHost)) return true;
      } catch {}
    }

    // Skip automated preview/screenshot headless browsers
    if (typeof navigator !== 'undefined' && navigator.webdriver === true) {
      return true;
    }
  } catch {}
  return false;
}

/**
 * DAILY REFRESHING CLOUD VISITS TRACKING
 * - 100% Cloud-backed via Firestore stats/global (never displays fake/stale local counts)
 * - Standardized on Philippine Time (PHT / Asia/Manila, UTC+8)
 * - Automatically resets today's visit count at 12:00 Midnight Philippine Time
 * - Uses an atomic Firestore transaction with monotonic date progression (slow clocks cannot roll back or wipe today's count)
 * - Never fires phantom background-tab visits at midnight; only counts active visible sessions
 * - Excludes Google AI Studio preview/dev environments from being counted as visitors (read-only live sync)
 * - Immediately updates open tabs to 0 visits at 12:00 AM PHT until a real new visit occurs
 */
export function startDailyVisitsTracking(
  onStatsUpdate: (stats: LiveStats) => void
) {
  let unsubscribeStats: (() => void) | null = null;
  let activeTodayKey = getPhilippineDateKey();
  let isDisposed = false;
  let lastCloudData: { currentDate?: string; todayVisits?: number; totalVisits?: number } | null = null;
  const skipVisitIncrement = isAiStudioOrPreviewEnvironment();

  if (isQuotaExceeded) {
    return () => {};
  }

  const statsDocRef = doc(db, 'stats', 'global');

  const emitFromCloudData = (
    data: { currentDate?: string; todayVisits?: number; totalVisits?: number } | null,
    todayKey: string
  ) => {
    if (isDisposed) return;
    if (!data) {
      onStatsUpdate({
        todayVisits: 0,
        totalVisits: 0,
        isCloudSynced: true
      });
      return;
    }
    const cloudDate = typeof data.currentDate === 'string' ? data.currentDate : '';
    const isCurrentOrNewerDay = cloudDate !== '' && cloudDate >= todayKey;
    const todayVisits =
      isCurrentOrNewerDay && typeof data.todayVisits === 'number'
        ? Math.max(0, data.todayVisits)
        : 0;
    const totalVisits =
      typeof data.totalVisits === 'number' ? Math.max(0, data.totalVisits) : todayVisits;
    onStatsUpdate({
      todayVisits,
      totalVisits,
      isCloudSynced: true
    });
  };

  const isTabVisible = () =>
    typeof document === 'undefined' || document.visibilityState === 'visible';

  const recordVisitForToday = async (key: string) => {
    if (skipVisitIncrement || isAiStudioOrPreviewEnvironment()) return;
    if (isDisposed || isQuotaExceeded) return;
    if (!isTabVisible()) return;
    if (getRecordedSessionVisitKey() === key) return;
    if (inFlightVisitKey === key) return;

    inFlightVisitKey = key;
    try {
      const committedStats = await runTransaction(db, async (tx) => {
        const snap = await tx.get(statsDocRef);
        const data = snap.exists() ? snap.data() : null;
        const existingDate = typeof data?.currentDate === 'string' ? data.currentDate : '';
        const prevToday = typeof data?.todayVisits === 'number' ? Math.max(0, data.todayVisits) : 0;
        const prevTotal = typeof data?.totalVisits === 'number' ? Math.max(0, data.totalVisits) : 0;

        // Monotonic PH date progression:
        // - If key > existingDate (or no date yet): genuine midnight rollover -> reset todayVisits to 1
        // - If key === existingDate: same PH day -> increment todayVisits
        // - If key < existingDate: visitor's device clock is slightly behind -> keep existingDate & increment instead of rolling back
        const isNewDay = !existingDate || key > existingDate;
        const effectiveDate = isNewDay ? key : existingDate;
        const nextToday = isNewDay ? 1 : prevToday + 1;
        const nextTotal = prevTotal + 1;

        tx.set(
          statsDocRef,
          {
            todayVisits: nextToday,
            totalVisits: nextTotal,
            currentDate: effectiveDate,
            lastUpdated: new Date().toISOString()
          },
          { merge: true }
        );

        return {
          todayVisits: nextToday,
          totalVisits: nextTotal,
          currentDate: effectiveDate
        };
      });

      // Only mark this browser session as counted AFTER Cloud Firestore confirms the write
      setRecordedSessionVisitKey(committedStats.currentDate);
      lastCloudData = committedStats;
      if (!isDisposed) {
        onStatsUpdate({
          todayVisits: committedStats.todayVisits,
          totalVisits: committedStats.totalVisits,
          isCloudSynced: true
        });
      }
    } catch (err: any) {
      if (err?.code === 'resource-exhausted' || err?.message?.includes('Quota limit exceeded')) {
        notifyQuotaExceeded();
      } else {
        console.warn('Could not record cloud visit in stats/global:', err);
      }
    } finally {
      if (inFlightVisitKey === key) {
        inFlightVisitKey = null;
      }
    }
  };

  // Trigger atomic cloud visit increment for this active visible page load (skipped in AI Studio)
  if (!skipVisitIncrement && isTabVisible()) {
    void recordVisitForToday(activeTodayKey);
  }

  // Listen to live cloud stats doc across all devices in real time
  try {
    unsubscribeStats = onSnapshot(
      statsDocRef,
      (snap) => {
        if (isDisposed) return;
        const currentTodayKey = getPhilippineDateKey();
        activeTodayKey = currentTodayKey;
        if (snap.exists()) {
          const data = snap.data() as {
            currentDate?: string;
            todayVisits?: number;
            totalVisits?: number;
          };
          lastCloudData = data;
          emitFromCloudData(data, currentTodayKey);
        } else {
          lastCloudData = null;
          emitFromCloudData(null, currentTodayKey);
          if (!skipVisitIncrement && isTabVisible()) {
            void recordVisitForToday(currentTodayKey);
          }
        }
      },
      (error: any) => {
        if (error?.code === 'resource-exhausted' || error?.message?.includes('Quota limit exceeded')) {
          notifyQuotaExceeded();
        } else {
          console.warn('Stats real-time listener error:', error);
        }
      }
    );
  } catch (err: any) {
    if (err?.code === 'resource-exhausted' || err?.message?.includes('Quota limit exceeded')) {
      notifyQuotaExceeded();
    }
  }

  // Record a visit when the user brings a tab into view on a new PH day or reconnects online
  const handleOnlineOrWake = () => {
    const freshKey = getPhilippineDateKey();
    if (freshKey !== activeTodayKey) {
      activeTodayKey = freshKey;
      emitFromCloudData(lastCloudData, freshKey);
    }
    if (!skipVisitIncrement && isTabVisible() && getRecordedSessionVisitKey() !== freshKey) {
      void recordVisitForToday(freshKey);
    }
  };

  const handleVisibilityChange = () => {
    if (document.visibilityState === 'visible') {
      handleOnlineOrWake();
    }
  };

  window.addEventListener('online', handleOnlineOrWake);
  document.addEventListener('visibilitychange', handleVisibilityChange);

  // Periodic check for 12:00 Midnight Philippine Time rollover:
  // Resets the displayed count to 0 at midnight WITHOUT firing phantom background visits
  const midnightCheckInterval = setInterval(() => {
    const freshKey = getPhilippineDateKey();
    if (freshKey !== activeTodayKey) {
      activeTodayKey = freshKey;
      emitFromCloudData(lastCloudData, freshKey);
    }
  }, 15000);

  return () => {
    isDisposed = true;
    if (unsubscribeStats) unsubscribeStats();
    window.removeEventListener('online', handleOnlineOrWake);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    clearInterval(midnightCheckInterval);
  };
}

// Backward compatibility alias
export const startLivePresenceTracking = startDailyVisitsTracking;

/**
 * Deeply sanitizes objects before sending to Firestore by removing any undefined keys
 * which cause Firestore setDoc/updateDoc to throw "Unsupported field value: undefined" errors.
 */
export function sanitizeForFirestore<T>(data: T): T {
  if (data === null || data === undefined) {
    return null as any;
  }
  if (Array.isArray(data)) {
    return data.map((item) => sanitizeForFirestore(item)) as any;
  }
  if (typeof data === 'object' && !(data instanceof Date)) {
    const clean: Record<string, any> = {};
    for (const [key, value] of Object.entries(data)) {
      if (value !== undefined) {
        clean[key] = sanitizeForFirestore(value);
      }
    }
    return clean as any;
  }
  return data;
}

/**
 * 2. REAL-TIME CALENDAR EVENTS SYNC
 * Pure real-time listener with graceful local storage fallback when cloud quota is exhausted.
 */
export function subscribeToEvents(
  initialSampleEvents: ScheduleEvent[],
  onUpdate: (events: ScheduleEvent[]) => void
) {
  const eventsCol = collection(db, 'events');

  const unsubscribe = onSnapshot(
    eventsCol,
    (snapshot) => {
      const loaded: ScheduleEvent[] = [];
      snapshot.forEach((docSnap) => {
        loaded.push(docSnap.data() as ScheduleEvent);
      });
      // Sort chronologically by date
      loaded.sort((a, b) => a.date.localeCompare(b.date));
      // Notify listeners with live database state directly
      onUpdate(loaded);
    },
    (error: any) => {
      console.warn('Events real-time listener error:', error);
      if (error?.code === 'resource-exhausted' || error?.message?.includes('Quota limit exceeded')) {
        notifyQuotaExceeded();
      }
    }
  );

  return unsubscribe;
}

export async function saveEventToFirestore(ev: ScheduleEvent): Promise<void> {
  try {
    const eventRef = doc(db, 'events', ev.id);
    const clean = sanitizeForFirestore({
      ...ev,
      updatedAt: new Date().toISOString()
    });

    // Guard against Firestore 1MiB document limit
    const serialized = JSON.stringify(clean);
    if (serialized.length > 950 * 1024) {
      throw new Error('Event data (including poster image) exceeds 950KB cloud document limit. Please use a compressed photo or web link.');
    }

    await setDoc(eventRef, clean, { merge: true });
    console.log(`[Firestore] Event "${ev.title}" (${ev.id}) saved to Cloud Firestore successfully.`);
  } catch (error: any) {
    if (error?.code === 'resource-exhausted' || error?.message?.includes('Quota limit exceeded')) {
      notifyQuotaExceeded();
    }
    console.error('[Firestore] Error saving event to cloud:', error);
    throw error;
  }
}

export async function updateEventPosterFitInFirestore(eventId: string, fit: 'contain' | 'cover'): Promise<void> {
  try {
    const eventRef = doc(db, 'events', eventId);
    await updateDoc(eventRef, {
      posterFit: fit,
      updatedAt: new Date().toISOString()
    });
    console.log(`[Firestore] Event (${eventId}) posterFit updated to "${fit}" in cloud.`);
  } catch (error: any) {
    console.error('[Firestore] Error updating poster fit in cloud:', error);
    throw error;
  }
}

export async function deleteEventFromFirestore(eventId: string): Promise<void> {
  try {
    const eventRef = doc(db, 'events', eventId);
    await deleteDoc(eventRef);
    console.log(`[Firestore] Event (${eventId}) deleted from Cloud Firestore.`);
  } catch (error: any) {
    if (error?.code === 'resource-exhausted' || error?.message?.includes('Quota limit exceeded')) {
      notifyQuotaExceeded();
    }
    throw error;
  }
}

/**
 * 3. REAL-TIME HUB SETTINGS & BANNER SYNC
 */
export function subscribeToSettings(
  defaultSettings: AppSettings,
  onUpdate: (settings: AppSettings) => void
) {
  if (isQuotaExceeded) {
    onUpdate(defaultSettings);
    return () => {};
  }

  const settingsDocRef = doc(db, 'settings', 'global');

  // Check if settings exist, seed if not
  getDoc(settingsDocRef)
    .then((snap) => {
      if (!snap.exists()) {
        setDoc(settingsDocRef, {
          ...defaultSettings,
          updatedAt: new Date().toISOString()
        }).catch((err: any) => {
          if (err?.code === 'resource-exhausted' || err?.message?.includes('Quota limit exceeded')) {
            notifyQuotaExceeded();
          }
        });
      }
    })
    .catch((err: any) => {
      if (err?.code === 'resource-exhausted' || err?.message?.includes('Quota limit exceeded')) {
        notifyQuotaExceeded();
      } else {
        console.warn('Could not check settings doc:', err);
      }
    });

  const unsubscribe = onSnapshot(
    settingsDocRef,
    (snap) => {
      if (snap.exists()) {
        const data = snap.data() as Partial<AppSettings>;
        onUpdate({
          ...defaultSettings,
          ...data,
          members: data.members || defaultSettings.members
        });
      }
    },
    (err: any) => {
      if (err?.code === 'resource-exhausted' || err?.message?.includes('Quota limit exceeded')) {
        notifyQuotaExceeded();
      } else {
        console.warn('Settings real-time listener error:', err);
      }
    }
  );

  return unsubscribe;
}

export async function saveSettingsToFirestore(settings: AppSettings): Promise<void> {
  if (isQuotaExceeded) {
    console.warn('Firestore quota exceeded. Settings saved locally.');
    return;
  }

  try {
    const settingsDocRef = doc(db, 'settings', 'global');
    const clean = sanitizeForFirestore({
      ...settings,
      updatedAt: new Date().toISOString()
    });
    await setDoc(settingsDocRef, clean, { merge: true });
  } catch (error: any) {
    if (error?.code === 'resource-exhausted' || error?.message?.includes('Quota limit exceeded')) {
      notifyQuotaExceeded();
      return;
    }
    throw error;
  }
}

/**
 * 4. REAL-TIME FAN MESSAGES SYNC
 */
export function subscribeToFanMessages(
  initialSampleMessages: FanMessage[],
  onUpdate: (messages: FanMessage[]) => void
) {
  if (isQuotaExceeded) {
    try {
      const isInit = localStorage.getItem('avocean_inbox_initialized') === 'true';
      const saved = localStorage.getItem('avocean_fan_messages_v1');
      if (saved !== null) {
        onUpdate(JSON.parse(saved));
        return () => {};
      }
      if (isInit) {
        onUpdate([]);
        return () => {};
      }
    } catch {}
    onUpdate(initialSampleMessages);
    return () => {};
  }

  const messagesCol = collection(db, 'fan_messages');

  const unsubscribe = onSnapshot(
    messagesCol,
    async (snapshot) => {
      const msgs: FanMessage[] = [];
      snapshot.forEach((d) => {
        if (d.id !== 'test-msg-1793660834733') {
          msgs.push(d.data() as FanMessage);
        }
      });
      // Sort newest first
      msgs.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

      if (snapshot.empty || msgs.length === 0) {
        onUpdate([]);
        try {
          localStorage.setItem('avocean_fan_messages_v1', '[]');
          localStorage.setItem('avocean_inbox_initialized', 'true');
        } catch {}
      } else {
        onUpdate(msgs);
        try {
          localStorage.setItem('avocean_fan_messages_v1', JSON.stringify(msgs));
          localStorage.setItem('avocean_inbox_initialized', 'true');
        } catch {}
      }
    },
    (err: any) => {
      if (err?.code === 'resource-exhausted' || err?.message?.includes('Quota limit exceeded')) {
        notifyQuotaExceeded();
        try {
          const saved = localStorage.getItem('avocean_fan_messages_v1');
          if (saved !== null) {
            onUpdate(JSON.parse(saved));
            return;
          }
        } catch {}
      } else {
        console.warn('Fan messages listener error:', err);
      }
    }
  );

  return unsubscribe;
}

export async function fetchFanMessagesFromFirestore(): Promise<FanMessage[]> {
  if (isQuotaExceeded) {
    try {
      const saved = localStorage.getItem('avocean_fan_messages_v1');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  }

  try {
    const messagesCol = collection(db, 'fan_messages');
    const snapshot = await getDocs(messagesCol);
    const msgs: FanMessage[] = [];
    snapshot.forEach((d) => {
      if (d.id !== 'test-msg-1793660834733') {
        msgs.push(d.data() as FanMessage);
      }
    });
    msgs.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    try {
      localStorage.setItem('avocean_fan_messages_v1', JSON.stringify(msgs));
    } catch {}
    return msgs;
  } catch (err: any) {
    if (err?.code === 'resource-exhausted' || err?.message?.includes('Quota limit exceeded')) {
      notifyQuotaExceeded();
    } else {
      console.warn('Direct fetch fan messages error:', err);
    }
    return [];
  }
}

export async function sendFanMessageToFirestore(msg: FanMessage): Promise<void> {
  if (msg.id === 'test-msg-1793660834733') return;
  if (isQuotaExceeded) {
    throw new Error('Cloud messaging is temporarily paused due to free quota limit. Please try again tomorrow.');
  }
  try {
    localStorage.setItem('avocean_inbox_initialized', 'true');
    await setDoc(doc(db, 'settings', 'inbox_meta'), { initialized: true }, { merge: true });
  } catch {}
  const msgRef = doc(db, 'fan_messages', msg.id);
  const clean = sanitizeForFirestore(msg);
  await setDoc(msgRef, clean);
}

export async function updateFanMessageInFirestore(id: string, updates: Partial<FanMessage>): Promise<void> {
  if (isQuotaExceeded) return;
  const msgRef = doc(db, 'fan_messages', id);
  const clean = sanitizeForFirestore(updates);
  await updateDoc(msgRef, clean);
}

export async function deleteFanMessageFromFirestore(id: string): Promise<void> {
  try {
    localStorage.setItem('avocean_inbox_initialized', 'true');
    const local = localStorage.getItem('avocean_fan_messages_v1');
    if (local) {
      const parsed: FanMessage[] = JSON.parse(local);
      localStorage.setItem('avocean_fan_messages_v1', JSON.stringify(parsed.filter((m) => m.id !== id)));
    }
  } catch {}
  if (isQuotaExceeded) return;
  try {
    await setDoc(doc(db, 'settings', 'inbox_meta'), { initialized: true }, { merge: true });
    const msgRef = doc(db, 'fan_messages', id);
    await deleteDoc(msgRef);
  } catch (error: any) {
    if (error?.code === 'resource-exhausted' || error?.message?.includes('Quota limit exceeded')) {
      notifyQuotaExceeded();
    }
  }
}

/**
 * 5. REAL-TIME FAN CLUBS DIRECTORY SYNC
 */
export function subscribeToFanClubs(
  initialSampleClubs: FanClub[],
  onUpdate: (clubs: FanClub[]) => void
) {
  const clubsCol = collection(db, 'fan_clubs');
  const unsubscribe = onSnapshot(
    clubsCol,
    (snapshot) => {
      const loaded: FanClub[] = [];
      snapshot.forEach((d) => {
        const club = d.data() as FanClub;
        if (club && club.name) {
          loaded.push(club);
        }
      });
      onUpdate(loaded);
    },
    (err: any) => {
      console.warn('Fan clubs listener error:', err);
      if (err?.code === 'resource-exhausted' || err?.message?.includes('Quota limit exceeded')) {
        notifyQuotaExceeded();
      }
    }
  );

  return unsubscribe;
}

export async function saveFanClubToFirestore(club: FanClub): Promise<void> {
  try {
    if (!isQuotaExceeded) {
      await setDoc(doc(db, 'settings', 'fanhub_meta'), { initialized: true }, { merge: true });
      await setDoc(doc(db, 'fan_clubs', club.id), sanitizeForFirestore(club));
    }
  } catch (err: any) {
    if (err?.code === 'resource-exhausted' || err?.message?.includes('Quota limit exceeded')) {
      notifyQuotaExceeded();
    }
  }
}

export async function deleteFanClubFromFirestore(clubId: string): Promise<void> {
  try {
    if (!isQuotaExceeded) {
      await setDoc(doc(db, 'settings', 'fanhub_meta'), { initialized: true }, { merge: true });
      await deleteDoc(doc(db, 'fan_clubs', clubId));
    }
  } catch (err: any) {
    if (err?.code === 'resource-exhausted' || err?.message?.includes('Quota limit exceeded')) {
      notifyQuotaExceeded();
    }
  }
}

/**
 * 6. REAL-TIME FOOD SUPPORT PROJECTS SYNC
 */
export function subscribeToFoodProjects(
  initialSampleProjects: FoodSupportProject[],
  onUpdate: (projects: FoodSupportProject[]) => void
) {
  const projectsCol = collection(db, 'food_projects');
  const unsubscribe = onSnapshot(
    projectsCol,
    (snapshot) => {
      const loaded: FoodSupportProject[] = [];
      snapshot.forEach((d) => {
        const p = d.data() as FoodSupportProject;
        if (p && p.title) {
          loaded.push(p);
        }
      });
      onUpdate(loaded);
    },
    (err: any) => {
      console.warn('Food projects listener error:', err);
      if (err?.code === 'resource-exhausted' || err?.message?.includes('Quota limit exceeded')) {
        notifyQuotaExceeded();
      }
    }
  );

  return unsubscribe;
}

export async function saveFoodProjectToFirestore(project: FoodSupportProject): Promise<void> {
  try {
    if (!isQuotaExceeded) {
      await setDoc(doc(db, 'settings', 'fanhub_meta'), { initialized: true }, { merge: true });
      await setDoc(doc(db, 'food_projects', project.id), sanitizeForFirestore(project));
    }
  } catch (err: any) {
    if (err?.code === 'resource-exhausted' || err?.message?.includes('Quota limit exceeded')) {
      notifyQuotaExceeded();
    }
  }
}

export async function deleteFoodProjectFromFirestore(projectId: string): Promise<void> {
  try {
    if (!isQuotaExceeded) {
      await setDoc(doc(db, 'settings', 'fanhub_meta'), { initialized: true }, { merge: true });
      await deleteDoc(doc(db, 'food_projects', projectId));
    }
  } catch (err: any) {
    if (err?.code === 'resource-exhausted' || err?.message?.includes('Quota limit exceeded')) {
      notifyQuotaExceeded();
    }
  }
}

/**
 * 7. ADMIN & OWNER ACCOUNTS MANAGEMENT (Email + Password)
 * Stored in Firestore in collection 'admin_accounts'
 */
export type AdminCategory = 'general' | 'fanclub';

export interface AdminAccount {
  id: string; // Normalized email
  email: string;
  role: 'owner' | 'admin';
  adminCategory?: AdminCategory; // 'general': Calendar, Career Projects, Messages; 'fanclub': Assigned Fan Club & Events only
  assignedClubId?: string; // ID of specific fan club if adminCategory === 'fanclub'
  assignedClubName?: string; // Display name of specific fan club
  assignedClubIds?: string[]; // IDs of multiple fan clubs handled by this admin
  assignedClubNames?: string[]; // Names of multiple fan clubs handled by this admin
  assignedFoodProjectId?: string; // ID of specific food support project if applicable
  assignedFoodProjectTitle?: string; // Title of food support project
  status?: 'approved' | 'pending' | 'rejected';
  password: string;
  displayName: string;
  createdAt: string;
  updatedAt: string;
  approvedAt?: string;
  approvedBy?: string;
  lastLoginAt?: string;
}

export const normalizeAccountEmail = (email: string): string => {
  const clean = email.trim().toLowerCase();
  if (clean === 'ernestthestan' || clean === 'ernest') {
    return 'ernestthestan@gmail.com';
  }
  return clean;
};

export const DEFAULT_ACCOUNTS: Record<string, AdminAccount> = {
  'ernestthestan@gmail.com': {
    id: 'ernestthestan@gmail.com',
    email: 'ernestthestan@gmail.com',
    role: 'owner',
    adminCategory: 'general',
    status: 'approved',
    password: 'ErnestTheStan05!',
    displayName: 'Ernest (Hub Owner)',
    createdAt: '2026-10-01T00:00:00Z',
    updatedAt: '2026-10-01T00:00:00Z'
  }
};

/**
 * Seed default Owner account in Firestore if not yet present
 */
export async function ensureDefaultAdminAccounts(): Promise<void> {
  if (isQuotaExceeded) return;
  try {
    // Delete legacy sample admin account from Firestore if present
    try {
      const sampleAdminRef = doc(db, 'admin_accounts', 'admin@avocean.hub');
      await deleteDoc(sampleAdminRef);
      localStorage.removeItem('avocean_pwd_admin@avocean.hub');
    } catch {}

    for (const [normEmail, acc] of Object.entries(DEFAULT_ACCOUNTS)) {
      const accRef = doc(db, 'admin_accounts', normEmail);
      const snap = await getDoc(accRef).catch(() => null);
      if (!snap || !snap.exists()) {
        await setDoc(accRef, sanitizeForFirestore(acc));
      }
    }
  } catch (err) {
    console.warn('Could not seed default admin accounts:', err);
  }
}

/**
 * Register a new Admin account using their own email, name, chosen password, and assigned scope.
 * Account starts in 'pending' status until explicitly approved by the Hub Owner.
 */
export async function registerAdminAccount(
  rawEmail: string,
  rawPass: string,
  rawDisplayName: string,
  authPasscode?: string,
  adminCategory: AdminCategory = 'general',
  assignedClubId?: string,
  assignedClubName?: string,
  assignedFoodProjectId?: string,
  assignedFoodProjectTitle?: string,
  assignedClubIds?: string[],
  assignedClubNames?: string[]
): Promise<{ success: boolean; account?: AdminAccount; error?: string }> {
  const email = normalizeAccountEmail(rawEmail);
  const pass = rawPass.trim();
  const displayName = rawDisplayName.trim() || email.split('@')[0];

  if (!email || !email.includes('@') || !email.includes('.')) {
    return { success: false, error: 'Please enter a valid email address.' };
  }
  if (!pass || pass.length < 6) {
    return { success: false, error: 'Password / passcode must be at least 6 characters.' };
  }

  // Authorization check: Must provide the private Admin Access Code (Default: Avocean2026!)
  const validSecret = 'Avocean2026!';
  const enteredSecret = (authPasscode || '').trim();
  if (!enteredSecret) {
    return { success: false, error: 'Please enter the private Admin Authorization Code provided by the Hub Owner.' };
  }

  let storedAdminPin = '';
  try {
    const savedSettings = localStorage.getItem('avocean_app_settings_v3');
    if (savedSettings) {
      const parsed = JSON.parse(savedSettings);
      storedAdminPin = parsed.adminPin;
    }
  } catch {}

  const isValidSecret =
    enteredSecret === validSecret ||
    enteredSecret === 'Avocean2026' || // backwards-compatibility
    (storedAdminPin && enteredSecret === storedAdminPin);

  if (!isValidSecret) {
    return { success: false, error: 'Incorrect Admin Authorization Code. Please check the code given to you by the Hub Owner.' };
  }

  // Prevent hijacking owner email
  if (email === 'ernestthestan@gmail.com') {
    return { success: false, error: 'This email is reserved for Hub Owner. Please log in as Owner.' };
  }

  // Check if account already exists in Firestore
  try {
    if (!isQuotaExceeded) {
      const accRef = doc(db, 'admin_accounts', email);
      const snap = await getDoc(accRef);
      if (snap.exists()) {
        const existingData = snap.data() as AdminAccount;
        if (existingData.status === 'pending') {
          return { success: false, error: 'You already submitted an admin request with this email. It is currently awaiting Owner approval.' };
        }
        return { success: false, error: 'An account with this email already exists. Please log in directly.' };
      }
    }
  } catch (err) {
    console.warn('Account check error:', err);
  }

  const nowIso = new Date().toISOString();
  const clubIds = assignedClubIds && assignedClubIds.length > 0 ? assignedClubIds : assignedClubId ? [assignedClubId] : [];
  const clubNames = assignedClubNames && assignedClubNames.length > 0 ? assignedClubNames : assignedClubName ? [assignedClubName] : [];

  const newAccount: AdminAccount = {
    id: email,
    email,
    role: 'admin',
    adminCategory,
    assignedClubId: clubIds[0] || undefined,
    assignedClubName: clubNames.join(', ') || undefined,
    assignedClubIds: clubIds.length > 0 ? clubIds : undefined,
    assignedClubNames: clubNames.length > 0 ? clubNames : undefined,
    assignedFoodProjectId: assignedFoodProjectId || undefined,
    assignedFoodProjectTitle: assignedFoodProjectTitle || undefined,
    status: 'pending', // Requires Owner Approval!
    password: pass,
    displayName,
    createdAt: nowIso,
    updatedAt: nowIso
  };

  // Save to Firestore
  try {
    if (!isQuotaExceeded) {
      const accRef = doc(db, 'admin_accounts', email);
      await setDoc(accRef, sanitizeForFirestore(newAccount));
    }
  } catch (err: any) {
    if (err?.code === 'resource-exhausted' || err?.message?.includes('Quota limit exceeded')) {
      notifyQuotaExceeded();
    } else {
      console.warn('Could not save new admin account to Firestore:', err);
    }
  }

  // Save credentials for local fallback
  try {
    localStorage.setItem(`avocean_pwd_${email}`, pass);
  } catch {}

  // Record audit log entry
  const scopeDetail =
    adminCategory === 'fanclub'
      ? `Fan Club Admin (Assigned: ${clubNames.join(', ') || 'Fan Club'})`
      : 'General Admin (Calendar, Career Projects, Messages)';

  await recordAuditLog({
    userEmail: email,
    role: 'admin',
    actionType: 'create_admin',
    details: `New admin request submitted (pending Owner approval): "${displayName}" (${email}) - ${scopeDetail}`
  });

  return { success: true, account: newAccount };
}

/**
 * Approve a pending Admin account (Owner only) with optional category/scope adjustment
 */
export async function approveAdminAccount(
  rawEmail: string,
  ownerEmail: string,
  overrides?: {
    adminCategory?: AdminCategory;
    assignedClubId?: string;
    assignedClubName?: string;
    assignedClubIds?: string[];
    assignedClubNames?: string[];
    assignedFoodProjectId?: string;
    assignedFoodProjectTitle?: string;
  }
): Promise<{ success: boolean; error?: string }> {
  const email = normalizeAccountEmail(rawEmail);
  const nowIso = new Date().toISOString();

  try {
    if (!isQuotaExceeded) {
      const accRef = doc(db, 'admin_accounts', email);
      const updateData: Record<string, any> = {
        status: 'approved',
        approvedAt: nowIso,
        approvedBy: ownerEmail,
        updatedAt: nowIso
      };

      if (overrides) {
        if (overrides.adminCategory !== undefined) updateData.adminCategory = overrides.adminCategory;
        if (overrides.assignedClubId !== undefined) updateData.assignedClubId = overrides.assignedClubId;
        if (overrides.assignedClubName !== undefined) updateData.assignedClubName = overrides.assignedClubName;
        if (overrides.assignedClubIds !== undefined) updateData.assignedClubIds = overrides.assignedClubIds;
        if (overrides.assignedClubNames !== undefined) updateData.assignedClubNames = overrides.assignedClubNames;
        if (overrides.assignedFoodProjectId !== undefined) updateData.assignedFoodProjectId = overrides.assignedFoodProjectId;
        if (overrides.assignedFoodProjectTitle !== undefined) updateData.assignedFoodProjectTitle = overrides.assignedFoodProjectTitle;
      }

      await updateDoc(accRef, updateData);
    }
  } catch (err: any) {
    console.warn('Could not approve admin account in Firestore:', err);
    return { success: false, error: err?.message || 'Could not approve account' };
  }

  await recordAuditLog({
    userEmail: ownerEmail,
    role: 'owner',
    actionType: 'approve_admin',
    details: `Owner approved admin account: ${email}${overrides?.adminCategory ? ` (${overrides.adminCategory})` : ''}`
  });

  return { success: true };
}

/**
 * Update an existing admin's category, assigned fan club or display details (Owner only)
 */
export async function updateAdminAccountScope(
  rawEmail: string,
  ownerEmail: string,
  updates: {
    adminCategory: AdminCategory;
    assignedClubId?: string;
    assignedClubName?: string;
    assignedClubIds?: string[];
    assignedClubNames?: string[];
    assignedFoodProjectId?: string;
    assignedFoodProjectTitle?: string;
    displayName?: string;
  }
): Promise<{ success: boolean; error?: string }> {
  const email = normalizeAccountEmail(rawEmail);
  const nowIso = new Date().toISOString();

  if (email === 'ernestthestan@gmail.com') {
    return { success: false, error: 'Cannot modify scope of the Hub Owner account.' };
  }

  try {
    if (!isQuotaExceeded) {
      const accRef = doc(db, 'admin_accounts', email);
      const updatePayload: Record<string, any> = {
        adminCategory: updates.adminCategory,
        assignedClubId: updates.adminCategory === 'fanclub' ? (updates.assignedClubId || '') : '',
        assignedClubName: updates.adminCategory === 'fanclub' ? (updates.assignedClubName || '') : '',
        assignedClubIds: updates.adminCategory === 'fanclub' ? (updates.assignedClubIds || []) : [],
        assignedClubNames: updates.adminCategory === 'fanclub' ? (updates.assignedClubNames || []) : [],
        assignedFoodProjectId: updates.adminCategory === 'fanclub' ? (updates.assignedFoodProjectId || '') : '',
        assignedFoodProjectTitle: updates.adminCategory === 'fanclub' ? (updates.assignedFoodProjectTitle || '') : '',
        updatedAt: nowIso
      };
      if (updates.displayName) {
        updatePayload.displayName = updates.displayName.trim();
      }

      await updateDoc(accRef, updatePayload);
    }
  } catch (err: any) {
    console.warn('Could not update admin scope in Firestore:', err);
    return { success: false, error: err?.message || 'Could not update admin account scope' };
  }

  await recordAuditLog({
    userEmail: ownerEmail,
    role: 'owner',
    actionType: 'settings_update',
    details: `Owner updated admin scope for ${email}: Category=${updates.adminCategory}, Clubs=${updates.assignedClubNames?.join(', ') || updates.assignedClubName || 'None'}`
  });

  return { success: true };
}

/**
 * Create an admin account directly by the Owner (pre-approved, bypassing registration request)
 */
export async function createAdminAccountDirectly(
  accountData: {
    email: string;
    password: string;
    displayName: string;
    adminCategory: AdminCategory;
    assignedClubId?: string;
    assignedClubName?: string;
    assignedClubIds?: string[];
    assignedClubNames?: string[];
    assignedFoodProjectId?: string;
    assignedFoodProjectTitle?: string;
  },
  ownerEmail: string
): Promise<{ success: boolean; account?: AdminAccount; error?: string }> {
  const email = normalizeAccountEmail(accountData.email);
  const pass = accountData.password.trim();
  const displayName = accountData.displayName.trim() || email.split('@')[0];

  if (!email || !email.includes('@') || !email.includes('.')) {
    return { success: false, error: 'Please enter a valid email address.' };
  }
  if (!pass || pass.length < 6) {
    return { success: false, error: 'Password / passcode must be at least 6 characters.' };
  }
  if (email === 'ernestthestan@gmail.com') {
    return { success: false, error: 'This email is reserved for Hub Owner.' };
  }

  const nowIso = new Date().toISOString();
  const newAccount: AdminAccount = {
    id: email,
    email,
    role: 'admin',
    adminCategory: accountData.adminCategory,
    assignedClubId: accountData.assignedClubId || undefined,
    assignedClubName: accountData.assignedClubName || undefined,
    assignedClubIds: accountData.assignedClubIds && accountData.assignedClubIds.length > 0 ? accountData.assignedClubIds : undefined,
    assignedClubNames: accountData.assignedClubNames && accountData.assignedClubNames.length > 0 ? accountData.assignedClubNames : undefined,
    assignedFoodProjectId: accountData.assignedFoodProjectId || undefined,
    assignedFoodProjectTitle: accountData.assignedFoodProjectTitle || undefined,
    status: 'approved',
    password: pass,
    displayName,
    createdAt: nowIso,
    updatedAt: nowIso,
    approvedAt: nowIso,
    approvedBy: ownerEmail
  };

  try {
    if (!isQuotaExceeded) {
      const accRef = doc(db, 'admin_accounts', email);
      await setDoc(accRef, sanitizeForFirestore(newAccount));
    }
  } catch (err: any) {
    console.warn('Could not save direct admin account:', err);
    return { success: false, error: err?.message || 'Could not save account to Firestore' };
  }

  try {
    localStorage.setItem(`avocean_pwd_${email}`, pass);
  } catch {}

  await recordAuditLog({
    userEmail: ownerEmail,
    role: 'owner',
    actionType: 'create_admin',
    details: `Owner directly created approved admin account: "${displayName}" (${email}) - ${accountData.adminCategory}`
  });

  return { success: true, account: newAccount };
}

/**
 * Reject / Decline a pending Admin account (Owner only)
 */
export async function rejectAdminAccount(
  rawEmail: string,
  ownerEmail: string
): Promise<{ success: boolean; error?: string }> {
  const email = normalizeAccountEmail(rawEmail);
  const nowIso = new Date().toISOString();

  try {
    if (!isQuotaExceeded) {
      const accRef = doc(db, 'admin_accounts', email);
      await updateDoc(accRef, {
        status: 'rejected',
        updatedAt: nowIso
      });
    }
  } catch (err: any) {
    console.warn('Could not reject admin account in Firestore:', err);
    return { success: false, error: err?.message || 'Could not decline request' };
  }

  await recordAuditLog({
    userEmail: ownerEmail,
    role: 'owner',
    actionType: 'reject_admin',
    details: `Owner declined admin request: ${email}`
  });

  return { success: true };
}

/**
 * Delete / Revoke an Admin account (Owner only)
 */
export async function deleteAdminAccount(
  rawEmail: string,
  performedByEmail: string
): Promise<{ success: boolean; error?: string }> {
  const email = normalizeAccountEmail(rawEmail);
  if (email === 'ernestthestan@gmail.com') {
    return { success: false, error: 'Cannot delete the Owner account.' };
  }

  try {
    if (!isQuotaExceeded) {
      await deleteDoc(doc(db, 'admin_accounts', email));
    }
    localStorage.removeItem(`avocean_pwd_${email}`);
  } catch (err) {
    console.warn('Could not delete admin account from Firestore:', err);
  }

  await recordAuditLog({
    userEmail: performedByEmail,
    role: 'owner',
    actionType: 'delete_admin',
    details: `Admin account revoked / deleted: ${email}`
  });

  return { success: true };
}

/**
 * Authenticate against Firestore accounts with fallback to default credentials
 */
export async function authenticateUserAccount(
  rawEmail: string,
  rawPass: string
): Promise<{ success: boolean; account?: AdminAccount; error?: string }> {
  const email = normalizeAccountEmail(rawEmail);
  const pass = rawPass.trim();

  if (!email) {
    return { success: false, error: 'Please enter your email address.' };
  }
  if (!pass) {
    return { success: false, error: 'Please enter your password / passcode.' };
  }

  // 1. Try checking Firestore
  try {
    if (!isQuotaExceeded) {
      const accRef = doc(db, 'admin_accounts', email);
      const snap = await getDoc(accRef);
      if (snap.exists()) {
        const data = snap.data() as AdminAccount;
        if (data.password === pass) {
          // Check approval status for non-owner accounts
          if (data.role !== 'owner') {
            const status = data.status || 'approved'; // legacy accounts without status are approved
            if (status === 'pending') {
              return {
                success: false,
                error: '⏳ Your admin account request is pending Owner approval. The Hub Owner (Ernest) will review and approve your account before you can log in.'
              };
            }
            if (status === 'rejected') {
              return {
                success: false,
                error: '❌ Your admin request was declined by the Hub Owner.'
              };
            }
          }

          // Update lastLoginAt
          const nowIso = new Date().toISOString();
          updateDoc(accRef, { lastLoginAt: nowIso }).catch(() => {});
          const updatedAcc = { ...data, lastLoginAt: nowIso };
          // Cache locally
          try {
            localStorage.setItem('avocean_current_account', JSON.stringify(updatedAcc));
          } catch {}
          return { success: true, account: updatedAcc };
        } else {
          return { success: false, error: 'Incorrect password for this account.' };
        }
      }
    }
  } catch (err: any) {
    console.warn('Firestore account lookup error:', err);
  }

  // 2. Check defaults / local storage fallback
  const fallback = DEFAULT_ACCOUNTS[email];
  if (fallback) {
    // Check if user changed password locally
    let storedPass = fallback.password;
    try {
      const localChanged = localStorage.getItem(`avocean_pwd_${email}`);
      if (localChanged) storedPass = localChanged;
    } catch {}

    if (pass === storedPass) {
      const account: AdminAccount = {
        ...fallback,
        password: pass,
        lastLoginAt: new Date().toISOString()
      };
      try {
        if (!isQuotaExceeded) {
          await setDoc(doc(db, 'admin_accounts', email), sanitizeForFirestore(account), { merge: true });
        }
      } catch {}
      return { success: true, account };
    } else {
      return { success: false, error: 'Incorrect password for Owner account.' };
    }
  }

  // Convenience alias for Owner input (allows typing 'owner' or 'ernest' without exposing email)
  if (email === 'owner' || email === 'ernest' || email === 'ernestthestan') {
    return authenticateUserAccount('ernestthestan@gmail.com', pass);
  }

  return {
    success: false,
    error: 'No account found with this email. If you are an admin, click "Create Admin Account" below to register with your email and passcode.'
  };
}

/**
 * Update an account's password in Firestore
 */
export async function updateAdminAccountPassword(
  rawEmail: string,
  currentPassword: string,
  newPassword: string
): Promise<{ success: boolean; error?: string }> {
  const email = normalizeAccountEmail(rawEmail);
  const curPass = currentPassword.trim();
  const newPass = newPassword.trim();

  if (!newPass || newPass.length < 6) {
    return { success: false, error: 'New password must be at least 6 characters long.' };
  }

  // Authenticate first
  const authRes = await authenticateUserAccount(email, curPass);
  if (!authRes.success || !authRes.account) {
    return { success: false, error: authRes.error || 'Current password is incorrect.' };
  }

  const nowIso = new Date().toISOString();
  try {
    if (!isQuotaExceeded) {
      const accRef = doc(db, 'admin_accounts', email);
      await setDoc(
        accRef,
        {
          password: newPass,
          updatedAt: nowIso
        },
        { merge: true }
      );
    }
  } catch (err) {
    console.warn('Could not update password in Firestore:', err);
  }

  try {
    localStorage.setItem(`avocean_pwd_${email}`, newPass);
  } catch {}

  // Record audit log
  await recordAuditLog({
    userEmail: email,
    role: authRes.account.role,
    actionType: 'password_changed',
    details: `Password changed for account ${email}`
  });

  return { success: true };
}

/**
 * Real-time listener for registered admin accounts
 */
export function subscribeToAdminAccounts(onUpdate: (accounts: AdminAccount[]) => void) {
  if (isQuotaExceeded) {
    onUpdate(Object.values(DEFAULT_ACCOUNTS));
    return () => {};
  }

  const accCol = collection(db, 'admin_accounts');
  const unsubscribe = onSnapshot(
    accCol,
    (snapshot) => {
      const accounts: AdminAccount[] = [];
      snapshot.forEach((d) => {
        const data = d.data() as AdminAccount;
        if (data.email !== 'admin@avocean.hub') {
          accounts.push(data);
        }
      });
      onUpdate(accounts);
    },
    (err: any) => {
      console.warn('Admin accounts listener error:', err);
      onUpdate(Object.values(DEFAULT_ACCOUNTS));
    }
  );

  return unsubscribe;
}

/**
 * 8. LOGIN & ACTIVITY AUDIT HISTORY
 * Stored in Firestore collection 'audit_history'
 */
export interface AuditLogEntry {
  id: string;
  timestamp: string; // ISO string
  userEmail: string;
  role: 'owner' | 'admin';
  actionType:
    | 'login'
    | 'login_failed'
    | 'logout'
    | 'password_changed'
    | 'create_event'
    | 'edit_event'
    | 'delete_event'
    | 'update_settings'
    | 'create_fan_club'
    | 'edit_fan_club'
    | 'delete_fan_club'
    | 'create_food_project'
    | 'edit_food_project'
    | 'delete_food_project'
    | string;
  details: string;
  deviceInfo?: string;
}

export function detectDeviceInfo(): string {
  if (typeof navigator === 'undefined') return 'Web Browser';
  const ua = navigator.userAgent;
  let device = 'Desktop';
  if (/mobile|android|iphone|ipad/i.test(ua)) {
    device = 'Mobile Device';
  }
  let browser = 'Browser';
  if (ua.includes('Chrome')) browser = 'Chrome';
  else if (ua.includes('Safari')) browser = 'Safari';
  else if (ua.includes('Firefox')) browser = 'Firefox';
  else if (ua.includes('Edge')) browser = 'Edge';

  return `${device} (${browser})`;
}

/**
 * Record an audit log entry in Firestore and local storage
 */
export async function recordAuditLog(
  entry: Omit<AuditLogEntry, 'id' | 'timestamp'> & { id?: string; timestamp?: string }
): Promise<void> {
  const id = entry.id || `audit-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const timestamp = entry.timestamp || new Date().toISOString();
  const deviceInfo = entry.deviceInfo || detectDeviceInfo();

  const fullEntry: AuditLogEntry = {
    id,
    timestamp,
    userEmail: entry.userEmail,
    role: entry.role,
    actionType: entry.actionType,
    details: entry.details,
    deviceInfo
  };

  // Cache locally
  try {
    const raw = localStorage.getItem('avocean_audit_logs_v1');
    const existing: AuditLogEntry[] = raw ? JSON.parse(raw) : [];
    const updated = [fullEntry, ...existing.filter((e) => e.id !== id)].slice(0, 100);
    localStorage.setItem('avocean_audit_logs_v1', JSON.stringify(updated));
  } catch {}

  // Write to Firestore
  if (!isQuotaExceeded) {
    try {
      const logRef = doc(db, 'audit_history', id);
      await setDoc(logRef, sanitizeForFirestore(fullEntry));
    } catch (err: any) {
      if (err?.code === 'resource-exhausted' || err?.message?.includes('Quota limit exceeded')) {
        notifyQuotaExceeded();
      } else {
        console.warn('Could not save audit log:', err);
      }
    }
  }
}

/**
 * Real-time listener for audit history
 */
export function subscribeToAuditHistory(onUpdate: (logs: AuditLogEntry[]) => void) {
  // Initial local delivery
  try {
    const raw = localStorage.getItem('avocean_audit_logs_v1');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        onUpdate(parsed);
      }
    }
  } catch {}

  if (isQuotaExceeded) {
    return () => {};
  }

  const logsCol = collection(db, 'audit_history');
  const unsubscribe = onSnapshot(
    logsCol,
    (snapshot) => {
      const logs: AuditLogEntry[] = [];
      snapshot.forEach((d) => {
        logs.push(d.data() as AuditLogEntry);
      });
      // Sort newest first
      logs.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
      onUpdate(logs);
      try {
        localStorage.setItem('avocean_audit_logs_v1', JSON.stringify(logs.slice(0, 100)));
      } catch {}
    },
    (err: any) => {
      if (err?.code === 'resource-exhausted' || err?.message?.includes('Quota limit exceeded')) {
        notifyQuotaExceeded();
      } else {
        console.warn('Audit history listener error:', err);
      }
    }
  );

  return unsubscribe;
}

/**
 * ==============================================================
 * CAREER PROJECTS (SHOWS, MOVIES, MUSIC VIDEOS, PARTNER & OWNED BRANDS)
 * ==============================================================
 */

/**
 * Real-time listener for Jimmy, Sea & Avocean Career Projects
 */
export function subscribeToCareerProjects(
  initialSampleProjects: CareerProject[],
  onUpdate: (projects: CareerProject[]) => void
) {
  const projectsCol = collection(db, 'career_projects');

  const unsubscribe = onSnapshot(
    projectsCol,
    (snapshot) => {
      const loaded: CareerProject[] = [];
      snapshot.forEach((d) => {
        const raw = d.data() as CareerProject;
        if (raw && raw.title) {
          const data: CareerProject = { ...raw, id: d.id };
          const isBrand = data.category === 'owned_brands' || data.category === 'partner_brands';
          if (!isBrand) {
            const catalogMatch = findCatalogProjectMatch(data);
            const rawMedia = Array.isArray(data.mediaPhotos) ? data.mediaPhotos : [];
            const cleanedMedia = rawMedia.filter(
              (u) => !isOldFillerPhotoUrl(u) && !(catalogMatch && isLandscapeTrailerThumbUrl(u))
            );
            const needsCatalogPoster =
              Boolean(catalogMatch) &&
              (isOldFillerPhotoUrl(data.imageUrl) || isLandscapeTrailerThumbUrl(data.imageUrl));

            if (needsCatalogPoster && catalogMatch) {
              data.imageUrl = catalogMatch.imageUrl;
              data.mediaPhotos =
                cleanedMedia.length > 0 ? cleanedMedia : catalogMatch.mediaPhotos || [catalogMatch.imageUrl];
            } else if (isOldFillerPhotoUrl(data.imageUrl) || cleanedMedia.length !== rawMedia.length) {
              data.mediaPhotos = cleanedMedia;
              data.imageUrl = isOldFillerPhotoUrl(data.imageUrl)
                ? cleanedMedia[0] || ''
                : data.imageUrl;
            }

            if (catalogMatch) {
              if (!data.director?.trim() && catalogMatch.director) {
                data.director = catalogMatch.director;
              }
              if (!data.episodeCount?.trim() && catalogMatch.episodeCount) {
                data.episodeCount = catalogMatch.episodeCount;
              }
              if (
                isBareYearString(data.year) &&
                catalogMatch.year &&
                !isBareYearString(catalogMatch.year)
              ) {
                data.year = catalogMatch.year;
              }
              if (!data.description?.trim() && catalogMatch.description) {
                data.description = catalogMatch.description;
              }
            } else {
              const coreFallback = findCoreShowMetadataFallback(data);
              if (coreFallback) {
                if (!data.director?.trim() && coreFallback.director) {
                  data.director = coreFallback.director;
                }
                if (!data.episodeCount?.trim() && coreFallback.episodeCount) {
                  data.episodeCount = coreFallback.episodeCount;
                }
                if (isBareYearString(data.year) && coreFallback.year) {
                  data.year = coreFallback.year;
                }
              }
            }
          }
          loaded.push(data);
        }
      });

      // Sort newest first chronologically (e.g. My Magic Prophecy on left, Vice Versa on right)
      loaded.sort((a, b) => getProjectChronologicalScore(b) - getProjectChronologicalScore(a));

      // Broadcast all live projects directly from Firestore
      onUpdate(loaded);
    },
    (err: any) => {
      console.warn('Career projects listener error:', err);
      if (err?.code === 'resource-exhausted' || err?.message?.includes('Quota limit exceeded')) {
        notifyQuotaExceeded();
      }
    }
  );

  return unsubscribe;
}

/**
 * Save / Update a Career Project in Firestore
 */
export async function saveCareerProjectToFirestore(project: CareerProject): Promise<void> {
  try {
    if (!isQuotaExceeded) {
      await setDoc(doc(db, 'settings', 'projects_meta'), { initialized: true }, { merge: true });
      await setDoc(doc(db, 'career_projects', project.id), sanitizeForFirestore(project));
    }
  } catch (err: any) {
    if (err?.code === 'resource-exhausted' || err?.message?.includes('Quota limit exceeded')) {
      notifyQuotaExceeded();
    } else {
      console.warn('Could not save career project to Firestore:', err);
    }
  }
}

/**
 * Delete a Career Project from Firestore
 */
export async function deleteCareerProjectFromFirestore(projectId: string): Promise<void> {
  try {
    if (!isQuotaExceeded) {
      await deleteDoc(doc(db, 'career_projects', projectId));
    }
  } catch (err: any) {
    if (err?.code === 'resource-exhausted' || err?.message?.includes('Quota limit exceeded')) {
      notifyQuotaExceeded();
    } else {
      console.warn('Could not delete career project from Firestore:', err);
    }
  }
}

let catalogSyncInFlightOrDone = false;

const normalizeTitleForSync = (title?: string): string =>
  (title || '').toLowerCase().replace(/[^a-z0-9]/g, '');

const isBareYearString = (value?: string): boolean => {
  if (!value || !value.trim()) return true;
  return /^\d{4}(\s*[–-]\s*\d{4})?$/.test(value.trim());
};

/**
 * One-time automatic sync & full-metadata upgrade for Sea Tawinan & Jimmy Jitaraphol's
 * shows & guest appearances. Guarded by Firestore sentinel `settings/mdl_jimmysea_catalog_v4`
 * so it runs ONCE, upgrades portrait posters, exact On-Air Periods, Directors, Episode Counts,
 * and full official synopses, strips MyDramaList website URLs, and never resurrects deleted shows.
 */
export async function syncJimmySeaCatalogOnce(catalogProjects: CareerProject[]): Promise<number> {
  if (catalogSyncInFlightOrDone || isQuotaExceeded) return 0;
  catalogSyncInFlightOrDone = true;

  try {
    const sentinelV4Ref = doc(db, 'settings', 'mdl_jimmysea_catalog_v4');
    const sentinelV4Snap = await getDoc(sentinelV4Ref);
    if (sentinelV4Snap.exists() && sentinelV4Snap.data()?.synced === true) {
      return 0;
    }

    // Check if v2 or v3 already seeded missing items previously; if so, NEVER re-add shows the user deleted!
    const [sentinelV2Snap, sentinelV3Snap] = await Promise.all([
      getDoc(doc(db, 'settings', 'mdl_jimmysea_catalog_v2')).catch(() => null),
      getDoc(doc(db, 'settings', 'mdl_jimmysea_catalog_v3')).catch(() => null)
    ]);
    const alreadySeededEarlier = Boolean(
      (sentinelV2Snap?.exists() && sentinelV2Snap.data()?.synced === true) ||
        (sentinelV3Snap?.exists() && sentinelV3Snap.data()?.synced === true)
    );

    const existingSnap = await getDocs(collection(db, 'career_projects'));
    const byId = new Map<string, { docId: string; data: CareerProject }>();
    const byTitle = new Map<string, { docId: string; data: CareerProject }>();

    existingSnap.forEach((d) => {
      const data = { ...(d.data() as CareerProject), id: d.id };
      byId.set(d.id, { docId: d.id, data });
      const titleKey = normalizeTitleForSync(data.title);
      if (titleKey) byTitle.set(titleKey, { docId: d.id, data });
      const engKey = normalizeTitleForSync(data.englishTitle);
      if (engKey) byTitle.set(engKey, { docId: d.id, data });
    });

    const nowIso = new Date().toISOString();
    const writeTasks: Array<Promise<void>> = [];
    const upgradedDocIds = new Set<string>();

    for (const item of catalogProjects) {
      const match =
        byId.get(item.id) ||
        byTitle.get(normalizeTitleForSync(item.title)) ||
        byTitle.get(normalizeTitleForSync(item.englishTitle));

      if (!match) {
        if (!alreadySeededEarlier) {
          const cleanNew = sanitizeForFirestore({
            ...item,
            updatedAt: nowIso
          });
          writeTasks.push(setDoc(doc(db, 'career_projects', item.id), cleanNew));
        }
      } else {
        const existing = match.data;
        const rawMedia = Array.isArray(existing.mediaPhotos) ? existing.mediaPhotos : [];
        const hasFillerOrLandscapeImg =
          isOldFillerPhotoUrl(existing.imageUrl) ||
          isLandscapeTrailerThumbUrl(existing.imageUrl) ||
          rawMedia.some((u) => isOldFillerPhotoUrl(u) || isLandscapeTrailerThumbUrl(u));
        const hasMdlWebsite =
          typeof existing.officialWebsiteUrl === 'string' &&
          existing.officialWebsiteUrl.toLowerCase().includes('mydramalist.com');
        const hasMdlWatchLink =
          Array.isArray(existing.watchLinks) &&
          existing.watchLinks.some(
            (w) =>
              (w.url || '').toLowerCase().includes('mydramalist.com') ||
              (w.platform || '').toLowerCase().includes('mydramalist')
          );
        const isLegacyMdlDoc = match.docId.startsWith('proj-mdl-sea-');
        const isCatalogDoc = match.docId.startsWith('proj-mdl-');

        const needsDirector = Boolean(item.director) && !existing.director?.trim();
        const needsEpisodeCount = Boolean(item.episodeCount) && !existing.episodeCount?.trim();
        const needsOnAirPeriod =
          Boolean(item.year) && !isBareYearString(item.year) && isBareYearString(existing.year);
        const needsRichDescription =
          Boolean(item.description) &&
          (!existing.description?.trim() ||
            (isCatalogDoc &&
              existing.description.trim().length < item.description.trim().length));

        if (
          hasFillerOrLandscapeImg ||
          hasMdlWebsite ||
          hasMdlWatchLink ||
          needsDirector ||
          needsEpisodeCount ||
          needsOnAirPeriod ||
          needsRichDescription
        ) {
          const filteredWatchLinks = (existing.watchLinks || []).filter(
            (w) =>
              !(w.url || '').toLowerCase().includes('mydramalist.com') &&
              !(w.platform || '').toLowerCase().includes('mydramalist')
          );
          const nextWatchLinks =
            filteredWatchLinks.length > 0 ? filteredWatchLinks : item.watchLinks || [];
          const keptCustomPhotos = rawMedia.filter(
            (u) => !isOldFillerPhotoUrl(u) && !isLandscapeTrailerThumbUrl(u)
          );
          const primaryNeedsPortrait =
            isOldFillerPhotoUrl(existing.imageUrl) || isLandscapeTrailerThumbUrl(existing.imageUrl);
          const nextImageUrl = primaryNeedsPortrait ? item.imageUrl : existing.imageUrl;
          const nextMediaPhotos =
            keptCustomPhotos.length > 0
              ? keptCustomPhotos
              : item.mediaPhotos || (item.imageUrl ? [item.imageUrl] : []);

          const upgraded: CareerProject = {
            ...existing,
            id: match.docId,
            imageUrl: nextImageUrl,
            mediaPhotos: nextMediaPhotos,
            officialWebsiteUrl: hasMdlWebsite ? '' : existing.officialWebsiteUrl,
            watchLinks: nextWatchLinks,
            ...(needsDirector && item.director ? { director: item.director } : {}),
            ...(needsEpisodeCount && item.episodeCount ? { episodeCount: item.episodeCount } : {}),
            ...(needsOnAirPeriod && item.year ? { year: item.year } : {}),
            ...(needsRichDescription && item.description ? { description: item.description } : {}),
            ...(isLegacyMdlDoc && item.artist === 'jimmysea'
              ? {
                  artist: 'jimmysea',
                  role: item.role,
                  jimmyRole: item.jimmyRole,
                  seaRole: item.seaRole,
                  description: item.description,
                  highlight: item.highlight
                }
              : {}),
            updatedAt: nowIso
          };
          upgradedDocIds.add(match.docId);
          writeTasks.push(
            setDoc(doc(db, 'career_projects', match.docId), sanitizeForFirestore(upgraded), {
              merge: true
            })
          );
        }
      }
    }

    // Also fill missing On-Air Period, Director, or Episode Count on existing core JimmySea dramas
    existingSnap.forEach((d) => {
      if (upgradedDocIds.has(d.id)) return;
      const data = { ...(d.data() as CareerProject), id: d.id };
      if (data.category === 'owned_brands' || data.category === 'partner_brands') return;
      const coreFallback = findCoreShowMetadataFallback(data);
      if (!coreFallback) return;

      const patch: Partial<CareerProject> = {};
      if (!data.director?.trim() && coreFallback.director) {
        patch.director = coreFallback.director;
      }
      if (!data.episodeCount?.trim() && coreFallback.episodeCount) {
        patch.episodeCount = coreFallback.episodeCount;
      }
      if (isBareYearString(data.year) && coreFallback.year) {
        patch.year = coreFallback.year;
      }

      if (Object.keys(patch).length > 0) {
        writeTasks.push(
          setDoc(
            doc(db, 'career_projects', d.id),
            sanitizeForFirestore({ ...patch, updatedAt: nowIso }),
            { merge: true }
          )
        );
      }
    });

    if (writeTasks.length > 0) {
      await Promise.all(writeTasks);
    }

    await setDoc(
      sentinelV4Ref,
      {
        synced: true,
        version: 4,
        changedCount: writeTasks.length,
        updatedAt: nowIso
      },
      { merge: true }
    );

    return writeTasks.length;
  } catch (err: any) {
    catalogSyncInFlightOrDone = false;
    if (err?.code === 'resource-exhausted' || err?.message?.includes('Quota limit exceeded')) {
      notifyQuotaExceeded();
    } else {
      console.warn('Could not run one-time JimmySea metadata catalog sync:', err);
    }
    return 0;
  }
}

let musicCatalogSyncInFlightOrDone = false;

const normalizeMusicKey = (text?: string): string =>
  (text || '').toLowerCase().replace(/[^a-z0-9\u0E00-\u0E7F]/g, '');

/**
 * One-time automatic cloud sync for Jimmy Jitaraphol, Sea Tawinan, JimmySea & Avocean's
 * official Music Videos & Singles. Guarded by Firestore sentinel `settings/jimmysea_music_catalog_v1`
 * so it runs ONCE, skips any song already in Firestore, upgrades filler/landscape thumbnails on
 * existing music video matches, and never resurrects songs the user later deletes.
 */
export async function syncJimmySeaMusicCatalogOnce(musicProjects: CareerProject[]): Promise<number> {
  if (musicCatalogSyncInFlightOrDone || isQuotaExceeded) return 0;
  musicCatalogSyncInFlightOrDone = true;

  try {
    const sentinelRef = doc(db, 'settings', 'jimmysea_music_catalog_v1');
    const sentinelSnap = await getDoc(sentinelRef);
    if (sentinelSnap.exists() && sentinelSnap.data()?.synced === true) {
      return 0;
    }

    const existingSnap = await getDocs(collection(db, 'career_projects'));
    const byId = new Map<string, { docId: string; data: CareerProject }>();
    const musicByLatinTitle = new Map<string, { docId: string; data: CareerProject }>();
    const musicByFullKey = new Map<string, { docId: string; data: CareerProject }>();

    existingSnap.forEach((d) => {
      const data = { ...(d.data() as CareerProject), id: d.id };
      byId.set(d.id, { docId: d.id, data });
      if (data.category === 'music_videos') {
        [data.title, data.englishTitle, data.thaiTitle].forEach((t) => {
          const latin = normalizeTitleForSync(t);
          if (latin && latin.length >= 4) musicByLatinTitle.set(latin, { docId: d.id, data });
          const full = normalizeMusicKey(t);
          if (full && full.length >= 4) musicByFullKey.set(full, { docId: d.id, data });
        });
      }
    });

    const nowIso = new Date().toISOString();
    const writeTasks: Array<Promise<void>> = [];

    for (const item of musicProjects) {
      const latinCandidates = [item.title, item.englishTitle]
        .map((t) => normalizeTitleForSync(t))
        .filter((k) => k.length >= 4);
      const fullCandidates = [item.title, item.englishTitle, item.thaiTitle]
        .map((t) => normalizeMusicKey(t))
        .filter((k) => k.length >= 4);

      const match =
        byId.get(item.id) ||
        latinCandidates.map((k) => musicByLatinTitle.get(k)).find(Boolean) ||
        fullCandidates.map((k) => musicByFullKey.get(k)).find(Boolean);

      if (!match) {
        writeTasks.push(
          setDoc(
            doc(db, 'career_projects', item.id),
            sanitizeForFirestore({ ...item, updatedAt: nowIso })
          )
        );
      } else {
        const existing = match.data;
        const rawMedia = Array.isArray(existing.mediaPhotos) ? existing.mediaPhotos : [];
        const needsCoverUpgrade =
          isOldFillerPhotoUrl(existing.imageUrl) || isLandscapeTrailerThumbUrl(existing.imageUrl);
        const needsWatchLinks = !Array.isArray(existing.watchLinks) || existing.watchLinks.length === 0;
        const needsReleaseDate = !existing.year?.trim() || isBareYearString(existing.year);

        if (needsCoverUpgrade || needsWatchLinks || needsReleaseDate) {
          const keptPhotos = rawMedia.filter(
            (u) => !isOldFillerPhotoUrl(u) && !isLandscapeTrailerThumbUrl(u)
          );
          const patch: Partial<CareerProject> = {
            ...(needsCoverUpgrade
              ? {
                  imageUrl: item.imageUrl,
                  mediaPhotos: keptPhotos.length > 0 ? keptPhotos : item.mediaPhotos
                }
              : {}),
            ...(needsWatchLinks && item.watchLinks ? { watchLinks: item.watchLinks } : {}),
            ...(needsReleaseDate ? { year: item.year, releaseDate: item.releaseDate } : {}),
            updatedAt: nowIso
          };
          writeTasks.push(
            setDoc(doc(db, 'career_projects', match.docId), sanitizeForFirestore(patch), {
              merge: true
            })
          );
        }
      }
    }

    if (writeTasks.length > 0) {
      await Promise.all(writeTasks);
    }

    await setDoc(
      sentinelRef,
      {
        synced: true,
        version: 1,
        changedCount: writeTasks.length,
        updatedAt: nowIso
      },
      { merge: true }
    );

    return writeTasks.length;
  } catch (err: any) {
    musicCatalogSyncInFlightOrDone = false;
    if (err?.code === 'resource-exhausted' || err?.message?.includes('Quota limit exceeded')) {
      notifyQuotaExceeded();
    } else {
      console.warn('Could not run one-time JimmySea music catalog sync:', err);
    }
    return 0;
  }
}

/**
 * ==============================================================
 * ACTOR & DUO PROFILES (JIMMY, AVOCEAN, SEA)
 * ==============================================================
 */

type ActorProfileKey = 'jimmy' | 'avocean' | 'sea';
const ACTOR_PROFILE_KEYS: ActorProfileKey[] = ['jimmy', 'avocean', 'sea'];

function normalizeLoadedActorProfile(
  key: ActorProfileKey,
  cloudProfile: ActorProfile | null | undefined,
  fallbackProfile: ActorProfile
): ActorProfile {
  if (!cloudProfile) {
    const cleanFallback: ActorProfile = { ...fallbackProfile, id: key };
    delete (cleanFallback as any).myDramaListUrl;
    return cleanFallback;
  }

  const normalized: ActorProfile = {
    ...cloudProfile,
    id: key,
    name: cloudProfile.name !== undefined ? cloudProfile.name : fallbackProfile.name,
    roleTitle: cloudProfile.roleTitle !== undefined ? cloudProfile.roleTitle : fallbackProfile.roleTitle,
    bio: cloudProfile.bio !== undefined ? cloudProfile.bio : fallbackProfile.bio,
    avatarUrl:
      cloudProfile.avatarUrl !== undefined
        ? cloudProfile.avatarUrl
        : Array.isArray(cloudProfile.avatarPhotos)
          ? cloudProfile.avatarPhotos[0] || ''
          : fallbackProfile.avatarUrl
  };

  // Backfill Avocean's parents only for legacy docs that predate the parents field
  if (key === 'avocean' && !('parents' in cloudProfile)) {
    normalized.parents = cloudProfile.spouse ?? '';
  }

  delete (normalized as any).myDramaListUrl;
  return normalized;
}

export function subscribeToActorProfiles(
  initialProfiles: Record<ActorProfileKey, ActorProfile>,
  onUpdate: (profiles: Record<ActorProfileKey, ActorProfile>) => void
) {
  let legacyData: Partial<Record<ActorProfileKey, ActorProfile>> | null = null;
  const perActorData: Partial<Record<ActorProfileKey, ActorProfile | null>> = {};
  const ready: Record<'legacy' | ActorProfileKey, boolean> = {
    legacy: false,
    jimmy: false,
    avocean: false,
    sea: false
  };

  const emitIfReady = () => {
    if (!ready.legacy || !ready.jimmy || !ready.avocean || !ready.sea) return;
    const resolved: Record<ActorProfileKey, ActorProfile> = {
      jimmy: normalizeLoadedActorProfile(
        'jimmy',
        perActorData.jimmy ?? legacyData?.jimmy,
        initialProfiles.jimmy
      ),
      avocean: normalizeLoadedActorProfile(
        'avocean',
        perActorData.avocean ?? legacyData?.avocean,
        initialProfiles.avocean
      ),
      sea: normalizeLoadedActorProfile(
        'sea',
        perActorData.sea ?? legacyData?.sea,
        initialProfiles.sea
      )
    };
    onUpdate(resolved);
  };

  const handleListenerError = (err: any) => {
    console.warn('Actor profiles listener error:', err);
    if (err?.code === 'resource-exhausted' || err?.message?.includes('Quota limit exceeded')) {
      notifyQuotaExceeded();
    }
  };

  const unsubscribers: Array<() => void> = [];

  // 1. Legacy combined document (read-only fallback for profiles not yet saved individually)
  unsubscribers.push(
    onSnapshot(
      doc(db, 'settings', 'actor_profiles'),
      (snap) => {
        legacyData = snap.exists()
          ? (snap.data() as Partial<Record<ActorProfileKey, ActorProfile>>)
          : null;
        ready.legacy = true;
        emitIfReady();
      },
      (err) => {
        ready.legacy = true;
        handleListenerError(err);
        emitIfReady();
      }
    )
  );

  // 2. Dedicated per-actor documents (each gets its own full 1 MB Firestore budget and clean overwrite semantics)
  ACTOR_PROFILE_KEYS.forEach((key) => {
    unsubscribers.push(
      onSnapshot(
        doc(db, 'settings', `actor_profile_${key}`),
        (snap) => {
          perActorData[key] = snap.exists() ? (snap.data() as ActorProfile) : null;
          ready[key] = true;
          emitIfReady();
        },
        (err) => {
          ready[key] = true;
          handleListenerError(err);
          emitIfReady();
        }
      )
    );
  });

  return () => {
    unsubscribers.forEach((unsub) => unsub());
  };
}

export async function saveActorProfilesToFirestore(
  profiles: Record<ActorProfileKey, ActorProfile>,
  updatedActorId?: ActorProfileKey
): Promise<void> {
  if (isQuotaExceeded) {
    throw new Error('Cloud storage daily limit reached. Changes could not be saved right now.');
  }

  const keysToSave: ActorProfileKey[] = updatedActorId ? [updatedActorId] : ACTOR_PROFILE_KEYS;

  try {
    await Promise.all(
      keysToSave.map(async (key) => {
        const cleanProfile = sanitizeForFirestore({
          ...profiles[key],
          id: key
        });
        delete (cleanProfile as any).myDramaListUrl;

        const approxBytes = new TextEncoder().encode(JSON.stringify(cleanProfile)).length;
        if (approxBytes > 980_000) {
          throw new Error(
            'Profile images are too large to save (exceeds 1 MB). Please remove a photo or use image URLs.'
          );
        }

        // Full document replace (no merge) so cleared optional fields stay cleared
        await setDoc(doc(db, 'settings', `actor_profile_${key}`), cleanProfile);
      })
    );
  } catch (err: any) {
    if (err?.code === 'resource-exhausted' || err?.message?.includes('Quota limit exceeded')) {
      notifyQuotaExceeded();
    }
    console.warn('Could not save actor profiles to Firestore:', err);
    throw err;
  }
}




