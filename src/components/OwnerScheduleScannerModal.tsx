import React, { useState, useMemo } from 'react';
import {
  X,
  Radar,
  Crown,
  Sparkles,
  CheckCircle2,
  Pencil,
  Trash2,
  ExternalLink,
  Calendar,
  Clock,
  MapPin,
  AlertTriangle,
  Globe,
  RefreshCw,
  CheckCheck,
  Search,
  Images,
  MessageSquarePlus,
  Link2,
  Plus,
  Ticket,
  ShoppingBag,
  Trophy,
  Eye,
  EyeOff,
  Tv
} from 'lucide-react';
import type { ScheduleEvent } from '../App';

export interface ScannedSubPeriod {
  startDate?: string;
  startTime?: string;
  endDate?: string;
  endTime?: string;
  url?: string;
  notes?: string;
}

export interface ScannedWinnerPeriod {
  date?: string;
  time?: string;
  url?: string;
  notes?: string;
}

export interface ScannedScheduleCandidate {
  id: string;
  title: string;
  date: string;
  endDate?: string;
  isAllDay?: boolean;
  time?: string;
  endTime?: string;
  timezone?: string;
  location?: string;
  locationUrl?: string;
  watchPlatforms?: Array<{
    id: string;
    name: string;
    platform: string;
    url: string;
  }>;
  members: string[];
  category: string;
  description?: string;
  hashtags?: string;
  link?: string;
  threadLinks?: string[];
  threadUpdates?: string[];
  posterUrls?: string[];
  registration?: ScannedSubPeriod;
  purchasing?: ScannedSubPeriod;
  winnerAnnouncement?: ScannedWinnerPeriod;
  sourceName?: string;
  confidence: 'high' | 'medium';
  isPossibleDuplicate?: boolean;
  matchedExistingTitle?: string;
}

export interface GroundingSourceItem {
  title: string;
  uri: string;
}

interface OwnerScheduleScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  ownerEmail: string;
  ownerPassword?: string;
  currentMonthDate: Date;
  existingEvents: ScheduleEvent[];
  onApproveCandidate: (candidate: ScannedScheduleCandidate) => Promise<boolean>;
  onEditCandidate: (candidate: ScannedScheduleCandidate) => void;
}

type FocusMemberOption = 'all' | 'jimmy' | 'sea' | 'avocean';
type WindowModeOption = 'upcoming_60' | 'selected_month';
type ScanModeTab = 'web_scan' | 'direct_links';

const MEMBER_LABELS: Record<string, { label: string; badgeClass: string }> = {
  jimmy: {
    label: '🥑 Jimmy',
    badgeClass:
      'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  },
  sea: {
    label: '🌊 Sea',
    badgeClass:
      'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800',
  },
  avocean: {
    label: '💚 Avocean',
    badgeClass:
      'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border-teal-200 dark:border-teal-800',
  },
};

function formatDisplayDate(dateStr: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function isSafeHttpUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function parseUrlsFromText(raw: string): string[] {
  const matches = raw.match(/https?:\/\/[^\s,]+/gi) || [];
  const cleaned: string[] = [];
  for (const m of matches) {
    const trimmed = m.replace(/[)>.,;]+$/, '').trim();
    if (isSafeHttpUrl(trimmed) && !cleaned.includes(trimmed) && cleaned.length < 8) {
      cleaned.push(trimmed);
    }
  }
  return cleaned;
}

export const OwnerScheduleScannerModal: React.FC<OwnerScheduleScannerModalProps> = ({
  isOpen,
  onClose,
  ownerEmail,
  ownerPassword,
  currentMonthDate,
  existingEvents,
  onApproveCandidate,
  onEditCandidate,
}) => {
  const [scanMode, setScanMode] = useState<ScanModeTab>('web_scan');
  const [focusMember, setFocusMember] = useState<FocusMemberOption>('all');
  const [windowMode, setWindowMode] = useState<WindowModeOption>('upcoming_60');
  const [customTopic, setCustomTopic] = useState('');
  const [sourceLinksInput, setSourceLinksInput] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState('');
  const [hasScanned, setHasScanned] = useState(false);
  const [scanNote, setScanNote] = useState('');
  const [windowLabel, setWindowLabel] = useState('');
  const [scannedAt, setScannedAt] = useState('');
  const [candidates, setCandidates] = useState<ScannedScheduleCandidate[]>([]);
  const [groundingSources, setGroundingSources] = useState<GroundingSourceItem[]>([]);
  const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [isApprovingAll, setIsApprovingAll] = useState(false);
  const [dismissedIds, setDismissedIds] = useState<Record<string, boolean>>({});
  const [showDuplicates, setShowDuplicates] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [previewPhotoUrl, setPreviewPhotoUrl] = useState<string | null>(null);
  const [photoAddOpenForId, setPhotoAddOpenForId] = useState<string | null>(null);
  const [photoAddInput, setPhotoAddInput] = useState('');

  const targetMonthKey = useMemo(() => {
    const y = currentMonthDate.getFullYear();
    const m = String(currentMonthDate.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  }, [currentMonthDate]);

  const targetMonthLabel = useMemo(() => {
    return currentMonthDate.toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });
  }, [currentMonthDate]);

  const parsedSourceUrls = useMemo(
    () => parseUrlsFromText(sourceLinksInput),
    [sourceLinksInput]
  );

  const activeCandidates = useMemo(
    () => candidates.filter((c) => !dismissedIds[c.id]),
    [candidates, dismissedIds]
  );

  const newCandidates = useMemo(
    () => activeCandidates.filter((c) => !c.isPossibleDuplicate),
    [activeCandidates]
  );

  const duplicateCandidates = useMemo(
    () => activeCandidates.filter((c) => Boolean(c.isPossibleDuplicate)),
    [activeCandidates]
  );

  const displayedCandidates = useMemo(
    () => (showDuplicates ? activeCandidates : newCandidates),
    [showDuplicates, activeCandidates, newCandidates]
  );

  const pendingNewCandidates = useMemo(
    () => newCandidates.filter((c) => !addedIds[c.id]),
    [newCandidates, addedIds]
  );

  if (!isOpen) return null;

  const handleRunScan = async () => {
    if (!ownerEmail || !ownerPassword) {
      setScanError('Please sign out and sign back in as Owner to refresh your secure session before scanning.');
      return;
    }

    if (scanMode === 'direct_links' && parsedSourceUrls.length === 0) {
      setScanError('Paste at least one X/Twitter, Instagram, Facebook, or announcement URL first.');
      return;
    }

    setIsScanning(true);
    setScanError('');

    try {
      // Send up to 160 existing events (prioritizing recent & upcoming events first) for thorough duplicate exclusion
      const todayIso = new Date().toISOString().slice(0, 10);
      const relevantExisting = existingEvents
        .filter((ev) => Boolean(ev?.date && ev?.title))
        .sort((a, b) => {
          const aFuture = (a.date || '') >= todayIso ? 1 : 0;
          const bFuture = (b.date || '') >= todayIso ? 1 : 0;
          if (aFuture !== bFuture) return bFuture - aFuture;
          return (b.date || '').localeCompare(a.date || '');
        })
        .slice(0, 160)
        .map((ev) => ({
          title: ev.title,
          date: ev.date,
          ...(ev.link ? { link: ev.link } : {}),
        }));

      const response = await fetch('/api/owner/scan-schedules', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ownerEmail,
          ownerPassword,
          focusMember,
          windowMode,
          targetMonth: targetMonthKey,
          customTopic: customTopic.trim(),
          sourceUrls: scanMode === 'direct_links' ? parsedSourceUrls : [],
          existingEvents: relevantExisting,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setScanError(
          data?.error ||
            (response.status === 405
              ? 'This live site is currently serving static files only (HTTP 405). Redeploy with the updated Cloudflare Worker (and GEMINI_API_KEY secret) or run the scan from your AI Studio app URL.'
              : response.status === 504 || response.status === 502
                ? 'The scan timed out while fetching the link. Please try again.'
                : `Could not complete schedule scan (HTTP ${response.status}). Please try again.`)
        );
        return;
      }

      setHasScanned(true);
      setScanNote(typeof data.scanNote === 'string' ? data.scanNote : '');
      setWindowLabel(typeof data.windowLabel === 'string' ? data.windowLabel : '');
      setScannedAt(typeof data.scannedAt === 'string' ? data.scannedAt : new Date().toISOString());
      setCandidates(Array.isArray(data.events) ? data.events : []);
      setGroundingSources(Array.isArray(data.groundingSources) ? data.groundingSources : []);
      setAddedIds({});
      setDismissedIds({});
      setShowDuplicates(false);
      setFailedImages({});
      setPhotoAddOpenForId(null);
      setPhotoAddInput('');
    } catch (err: any) {
      setScanError(err?.message || 'Network error while checking for new schedules.');
    } finally {
      setIsScanning(false);
    }
  };

  const handleRemoveCandidatePhoto = (candidateId: string, photoUrlToRemove: string) => {
    setCandidates((prev) =>
      prev.map((c) =>
        c.id === candidateId
          ? {
              ...c,
              posterUrls: (c.posterUrls || []).filter((u) => u !== photoUrlToRemove),
            }
          : c
      )
    );
  };

  const handleAddCandidatePhoto = (candidateId: string) => {
    const newUrls = parseUrlsFromText(photoAddInput);
    if (newUrls.length === 0) return;
    setCandidates((prev) =>
      prev.map((c) => {
        if (c.id !== candidateId) return c;
        const current = c.posterUrls || [];
        const merged = [...current];
        for (const u of newUrls) {
          if (!merged.includes(u) && merged.length < 12) merged.push(u);
        }
        return { ...c, posterUrls: merged };
      })
    );
    setPhotoAddInput('');
    setPhotoAddOpenForId(null);
  };

  const getCleanCandidate = (candidate: ScannedScheduleCandidate): ScannedScheduleCandidate => {
    const workingPosters = (candidate.posterUrls || []).filter(
      (u) => isSafeHttpUrl(u) && !failedImages[u]
    );
    return {
      ...candidate,
      posterUrls: workingPosters,
    };
  };

  const handleApproveSingle = async (candidate: ScannedScheduleCandidate) => {
    if (addedIds[candidate.id] || approvingId) return;
    setApprovingId(candidate.id);
    try {
      const ok = await onApproveCandidate(getCleanCandidate(candidate));
      if (ok) {
        setAddedIds((prev) => ({ ...prev, [candidate.id]: true }));
      }
    } finally {
      setApprovingId(null);
    }
  };

  const handleApproveAllNew = async () => {
    if (pendingNewCandidates.length === 0 || isApprovingAll) return;
    setIsApprovingAll(true);
    try {
      for (const candidate of pendingNewCandidates) {
        const ok = await onApproveCandidate(getCleanCandidate(candidate));
        if (ok) {
          setAddedIds((prev) => ({ ...prev, [candidate.id]: true }));
        }
      }
    } finally {
      setIsApprovingAll(false);
    }
  };

  const handleDismiss = (id: string) => {
    setDismissedIds((prev) => ({ ...prev, [id]: true }));
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-5 bg-slate-900/65 backdrop-blur-sm">
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200/80 dark:border-slate-700 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-emerald-50 via-teal-50/70 to-sky-50 dark:from-slate-800 dark:via-slate-800 dark:to-slate-800 border-b border-emerald-100 dark:border-slate-700 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <Radar className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-extrabold text-[#1A3668] dark:text-white tracking-tight">
                  Check for New Schedules
                </h2>
                <span className="inline-flex items-center gap-1 text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800">
                  <Crown className="w-3 h-3" />
                  Owner Only
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                Auto-scan public web announcements or paste newly posted X/IG/FB links to extract threads, all photos &amp; dates instantly.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-white/70 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            aria-label="Close schedule scanner"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="px-5 pt-3 bg-slate-50/70 dark:bg-slate-900/60 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setScanMode('web_scan');
              setScanError('');
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold rounded-t-xl border-b-2 transition-colors cursor-pointer ${
              scanMode === 'web_scan'
                ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400 bg-white dark:bg-slate-800/80'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Auto-Scan Web</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setScanMode('direct_links');
              setScanError('');
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold rounded-t-xl border-b-2 transition-colors cursor-pointer ${
              scanMode === 'direct_links'
                ? 'border-sky-600 text-sky-700 dark:text-sky-400 bg-white dark:bg-slate-800/80'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>Paste X / IG / FB Post Links</span>
            {parsedSourceUrls.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-sky-600 text-white text-[10px]">
                {parsedSourceUrls.length}
              </span>
            )}
          </button>
        </div>

        {/* Controls */}
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-3">
          {scanMode === 'web_scan' ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Target Artist / Mascot */}
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                    Who to check
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'all', label: 'All (Jimmy, Sea & Avocean)' },
                        { id: 'jimmy', label: '🥑 Jimmy' },
                        { id: 'sea', label: '🌊 Sea' },
                        { id: 'avocean', label: '💚 Avocean' },
                      ] as Array<{ id: FocusMemberOption; label: string }>
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setFocusMember(opt.id)}
                        disabled={isScanning}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                          focusMember === opt.id
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                            : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-emerald-50 dark:hover:bg-slate-700'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Time Window */}
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                    Date range
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setWindowMode('upcoming_60')}
                      disabled={isScanning}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                        windowMode === 'upcoming_60'
                          ? 'bg-[#1A3668] dark:bg-sky-600 text-white border-transparent shadow-xs'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                      }`}
                    >
                      Upcoming 60 Days
                    </button>
                    <button
                      type="button"
                      onClick={() => setWindowMode('selected_month')}
                      disabled={isScanning}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                        windowMode === 'selected_month'
                          ? 'bg-[#1A3668] dark:bg-sky-600 text-white border-transparent shadow-xs'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                      }`}
                    >
                      {targetMonthLabel}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={customTopic}
                    onChange={(e) => setCustomTopic(e.target.value)}
                    maxLength={120}
                    disabled={isScanning}
                    placeholder="Optional keyword (e.g., Hong Kong, Lavojoy, fan meeting, TikTok live...)"
                    className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleRunScan}
                  disabled={isScanning}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold shadow-sm transition-all cursor-pointer active:scale-[0.98] shrink-0"
                >
                  {isScanning ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Scanning Web...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>{hasScanned ? 'Scan Again' : 'Scan for New Schedules'}</span>
                    </>
                  )}
                </button>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                Tip: X/Twitter, Instagram, and Facebook often delay search indexing for newly posted tweets by several hours. If you already spotted a brand-new post, switch to <strong>Paste X / IG / FB Post Links</strong> to extract the full thread and all photos right away.
              </p>
            </>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-[#1A3668] dark:text-sky-300 flex items-center gap-1.5">
                  <MessageSquarePlus className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                  <span>Paste 1 or more X/Twitter, Instagram, or Facebook post/thread links (up to 8)</span>
                </label>
                {sourceLinksInput && (
                  <button
                    type="button"
                    onClick={() => setSourceLinksInput('')}
                    className="text-[11px] font-semibold text-slate-400 hover:text-rose-500 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
              <textarea
                value={sourceLinksInput}
                onChange={(e) => setSourceLinksInput(e.target.value)}
                rows={3}
                disabled={isScanning}
                placeholder={'Paste one or multiple post links (one per line):\nhttps://x.com/StarArena_/status/...\nhttps://x.com/Lavojoy_TH/status/...'}
                className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/40 resize-none font-mono"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {parsedSourceUrls.length > 0
                    ? `${parsedSourceUrls.length} valid link${parsedSourceUrls.length === 1 ? '' : 's'} detected — automatically pulls connected X threads, all photos, registration & sale dates.`
                    : 'Supports separate event posts at once OR multiple replies from the same thread.'}
                </span>
                <button
                  type="button"
                  onClick={handleRunScan}
                  disabled={isScanning || parsedSourceUrls.length === 0}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-xs sm:text-sm font-extrabold shadow-sm transition-all cursor-pointer active:scale-[0.98] shrink-0"
                >
                  {isScanning ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Extracting Posts &amp; Photos...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Extract Schedule{parsedSourceUrls.length > 1 ? 's' : ''} &amp; Photos</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {scanError && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-200">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{scanError}</span>
            </div>
          )}
        </div>

        {/* Body / Results */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {!hasScanned && !isScanning && (
            <div className="text-center py-10 px-4">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/70 dark:border-emerald-800 flex items-center justify-center text-emerald-600 dark:text-emerald-400 mb-3">
                {scanMode === 'direct_links' ? <Link2 className="w-6 h-6" /> : <Radar className="w-6 h-6" />}
              </div>
              <h3 className="text-sm font-extrabold text-slate-800 dark:text-white">
                {scanMode === 'direct_links'
                  ? 'Paste any new X/Twitter, Instagram, or Facebook announcement links above'
                  : 'Ready to scan for new schedules not yet on your calendar'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1.5 leading-relaxed">
                {scanMode === 'direct_links'
                  ? 'You can paste multiple different event tweets at once or a thread of replies. We pull the full Thai/English details, every attached poster photo, and ticket/registration/winner dates for your approval.'
                  : 'Runs both English & Thai searches across GMMTV schedules, international fan meetings, and brand livestreams — and automatically hides events already on your calendar.'}
              </p>
            </div>
          )}

          {isScanning && (
            <div className="text-center py-12 px-4">
              <RefreshCw className="w-8 h-8 mx-auto text-emerald-600 dark:text-emerald-400 animate-spin mb-3" />
              <p className="text-sm font-bold text-slate-800 dark:text-white">
                {scanMode === 'direct_links'
                  ? 'Reading full post/thread text & pulling all attached photos...'
                  : 'Running Thai & English fresh-schedule search...'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Extracting dates, timezones, venues, registration/sale periods, and filtering out events already on your calendar.
              </p>
            </div>
          )}

          {hasScanned && !isScanning && (
            <>
              {/* Scan Summary Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700">
                <div className="space-y-0.5 flex-1 min-w-[200px]">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-extrabold text-[#1A3668] dark:text-white">
                      {newCandidates.length} new schedule{newCandidates.length === 1 ? '' : 's'} found
                    </span>
                    {windowLabel && (
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        • {windowLabel}
                      </span>
                    )}
                  </div>
                  {scanNote && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {scanNote}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {duplicateCandidates.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowDuplicates((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px] font-bold cursor-pointer"
                    >
                      {showDuplicates ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      <span>
                        {showDuplicates ? 'Hide' : 'Show'} Already on Calendar ({duplicateCandidates.length})
                      </span>
                    </button>
                  )}

                  {pendingNewCandidates.length >= 2 && (
                    <button
                      type="button"
                      onClick={handleApproveAllNew}
                      disabled={isApprovingAll}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold shadow-xs cursor-pointer transition-all"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      <span>
                        {isApprovingAll
                          ? 'Adding...'
                          : `Approve All New (${pendingNewCandidates.length})`}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* Empty Results */}
              {displayedCandidates.length === 0 ? (
                <div className="text-center py-8 px-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 space-y-2.5">
                  <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                    {duplicateCandidates.length > 0
                      ? 'Every web-indexed event found is already on your calendar'
                      : 'No new announcements waiting for approval'}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                    X/Twitter, Instagram, and Facebook posts from the last few hours often haven&apos;t been indexed by Google yet. Paste the post link(s) directly to pull all text, threads, and photos right away.
                  </p>
                  {scanMode !== 'direct_links' && (
                    <button
                      type="button"
                      onClick={() => setScanMode('direct_links')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shadow-xs cursor-pointer"
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      <span>Paste X / IG / FB Post Links Instead</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {displayedCandidates.map((ev) => {
                    const isAdded = Boolean(addedIds[ev.id]);
                    const isBusy = approvingId === ev.id;
                    const safeLink = isSafeHttpUrl(ev.link) ? ev.link : '';
                    const safeThreadLinks = (ev.threadLinks || []).filter((u) => isSafeHttpUrl(u));
                    const activePosters = (ev.posterUrls || []).filter(
                      (u) => isSafeHttpUrl(u) && !failedImages[u]
                    );
                    const threadUpdates = ev.threadUpdates || [];

                    return (
                      <div
                        key={ev.id}
                        className={`rounded-xl border p-4 transition-all ${
                          isAdded
                            ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/70'
                            : ev.isPossibleDuplicate
                              ? 'bg-amber-50/40 dark:bg-amber-950/20 border-amber-200/80 dark:border-amber-800/60'
                              : 'bg-white dark:bg-slate-800/70 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="space-y-2.5 flex-1 min-w-0">
                            {/* Badges row */}
                            <div className="flex items-center flex-wrap gap-1.5">
                              <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                                {ev.category}
                              </span>
                              {ev.members.map((m) => {
                                const info = MEMBER_LABELS[m] || {
                                  label: m,
                                  badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
                                };
                                return (
                                  <span
                                    key={m}
                                    className={`text-[10.5px] font-bold px-2 py-0.5 rounded-md border ${info.badgeClass}`}
                                  >
                                    {info.label}
                                  </span>
                                );
                              })}
                              {activePosters.length > 0 && (
                                <span className="inline-flex items-center gap-1 text-[10.5px] font-bold px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
                                  <Images className="w-3 h-3" />
                                  {activePosters.length} Photo{activePosters.length === 1 ? '' : 's'}
                                </span>
                              )}
                              {(threadUpdates.length > 0 || safeThreadLinks.length > 1) && (
                                <span className="inline-flex items-center gap-1 text-[10.5px] font-bold px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                                  <MessageSquarePlus className="w-3 h-3" />
                                  Thread Merged
                                </span>
                              )}
                              {ev.confidence === 'medium' && (
                                <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-md bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                                  Double-check details
                                </span>
                              )}
                              {ev.isPossibleDuplicate && !isAdded && (
                                <span className="inline-flex items-center gap-1 text-[10.5px] font-bold px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-200 border border-amber-300 dark:border-amber-700">
                                  <AlertTriangle className="w-3 h-3" />
                                  Already on calendar{ev.matchedExistingTitle ? `: "${ev.matchedExistingTitle}"` : ''}
                                </span>
                              )}
                              {isAdded && (
                                <span className="inline-flex items-center gap-1 text-[10.5px] font-bold px-2 py-0.5 rounded-md bg-emerald-600 text-white">
                                  <CheckCircle2 className="w-3 h-3" />
                                  Added to Calendar
                                </span>
                              )}
                            </div>

                            {/* Title */}
                            <h4 className="text-sm sm:text-[15px] font-extrabold text-[#1A3668] dark:text-white leading-snug">
                              {ev.title}
                            </h4>

                            {/* Metadata row */}
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                              <span className="inline-flex items-center gap-1.5 font-semibold">
                                <Calendar className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                {formatDisplayDate(ev.date)}
                                {ev.endDate ? ` – ${formatDisplayDate(ev.endDate)}` : ''}
                                {ev.endDate && (
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300">
                                    Multi-Day
                                  </span>
                                )}
                              </span>
                              <span className="inline-flex items-center gap-1.5">
                                <Clock className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                                {ev.isAllDay || !ev.time
                                  ? 'All Day / TBA'
                                  : `${ev.time}${ev.endTime ? ` – ${ev.endTime}` : ''} ${ev.timezone || 'BKK'}`}
                              </span>
                              {ev.location && (
                                <span className="inline-flex items-center gap-1.5 flex-wrap">
                                  <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                                  <span>{ev.location}</span>
                                  {ev.locationUrl && isSafeHttpUrl(ev.locationUrl) && (
                                    <a
                                      href={ev.locationUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-0.5 text-[10.5px] font-bold px-1.5 py-0.5 rounded bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-800 hover:underline"
                                    >
                                      <span>Google Maps</span>
                                      <ExternalLink className="w-2.5 h-2.5" />
                                    </a>
                                  )}
                                </span>
                              )}
                            </div>

                            {/* Live / Social Media Pages (TikTok Live, Facebook Live, YouTube, etc.) */}
                            {ev.watchPlatforms && ev.watchPlatforms.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1.5">
                                {ev.watchPlatforms.map((wp) =>
                                  isSafeHttpUrl(wp.url) ? (
                                    <a
                                      key={wp.id || wp.url}
                                      href={wp.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 hover:bg-sky-100 dark:hover:bg-sky-900/60 transition-colors"
                                    >
                                      <Tv className="w-3 h-3 shrink-0" />
                                      <span>
                                        {wp.platform}
                                        {wp.name && wp.name.toLowerCase() !== wp.platform.toLowerCase()
                                          ? ` • ${wp.name}`
                                          : ''}
                                      </span>
                                      <ExternalLink className="w-2.5 h-2.5 shrink-0 opacity-75" />
                                    </a>
                                  ) : null
                                )}
                              </div>
                            )}

                            {/* Description (Full merged main + thread text) */}
                            {ev.description && (
                              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap break-words">
                                {ev.description}
                              </p>
                            )}

                            {/* Thread Continuation Updates & Links */}
                            {(threadUpdates.length > 0 || safeThreadLinks.length > 1) && (
                              <div className="p-2.5 rounded-lg bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/80 dark:border-indigo-800/60 space-y-1.5">
                                <div className="text-[11px] font-extrabold text-indigo-800 dark:text-indigo-300 flex items-center gap-1.5">
                                  <MessageSquarePlus className="w-3.5 h-3.5" />
                                  <span>Included from Thread / Multi-Post Continuation</span>
                                </div>
                                {threadUpdates.length > 0 && (
                                  <ul className="list-disc pl-4 space-y-0.5 text-[11.5px] text-indigo-900/90 dark:text-indigo-200">
                                    {threadUpdates.map((item, idx) => (
                                      <li key={idx}>{item}</li>
                                    ))}
                                  </ul>
                                )}
                                {safeThreadLinks.length > 1 && (
                                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                                    {safeThreadLinks.map((tLink, idx) => (
                                      <a
                                        key={tLink}
                                        href={tLink}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/90 dark:bg-slate-800 text-[10.5px] font-bold text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-700 hover:underline"
                                      >
                                        <span>{idx === 0 ? 'Main Post' : `Thread #${idx + 1}`}</span>
                                        <ExternalLink className="w-2.5 h-2.5" />
                                      </a>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Detected Sub-Periods from Thread (Registration / Purchasing / Winner) */}
                            {(ev.registration || ev.purchasing || ev.winnerAnnouncement) && (
                              <div className="flex flex-wrap gap-1.5">
                                {ev.registration && (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-purple-50 dark:bg-purple-950/40 text-purple-800 dark:text-purple-200 border border-purple-200 dark:border-purple-800">
                                    <Ticket className="w-3 h-3" />
                                    Registration:{' '}
                                    {ev.registration.startDate && ev.registration.endDate
                                      ? `${ev.registration.startDate} – ${ev.registration.endDate}`
                                      : ev.registration.startDate
                                        ? ev.registration.startDate
                                        : ev.registration.endDate
                                          ? `Until ${ev.registration.endDate}`
                                          : 'TBA'}
                                  </span>
                                )}
                                {ev.purchasing && (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800">
                                    <ShoppingBag className="w-3 h-3" />
                                    Purchasing / Sale:{' '}
                                    {ev.purchasing.startDate && ev.purchasing.endDate
                                      ? `${ev.purchasing.startDate} – ${ev.purchasing.endDate}`
                                      : ev.purchasing.startDate
                                        ? ev.purchasing.startDate
                                        : ev.purchasing.endDate
                                          ? `Until ${ev.purchasing.endDate}`
                                          : 'TBA'}
                                  </span>
                                )}
                                {ev.winnerAnnouncement && (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800">
                                    <Trophy className="w-3 h-3" />
                                    Winners: {ev.winnerAnnouncement.date || 'TBA'}
                                  </span>
                                )}
                              </div>
                            )}

                            {/* Multi-Photo Poster Gallery from Post / Thread / Carousel */}
                            <div className="space-y-1.5">
                              {activePosters.length > 0 && (
                                <div className="flex flex-wrap gap-2">
                                  {activePosters.map((photoUrl, pIdx) => (
                                    <div
                                      key={photoUrl}
                                      className="relative group w-20 h-24 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 shrink-0"
                                    >
                                      <button
                                        type="button"
                                        onClick={() => setPreviewPhotoUrl(photoUrl)}
                                        className="w-full h-full block cursor-pointer"
                                        title={`Preview photo ${pIdx + 1}`}
                                      >
                                        <img
                                          src={photoUrl}
                                          alt={`${ev.title} poster ${pIdx + 1}`}
                                          referrerPolicy="no-referrer"
                                          loading="lazy"
                                          onError={() =>
                                            setFailedImages((prev) => ({ ...prev, [photoUrl]: true }))
                                          }
                                          className="w-full h-full object-contain bg-slate-100 dark:bg-slate-900"
                                        />
                                      </button>
                                      {!isAdded && (
                                        <button
                                          type="button"
                                          onClick={() => handleRemoveCandidatePhoto(ev.id, photoUrl)}
                                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-slate-900/75 hover:bg-rose-600 text-white flex items-center justify-center opacity-85 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer"
                                          title="Remove this photo"
                                        >
                                          <X className="w-3 h-3" />
                                        </button>
                                      )}
                                      <span className="absolute bottom-0.5 left-1 text-[9px] font-bold px-1 rounded bg-slate-900/70 text-white">
                                        {pIdx + 1}/{activePosters.length}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              )}

                              {!isAdded && (
                                <div>
                                  {photoAddOpenForId === ev.id ? (
                                    <div className="flex items-center gap-1.5">
                                      <input
                                        type="text"
                                        value={photoAddInput}
                                        onChange={(e) => setPhotoAddInput(e.target.value)}
                                        placeholder="Paste 1 or more https:// photo URLs from IG/FB/X..."
                                        className="flex-1 px-2.5 py-1 text-[11px] rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => handleAddCandidatePhoto(ev.id)}
                                        className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                                      >
                                        Add
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setPhotoAddOpenForId(null);
                                          setPhotoAddInput('');
                                        }}
                                        className="px-2 py-1 rounded-lg text-[11px] text-slate-500 hover:text-slate-700 cursor-pointer"
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setPhotoAddOpenForId(ev.id);
                                        setPhotoAddInput('');
                                      }}
                                      className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400 cursor-pointer"
                                    >
                                      <Plus className="w-3 h-3" />
                                      <span>
                                        {activePosters.length > 0
                                          ? 'Add another photo URL'
                                          : 'Attach photo URL(s) from post/carousel'}
                                      </span>
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>

                            {/* Source & Hashtags */}
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                              {ev.sourceName && <span>Source: {ev.sourceName}</span>}
                              {ev.hashtags && (
                                <span className="text-sky-600 dark:text-sky-400 font-medium">{ev.hashtags}</span>
                              )}
                              {safeLink && (
                                <a
                                  href={safeLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
                                >
                                  <span>View Announcement</span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                            </div>
                          </div>

                          {/* Action Buttons */}
                          {!isAdded && (
                            <div className="flex sm:flex-col items-stretch gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleApproveSingle(ev)}
                                disabled={isBusy || isApprovingAll}
                                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold shadow-xs cursor-pointer transition-all"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>{isBusy ? 'Saving...' : 'Approve & Add'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onEditCandidate(getCleanCandidate(ev))}
                                disabled={isBusy || isApprovingAll}
                                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[#1A3668] dark:text-slate-200 border border-slate-200 dark:border-slate-600 text-xs font-bold cursor-pointer transition-all"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>Edit First</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDismiss(ev.id)}
                                disabled={isBusy || isApprovingAll}
                                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold cursor-pointer transition-all"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Dismiss</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Verified Grounding Web Sources */}
              {groundingSources.length > 0 && (
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                    <Globe className="w-3.5 h-3.5" />
                    <span>Web Sources Checked ({groundingSources.length})</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {groundingSources.map((src, idx) =>
                      isSafeHttpUrl(src.uri) ? (
                        <a
                          key={`${src.uri}-${idx}`}
                          href={src.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 max-w-[260px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700 transition-colors"
                          title={src.title}
                        >
                          <span className="truncate">{src.title}</span>
                          <ExternalLink className="w-3 h-3 shrink-0 opacity-70" />
                        </a>
                      ) : null
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-slate-50 dark:bg-slate-800/70 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <span>
            {scannedAt
              ? `Last scanned: ${new Date(scannedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
              : 'Visible only to Hub Owner • Admins continue adding events manually'}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-600 cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>

      {/* Photo Preview Lightbox */}
      {previewPhotoUrl && isSafeHttpUrl(previewPhotoUrl) && (
        <div
          className="fixed inset-0 z-[90] bg-slate-950/85 flex items-center justify-center p-4"
          onClick={() => setPreviewPhotoUrl(null)}
        >
          <div className="relative max-w-2xl max-h-[85vh]" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setPreviewPhotoUrl(null)}
              className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-white text-slate-800 shadow-lg flex items-center justify-center hover:bg-slate-100 cursor-pointer"
              aria-label="Close photo preview"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={previewPhotoUrl}
              alt="Scanned poster preview"
              referrerPolicy="no-referrer"
              className="max-w-full max-h-[82vh] rounded-xl object-contain bg-slate-900 shadow-2xl"
            />
          </div>
        </div>
      )}
    </div>
  );
};
