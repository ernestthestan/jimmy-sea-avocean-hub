import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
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
  RefreshCw,
  CheckCheck,
  Images,
  MessageSquarePlus,
  Link2,
  Plus,
  Ticket,
  ShoppingBag,
  Trophy,
  Eye,
  EyeOff,
  Tv,
  Film,
  Users,
  Truck,
  HeartHandshake
} from 'lucide-react';
import type { ScheduleEvent } from '../App';
import type { CareerProject, ProjectCategory, ProjectArtist, ProjectStatus } from '../types/projects';
import type {
  FanClub,
  FoodSupportProject,
  ClubCategory,
  FanClubEventCategory,
  SocialPlatform,
  SupportType,
  ProjectStatus as FoodStatus
} from '../types/fanhub';
import { extractMissingPeriodsFromPostersFree } from '../lib/freePosterOcr';

export type ScannerTargetSection = 'schedules' | 'projects' | 'fanclubs' | 'food_support';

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

export interface ScannedProjectCandidate {
  id: string;
  title: string;
  englishTitle?: string;
  thaiTitle?: string;
  category: ProjectCategory;
  artist: ProjectArtist;
  status: ProjectStatus;
  year?: string;
  releaseDate?: string;
  role?: string;
  jimmyRole?: string;
  seaRole?: string;
  director?: string;
  episodeCount?: string;
  platform?: string;
  description?: string;
  avatarUrl?: string;
  bannerUrl?: string;
  posterUrls?: string[];
  primaryLink?: string;
  watchLinks?: Array<{ label: string; platform?: string; url: string }>;
  twitterUrl?: string;
  instagramUrl?: string;
  officialWebsiteUrl?: string;
  tags?: string[];
  sourceName?: string;
  confidence: 'high' | 'medium';
  isPossibleDuplicate?: boolean;
  matchedExistingTitle?: string;
}

export interface ScannedFanClubCandidate {
  id: string;
  entryType: 'club' | 'club_event';
  sourceName?: string;
  sourceLink?: string;
  posterUrls?: string[];
  confidence: 'high' | 'medium';
  isPossibleDuplicate?: boolean;
  matchedExistingTitle?: string;
  club: {
    name: string;
    handle?: string;
    actor: ClubCategory;
    countryCode: string;
    countryName: string;
    city?: string;
    flagEmoji: string;
    description?: string;
    socials: Array<{ platform: SocialPlatform; label?: string; url: string }>;
    hashtags?: string;
    tags?: string[];
  };
  clubEvent?: {
    clubName: string;
    clubHandle?: string;
    matchedClubId?: string;
    title: string;
    category: FanClubEventCategory;
    date: string;
    endDate?: string;
    time?: string;
    location?: string;
    locationUrl?: string;
    description?: string;
    link?: string;
    donationUrl?: string;
    hasFundraisingGoal?: boolean;
    targetAmount?: number;
    currentAmount?: number;
    currency?: string;
  };
}

export interface ScannedFoodSupportCandidate {
  id: string;
  title: string;
  actor: ClubCategory;
  supportType: SupportType;
  customSupportType?: string;
  status: FoodStatus;
  eventName?: string;
  eventDate?: string;
  deadline?: string;
  location?: string;
  countryCode?: string;
  countryName?: string;
  flagEmoji?: string;
  organizerName: string;
  organizerContactUrl?: string;
  description?: string;
  targetAmount: number;
  currentAmount: number;
  currency: string;
  donationUrl?: string;
  announcementUrl?: string;
  proofPhotos?: string[];
  deliveryNotes?: string;
  hashtags?: string;
  tags?: string[];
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
  initialSection?: ScannerTargetSection;
  currentMonthDate: Date;
  existingEvents: ScheduleEvent[];
  existingProjects?: CareerProject[];
  existingFanClubs?: FanClub[];
  existingFoodProjects?: FoodSupportProject[];
  onApproveCandidate: (candidate: ScannedScheduleCandidate) => Promise<boolean>;
  onEditCandidate: (candidate: ScannedScheduleCandidate) => void;
  onApproveProject?: (candidate: ScannedProjectCandidate) => Promise<boolean>;
  onApproveFanClub?: (candidate: ScannedFanClubCandidate, targetClubId?: string) => Promise<boolean>;
  onApproveFoodSupport?: (candidate: ScannedFoodSupportCandidate) => Promise<boolean>;
}

const SECTION_META: Record<
  ScannerTargetSection,
  {
    label: string;
    shortLabel: string;
    modalTitle: string;
    subtitle: string;
    linkBtnLabel: string;
    linksPlaceholder: string;
    emptyReadyDescLinks: string;
    itemNounSingular: string;
    itemNounPlural: string;
    existingLabel: string;
  }
> = {
  schedules: {
    label: 'Schedules',
    shortLabel: 'Schedules',
    modalTitle: 'Extract Schedules from Links',
    subtitle: 'Paste X/Twitter, Instagram, YouTube, or webpage links to auto-extract threads, dates, venues & all photos for free.',
    linkBtnLabel: 'Extract Schedule',
    linksPlaceholder:
      'Paste one or multiple post links (one per line):\nhttps://x.com/GMMTV/status/...\nhttps://www.instagram.com/p/...',
    emptyReadyDescLinks:
      'Paste multiple event posts at once or a thread of replies. We pull the full original-language details, every attached poster photo, and ticket/registration/winner dates directly with zero AI fees.',
    itemNounSingular: 'schedule',
    itemNounPlural: 'schedules',
    existingLabel: 'Already on Calendar',
  },
  projects: {
    label: 'Projects',
    shortLabel: 'Projects',
    modalTitle: 'Extract Projects from Links',
    subtitle: 'Paste X/Twitter, Instagram, YouTube, or official links to auto-extract series, movies, MVs, guestings & brand deals for free.',
    linkBtnLabel: 'Extract Project',
    linksPlaceholder:
      'Paste X/Twitter, Instagram, YouTube, or announcement links (one per line):\nhttps://www.youtube.com/watch?v=...\nhttps://x.com/GMMTV/status/...',
    emptyReadyDescLinks:
      'Paste a YouTube MV/trailer link, X/Twitter announcement, or Instagram brand reveal to pull the title, links, original-language details, and photos directly.',
    itemNounSingular: 'project',
    itemNounPlural: 'projects',
    existingLabel: 'Already in Projects Hub',
  },
  fanclubs: {
    label: 'Fan Clubs',
    shortLabel: 'Fan Clubs',
    modalTitle: 'Extract Fan Clubs & Events from Links',
    subtitle: 'Paste fanbase X/Twitter, Instagram, or webpage links to add Fan Clubs or cup sleeves, birthday cafes & watch parties for free.',
    linkBtnLabel: 'Extract Fan Club / Event',
    linksPlaceholder:
      'Paste a fanbase profile/intro post OR a cup sleeve / birthday cafe / fan project post:\nhttps://x.com/JimmySea_OFC/status/...\nhttps://www.instagram.com/p/...',
    emptyReadyDescLinks:
      'Paste a fanbase announcement or cup sleeve / birthday cafe post. We detect whether it is a Fan Club profile or a Fan Club Event and pull all posters & venue maps directly.',
    itemNounSingular: 'fan club item',
    itemNounPlural: 'fan club items',
    existingLabel: 'Already in Fan Directory',
  },
  food_support: {
    label: 'Food Support',
    shortLabel: 'Food Support',
    modalTitle: 'Extract Food Support from Links',
    subtitle: 'Paste X/Twitter, Instagram, or webpage links to add food trucks, coffee carts, snack boxes, cakes, gifts & LED projects for free.',
    linkBtnLabel: 'Extract Food Support',
    linksPlaceholder:
      'Paste X/Twitter, Instagram, or Facebook food support / gifting announcement links:\nhttps://x.com/.../status/...\nhttps://www.instagram.com/p/...',
    emptyReadyDescLinks:
      'Paste a food support or gifting thread to extract the organizer, fundraising goal, donation link, deadline, full original-language announcement, and all photos directly.',
    itemNounSingular: 'food support project',
    itemNounPlural: 'food support projects',
    existingLabel: 'Already in Food Support',
  },
};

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
  jimmysea: {
    label: '🥑🌊 JimmySea',
    badgeClass:
      'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800',
  },
  duo: {
    label: '🥑🌊 JimmySea',
    badgeClass:
      'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800',
  },
  everyone: {
    label: '🌟 Everyone',
    badgeClass:
      'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
  },
  jimmy_avocean: {
    label: '🥑💚 Jimmy & Avocean',
    badgeClass:
      'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  },
  sea_avocean: {
    label: '🌊💚 Sea & Avocean',
    badgeClass:
      'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800',
  },
};

const PROJECT_CATEGORY_LABELS: Record<ProjectCategory, string> = {
  shows: '📺 Shows & Series',
  guest_appearances: '🎤 Guest Appearance',
  movies: '🎬 Movie / Film',
  music_videos: '🎵 Music Video / OST',
  owned_brands: '👑 Owned Brand',
  partner_brands: '🤝 Partner Brand',
};

const FANCLUB_EVENT_CATEGORY_LABELS: Record<FanClubEventCategory, string> = {
  cup_sleeve: '☕ Cup Sleeve',
  donation_drive: '💝 Donation Drive',
  watch_party: '📺 Watch Party',
  gathering: '🎉 Fan Gathering',
  concert_support: '🎤 Concert Support',
  charity: '🤝 Charity',
  exhibit: '🖼️ Exhibit / Gallery',
  birthday: '🎂 Birthday Project',
  other: '✨ Fan Event',
};

const SUPPORT_TYPE_LABELS: Record<SupportType, string> = {
  food_truck: '🚚 Food Truck',
  coffee_cart: '☕ Coffee Cart',
  snack_boxes: '🍱 Snack Boxes',
  flower_stand: '💐 Flower Stand',
  custom_cake: '🎂 Custom Cake',
  gifting: '🎁 Gifting',
  led_billboard: '📺 LED Billboard',
  other: '✨ Support Project',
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
  initialSection = 'schedules',
  currentMonthDate,
  existingEvents,
  existingProjects = [],
  existingFanClubs = [],
  existingFoodProjects = [],
  onApproveCandidate,
  onEditCandidate,
  onApproveProject,
  onApproveFanClub,
  onApproveFoodSupport,
}) => {
  const [activeSection, setActiveSection] = useState<ScannerTargetSection>(initialSection);
  const [sourceLinksInput, setSourceLinksInput] = useState('');
  const [combineIntoSingle, setCombineIntoSingle] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState('');
  const [hasScanned, setHasScanned] = useState(false);
  const [scanNote, setScanNote] = useState('');
  const [windowLabel, setWindowLabel] = useState('');
  const [scannedAt, setScannedAt] = useState('');

  // Section-specific result arrays
  const [scheduleCandidates, setScheduleCandidates] = useState<ScannedScheduleCandidate[]>([]);
  const [projectCandidates, setProjectCandidates] = useState<ScannedProjectCandidate[]>([]);
  const [fanClubCandidates, setFanClubCandidates] = useState<ScannedFanClubCandidate[]>([]);
  const [foodCandidates, setFoodCandidates] = useState<ScannedFoodSupportCandidate[]>([]);
  const [selectedClubForEvent, setSelectedClubForEvent] = useState<Record<string, string>>({});

  const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [isApprovingAll, setIsApprovingAll] = useState(false);
  const [dismissedIds, setDismissedIds] = useState<Record<string, boolean>>({});
  const [showDuplicates, setShowDuplicates] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [previewPhotoUrl, setPreviewPhotoUrl] = useState<string | null>(null);
  const [photoAddOpenForId, setPhotoAddOpenForId] = useState<string | null>(null);
  const [photoAddInput, setPhotoAddInput] = useState('');
  const [posterOcrStatus, setPosterOcrStatus] = useState('');
  const [ocrBusyCandidateId, setOcrBusyCandidateId] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveSection(initialSection);
      setScanError('');
      setHasScanned(false);
      setScheduleCandidates([]);
      setProjectCandidates([]);
      setFanClubCandidates([]);
      setFoodCandidates([]);
      setAddedIds({});
      setDismissedIds({});
      setShowDuplicates(false);
      setPhotoAddOpenForId(null);
      setPhotoAddInput('');
      setPosterOcrStatus('');
      setOcrBusyCandidateId(null);
    }
  }, [isOpen, initialSection]);

  const handleSwitchSection = (next: ScannerTargetSection) => {
    if (next === activeSection || isScanning) return;
    setActiveSection(next);
    setScanError('');
    setHasScanned(false);
    setScanNote('');
    setWindowLabel('');
    setScheduleCandidates([]);
    setProjectCandidates([]);
    setFanClubCandidates([]);
    setFoodCandidates([]);
    setAddedIds({});
    setDismissedIds({});
    setShowDuplicates(false);
    setPhotoAddOpenForId(null);
    setPhotoAddInput('');
    setPosterOcrStatus('');
    setOcrBusyCandidateId(null);
  };

  const sectionMeta = SECTION_META[activeSection];

  const parsedSourceUrls = useMemo(
    () => parseUrlsFromText(sourceLinksInput),
    [sourceLinksInput]
  );

  // Active items across whichever section is currently displayed
  const currentListBase = useMemo(() => {
    if (activeSection === 'schedules') return scheduleCandidates;
    if (activeSection === 'projects') return projectCandidates;
    if (activeSection === 'fanclubs') return fanClubCandidates;
    return foodCandidates;
  }, [activeSection, scheduleCandidates, projectCandidates, fanClubCandidates, foodCandidates]);

  const activeItems = useMemo(
    () => currentListBase.filter((c) => !dismissedIds[c.id]),
    [currentListBase, dismissedIds]
  );

  const newItems = useMemo(
    () => activeItems.filter((c) => !c.isPossibleDuplicate),
    [activeItems]
  );

  const duplicateItems = useMemo(
    () => activeItems.filter((c) => Boolean(c.isPossibleDuplicate)),
    [activeItems]
  );

  const displayedIdsSet = useMemo(() => {
    const list = showDuplicates ? activeItems : newItems;
    return new Set(list.map((c) => c.id));
  }, [showDuplicates, activeItems, newItems]);

  const pendingNewItems = useMemo(
    () => newItems.filter((c) => !addedIds[c.id]),
    [newItems, addedIds]
  );

  if (!isOpen) return null;

  const preHydrateXUrlsInBrowser = async (urls: string[]) => {
    const xStatusRe =
      /^https?:\/\/(?:www\.|mobile\.)?(?:x|twitter|fxtwitter|vxtwitter|fixupx|fixvx)\.com\/([A-Za-z0-9_]{1,30})\/status\/(\d{5,25})(?:[/?#].*)?$/i;
    const xProfileRe =
      /^https?:\/\/(?:www\.|mobile\.)?(?:x|twitter|fxtwitter|vxtwitter|fixupx|fixvx)\.com\/([A-Za-z0-9_]{1,30})\/?(?:[?#].*)?$/i;
    const reserved = new Set(['home', 'explore', 'search', 'notifications', 'messages', 'i', 'settings', 'compose', 'intent', 'hashtag', 'login', 'signup', 'tos', 'privacy', 'share']);

    const toBkkDateKey = (raw: unknown): string | undefined => {
      let ms = NaN;
      if (typeof raw === 'number' && Number.isFinite(raw) && raw > 1_000_000_000) {
        ms = raw > 1e12 ? raw : raw * 1000;
      } else if (typeof raw === 'string' && raw.trim()) {
        ms = Date.parse(raw.trim());
      }
      if (!Number.isFinite(ms)) return undefined;
      const bkk = new Date(ms + 7 * 60 * 60 * 1000);
      return `${bkk.getUTCFullYear()}-${String(bkk.getUTCMonth() + 1).padStart(2, '0')}-${String(bkk.getUTCDate()).padStart(2, '0')}`;
    };

    const fetchJsonWithTimeout = async (url: string, ms = 4500): Promise<any | null> => {
      const controller = new AbortController();
      const t = window.setTimeout(() => controller.abort(), ms);
      try {
        const res = await fetch(url, {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });
        if (!res.ok) return null;
        const txt = await res.text();
        if (!txt.trim().startsWith('{')) return null;
        return JSON.parse(txt);
      } catch {
        return null;
      } finally {
        window.clearTimeout(t);
      }
    };

    const hydrated: Array<Record<string, unknown>> = [];

    await Promise.all(
      urls.map(async (rawU) => {
        const sm = rawU.trim().match(xStatusRe);
        if (sm) {
          const [, user, id] = sm;
          // Try FxTwitter first, then VxTwitter (both allow CORS *)
          const fx = await fetchJsonWithTimeout(
            `https://api.fxtwitter.com/${encodeURIComponent(user)}/status/${encodeURIComponent(id)}`
          );
          if (fx?.tweet && typeof fx.tweet === 'object') {
            const tw = fx.tweet;
            const screenName = (tw?.author?.screen_name || user).trim();
            const photos: string[] = [];
            const pushP = (p?: string) => {
              if (typeof p === 'string' && /^https?:\/\//i.test(p) && !photos.includes(p)) photos.push(p);
            };
            if (Array.isArray(tw?.media?.photos)) tw.media.photos.forEach((p: any) => pushP(p?.url));
            if (Array.isArray(tw?.media?.all)) {
              tw.media.all.forEach((it: any) => {
                if (it?.type === 'photo') pushP(it?.url);
                else if (it?.type === 'video' && it?.thumbnail_url) pushP(it.thumbnail_url);
              });
            }
            let text =
              (typeof tw.text === 'string' && tw.text.trim()) ||
              (typeof tw?.raw_text?.text === 'string' && tw.raw_text.text.trim()) ||
              '';
            if (tw?.quote?.text) {
              const qTxt = String(tw.quote.text).trim();
              if (qTxt) text = text ? `${text}\n\n[Quoted post]: ${qTxt}` : qTxt;
              if (Array.isArray(tw.quote?.media?.photos)) {
                tw.quote.media.photos.forEach((qp: any) => pushP(qp?.url));
              }
            }
            if (text || photos.length > 0) {
              hydrated.push({
                sourceUrl: `https://x.com/${screenName}/status/${id}`,
                authorHandle: screenName.toLowerCase(),
                authorName: tw?.author?.name || undefined,
                authorAvatarUrl: tw?.author?.avatar_url || undefined,
                authorBannerUrl: tw?.author?.banner_url || undefined,
                postedDateBkk: toBkkDateKey(tw.created_at || tw.created_timestamp),
                combinedText: text,
                allPhotos: photos,
              });
              return;
            }
          }

          const vx = await fetchJsonWithTimeout(
            `https://api.vxtwitter.com/${encodeURIComponent(user)}/status/${encodeURIComponent(id)}`
          );
          if (vx && (typeof vx.text === 'string' || Array.isArray(vx.mediaURLs))) {
            const screenName = (vx.user_screen_name || user).trim();
            const photos: string[] = [];
            const pushP = (p?: string) => {
              if (typeof p === 'string' && /^https?:\/\//i.test(p) && !/\.mp4(?:\?|$)/i.test(p) && !photos.includes(p)) {
                photos.push(p);
              }
            };
            if (Array.isArray(vx.media_extended)) {
              vx.media_extended.forEach((it: any) => {
                if (it?.type === 'image') pushP(it?.url);
                else if (it?.thumbnail_url) pushP(it.thumbnail_url);
              });
            }
            if (Array.isArray(vx.mediaURLs)) vx.mediaURLs.forEach((u: any) => pushP(u));
            let text = typeof vx.text === 'string' ? vx.text.trim() : '';
            if (vx.qrt?.text) {
              const qTxt = String(vx.qrt.text).trim();
              if (qTxt) text = text ? `${text}\n\n[Quoted post]: ${qTxt}` : qTxt;
              if (Array.isArray(vx.qrt?.mediaURLs)) vx.qrt.mediaURLs.forEach((u: any) => pushP(u));
            }
            if (text || photos.length > 0) {
              hydrated.push({
                sourceUrl: `https://x.com/${screenName}/status/${id}`,
                authorHandle: screenName.toLowerCase(),
                authorName: vx.user_name || undefined,
                authorAvatarUrl: vx.user_profile_image_url || undefined,
                postedDateBkk: toBkkDateKey(vx.date_epoch || vx.date),
                combinedText: text,
                allPhotos: photos,
              });
            }
          }
          return;
        }

        const pm = rawU.trim().match(xProfileRe);
        if (pm && !reserved.has(pm[1].toLowerCase())) {
          const handle = pm[1];
          const fx = await fetchJsonWithTimeout(`https://api.fxtwitter.com/${encodeURIComponent(handle)}`);
          if (fx?.user && typeof fx.user === 'object') {
            const u = fx.user;
            const screenName = (u.screen_name || handle).trim();
            const bio = typeof u.description === 'string' ? u.description.trim() : '';
            const web = typeof u?.website?.url === 'string' ? u.website.url.trim() : '';
            const combinedText = [bio, web ? `Website: ${web}` : ''].filter(Boolean).join('\n\n');
            hydrated.push({
              sourceUrl: `https://x.com/${screenName}`,
              authorHandle: screenName.toLowerCase(),
              authorName: u.name || screenName,
              authorAvatarUrl: u.avatar_url || undefined,
              authorBannerUrl: u.banner_url || undefined,
              combinedText,
              allPhotos: [],
            });
          }
        }
      })
    );

    return hydrated;
  };

  const handleRunScan = async () => {
    if (!ownerEmail || !ownerPassword) {
      setScanError('Please sign out and sign back in as Owner to refresh your secure session before scanning.');
      return;
    }

    if (parsedSourceUrls.length === 0) {
      setScanError('Paste at least one X/Twitter, Instagram, YouTube, Facebook, or announcement URL first.');
      return;
    }

    setIsScanning(true);
    setScanError('');

    try {
      const clientHydratedThreads = await preHydrateXUrlsInBrowser(parsedSourceUrls);

      const payload: Record<string, unknown> = {
        ownerEmail,
        ownerPassword,
        targetSection: activeSection,
        sourceUrls: parsedSourceUrls,
        combineIntoSingle: parsedSourceUrls.length > 1 ? combineIntoSingle : false,
        ...(clientHydratedThreads.length > 0 ? { clientHydratedThreads } : {}),
      };

      if (activeSection === 'schedules') {
        const todayIso = new Date().toISOString().slice(0, 10);
        payload.existingEvents = existingEvents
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
      } else if (activeSection === 'projects') {
        payload.existingItems = existingProjects.slice(0, 160).map((p) => ({
          id: p.id,
          title: p.title,
          subtitle: `${p.category}${p.year ? ` • ${p.year}` : ''}`,
          ...(p.primaryLink ? { link: p.primaryLink } : {}),
        }));
      } else if (activeSection === 'fanclubs') {
        const items: Array<{ id?: string; title: string; subtitle?: string; link?: string }> = [];
        for (const c of existingFanClubs.slice(0, 100)) {
          items.push({
            id: c.id,
            title: c.name,
            subtitle: c.countryName || c.handle || '',
            ...(c.socials?.[0]?.url ? { link: c.socials[0].url } : {}),
          });
          for (const ev of (c.events || []).slice(0, 12)) {
            items.push({
              id: ev.id,
              title: ev.title,
              subtitle: `${c.name} • ${ev.date}`,
              ...(ev.link ? { link: ev.link } : {}),
            });
          }
        }
        payload.existingItems = items.slice(0, 160);
        payload.existingFanClubs = existingFanClubs.slice(0, 120).map((c) => ({
          id: c.id,
          name: c.name,
          ...(c.handle ? { handle: c.handle } : {}),
        }));
      } else if (activeSection === 'food_support') {
        payload.existingItems = existingFoodProjects.slice(0, 160).map((p) => ({
          id: p.id,
          title: p.title,
          subtitle: `${p.organizerName}${p.eventDate ? ` • ${p.eventDate}` : ''}`,
          ...(p.announcementUrl ? { link: p.announcementUrl } : {}),
        }));
      }

      const response = await fetch('/api/owner/scan-schedules', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setScanError(
          data?.error ||
            (response.status === 405
              ? 'This live site is currently serving static files only (HTTP 405). Redeploy with the updated Cloudflare Worker or run the extractor from your AI Studio app URL.'
              : response.status === 504 || response.status === 502
                ? 'The request timed out while fetching the link. Please try again.'
                : `Could not extract link (HTTP ${response.status}). Please try again.`)
        );
        return;
      }

      setHasScanned(true);
      setScanNote(typeof data.scanNote === 'string' ? data.scanNote : '');
      setWindowLabel(typeof data.windowLabel === 'string' ? data.windowLabel : '');
      setScannedAt(typeof data.scannedAt === 'string' ? data.scannedAt : new Date().toISOString());
      setAddedIds({});
      setDismissedIds({});
      setShowDuplicates(false);
      setFailedImages({});
      setPhotoAddOpenForId(null);
      setPhotoAddInput('');
      setPosterOcrStatus('');
      setOcrBusyCandidateId(null);

      if (activeSection === 'schedules') {
        const extractedEvents: ScannedScheduleCandidate[] = Array.isArray(data.events) ? data.events : [];
        setScheduleCandidates(extractedEvents);

        // Automatically run 100% free built-in poster OCR in the browser when Top Spender / purchasing / winner dates
        // are missing from the text caption and posters are attached.
        const candidatesNeedingPosterOcr = extractedEvents.filter((ev) => {
          const photos = (ev.posterUrls || []).filter((u) => isSafeHttpUrl(u));
          if (photos.length === 0) return false;
          const missingSubPeriods = !ev.purchasing || !ev.winnerAnnouncement;
          if (!missingSubPeriods) return false;
          const mentionsPromo =
            /top\s*spender|lucky\s*fan|ผู้โชคดี|ท็อปสเปนเดอร์|สะสมยอด|กติกา|เงื่อนไข|รายละเอียด|ticket|pre-?order|purchas|winner/i.test(
              `${ev.title || ''} ${ev.description || ''}`
            );
          return mentionsPromo || photos.length >= 2;
        });

        if (candidatesNeedingPosterOcr.length > 0) {
          const todayBkk = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
          void (async () => {
            let enrichedTotal = 0;
            try {
              for (const cand of candidatesNeedingPosterOcr) {
                setOcrBusyCandidateId(cand.id);
                const result = await extractMissingPeriodsFromPostersFree(
                  cand.posterUrls || [],
                  {
                    purchasing: cand.purchasing,
                    registration: cand.registration,
                    winnerAnnouncement: cand.winnerAnnouncement,
                    time: cand.time,
                  },
                  todayBkk,
                  (statusMsg) => setPosterOcrStatus(statusMsg)
                );

                const foundAny = Boolean(
                  result.purchasing || result.registration || result.winnerAnnouncement || result.eventTime
                );
                if (foundAny) {
                  enrichedTotal += 1;
                  setScheduleCandidates((prev) =>
                    prev.map((item) => {
                      if (item.id !== cand.id) return item;
                      return {
                        ...item,
                        ...(result.purchasing && !item.purchasing ? { purchasing: result.purchasing } : {}),
                        ...(result.registration && !item.registration ? { registration: result.registration } : {}),
                        ...(result.winnerAnnouncement && !item.winnerAnnouncement
                          ? { winnerAnnouncement: result.winnerAnnouncement }
                          : {}),
                        ...(result.eventTime && !item.time
                          ? {
                              time: result.eventTime,
                              isAllDay: false,
                              ...(result.eventEndTime ? { endTime: result.eventEndTime } : {}),
                            }
                          : {}),
                      };
                    })
                  );
                }
              }
              if (enrichedTotal > 0) {
                setScanNote((prev) => {
                  const suffix =
                    ' Also read Top Spender / purchasing & winner announcement dates from the attached poster (free built-in OCR).';
                  return prev.includes('free built-in OCR') ? prev : `${prev}${suffix}`;
                });
              }
            } catch {
              // Fail silently — owner can still edit any field manually
            } finally {
              setOcrBusyCandidateId(null);
              setPosterOcrStatus('');
            }
          })();
        }
      } else if (activeSection === 'projects') {
        setProjectCandidates(Array.isArray(data.projects) ? data.projects : []);
      } else if (activeSection === 'fanclubs') {
        const clubsList: ScannedFanClubCandidate[] = Array.isArray(data.fanClubs) ? data.fanClubs : [];
        setFanClubCandidates(clubsList);
        const defaults: Record<string, string> = {};
        for (const item of clubsList) {
          if (item.entryType === 'club_event') {
            defaults[item.id] = item.clubEvent?.matchedClubId || '__create_new__';
          }
        }
        setSelectedClubForEvent(defaults);
      } else {
        setFoodCandidates(Array.isArray(data.foodProjects) ? data.foodProjects : []);
      }
    } catch (err: any) {
      setScanError(err?.message || 'Network error while checking for new updates.');
    } finally {
      setIsScanning(false);
    }
  };

  const handleManualPosterOcr = async (candidate: ScannedScheduleCandidate) => {
    if (ocrBusyCandidateId) return;
    const photos = cleanPhotoList(candidate.posterUrls);
    if (photos.length === 0) return;
    const todayBkk = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
    setOcrBusyCandidateId(candidate.id);
    try {
      const result = await extractMissingPeriodsFromPostersFree(
        photos,
        {
          purchasing: candidate.purchasing,
          registration: candidate.registration,
          winnerAnnouncement: candidate.winnerAnnouncement,
          time: candidate.time,
        },
        todayBkk,
        (statusMsg) => setPosterOcrStatus(statusMsg)
      );
      if (result.purchasing || result.registration || result.winnerAnnouncement || result.eventTime) {
        setScheduleCandidates((prev) =>
          prev.map((item) => {
            if (item.id !== candidate.id) return item;
            return {
              ...item,
              ...(result.purchasing && !item.purchasing ? { purchasing: result.purchasing } : {}),
              ...(result.registration && !item.registration ? { registration: result.registration } : {}),
              ...(result.winnerAnnouncement && !item.winnerAnnouncement
                ? { winnerAnnouncement: result.winnerAnnouncement }
                : {}),
              ...(result.eventTime && !item.time
                ? {
                    time: result.eventTime,
                    isAllDay: false,
                    ...(result.eventEndTime ? { endTime: result.eventEndTime } : {}),
                  }
                : {}),
            };
          })
        );
      }
    } finally {
      setOcrBusyCandidateId(null);
      setPosterOcrStatus('');
    }
  };

  // Photo add/remove helpers across all 4 candidate types
  const handleRemovePhoto = (candidateId: string, photoUrlToRemove: string) => {
    if (activeSection === 'schedules') {
      setScheduleCandidates((prev) =>
        prev.map((c) =>
          c.id === candidateId ? { ...c, posterUrls: (c.posterUrls || []).filter((u) => u !== photoUrlToRemove) } : c
        )
      );
    } else if (activeSection === 'projects') {
      setProjectCandidates((prev) =>
        prev.map((c) =>
          c.id === candidateId ? { ...c, posterUrls: (c.posterUrls || []).filter((u) => u !== photoUrlToRemove) } : c
        )
      );
    } else if (activeSection === 'fanclubs') {
      setFanClubCandidates((prev) =>
        prev.map((c) =>
          c.id === candidateId ? { ...c, posterUrls: (c.posterUrls || []).filter((u) => u !== photoUrlToRemove) } : c
        )
      );
    } else {
      setFoodCandidates((prev) =>
        prev.map((c) =>
          c.id === candidateId ? { ...c, proofPhotos: (c.proofPhotos || []).filter((u) => u !== photoUrlToRemove) } : c
        )
      );
    }
  };

  const handleAddPhoto = (candidateId: string) => {
    const newUrls = parseUrlsFromText(photoAddInput);
    if (newUrls.length === 0) return;
    const mergeUrls = (current: string[] = []) => {
      const merged = [...current];
      for (const u of newUrls) {
        if (!merged.includes(u) && merged.length < 12) merged.push(u);
      }
      return merged;
    };

    if (activeSection === 'schedules') {
      setScheduleCandidates((prev) =>
        prev.map((c) => (c.id === candidateId ? { ...c, posterUrls: mergeUrls(c.posterUrls) } : c))
      );
    } else if (activeSection === 'projects') {
      setProjectCandidates((prev) =>
        prev.map((c) => (c.id === candidateId ? { ...c, posterUrls: mergeUrls(c.posterUrls) } : c))
      );
    } else if (activeSection === 'fanclubs') {
      setFanClubCandidates((prev) =>
        prev.map((c) => (c.id === candidateId ? { ...c, posterUrls: mergeUrls(c.posterUrls) } : c))
      );
    } else {
      setFoodCandidates((prev) =>
        prev.map((c) => (c.id === candidateId ? { ...c, proofPhotos: mergeUrls(c.proofPhotos) } : c))
      );
    }
    setPhotoAddInput('');
    setPhotoAddOpenForId(null);
  };

  const cleanPhotoList = (urls?: string[]) =>
    (urls || []).filter((u) => isSafeHttpUrl(u) && !failedImages[u]);

  const handleApproveSchedule = async (candidate: ScannedScheduleCandidate) => {
    if (addedIds[candidate.id] || approvingId) return;
    setApprovingId(candidate.id);
    try {
      const ok = await onApproveCandidate({
        ...candidate,
        posterUrls: cleanPhotoList(candidate.posterUrls),
      });
      if (ok) setAddedIds((prev) => ({ ...prev, [candidate.id]: true }));
    } finally {
      setApprovingId(null);
    }
  };

  const handleClearProjectBrandImage = (candidateId: string, field: 'avatarUrl' | 'bannerUrl') => {
    setProjectCandidates((prev) =>
      prev.map((c) => (c.id === candidateId ? { ...c, [field]: undefined } : c))
    );
  };

  const handleApproveProjectItem = async (candidate: ScannedProjectCandidate) => {
    if (!onApproveProject || addedIds[candidate.id] || approvingId) return;
    setApprovingId(candidate.id);
    try {
      const ok = await onApproveProject({
        ...candidate,
        avatarUrl:
          candidate.avatarUrl && isSafeHttpUrl(candidate.avatarUrl) && !failedImages[candidate.avatarUrl]
            ? candidate.avatarUrl
            : undefined,
        bannerUrl:
          candidate.bannerUrl && isSafeHttpUrl(candidate.bannerUrl) && !failedImages[candidate.bannerUrl]
            ? candidate.bannerUrl
            : undefined,
        posterUrls: cleanPhotoList(candidate.posterUrls),
      });
      if (ok) setAddedIds((prev) => ({ ...prev, [candidate.id]: true }));
    } finally {
      setApprovingId(null);
    }
  };

  const handleApproveFanClubItem = async (candidate: ScannedFanClubCandidate) => {
    if (!onApproveFanClub || addedIds[candidate.id] || approvingId) return;
    setApprovingId(candidate.id);
    try {
      const chosenClubId =
        candidate.entryType === 'club_event'
          ? selectedClubForEvent[candidate.id] || candidate.clubEvent?.matchedClubId || '__create_new__'
          : undefined;
      const ok = await onApproveFanClub(
        {
          ...candidate,
          posterUrls: cleanPhotoList(candidate.posterUrls),
        },
        chosenClubId === '__create_new__' ? undefined : chosenClubId
      );
      if (ok) setAddedIds((prev) => ({ ...prev, [candidate.id]: true }));
    } finally {
      setApprovingId(null);
    }
  };

  const handleApproveFoodItem = async (candidate: ScannedFoodSupportCandidate) => {
    if (!onApproveFoodSupport || addedIds[candidate.id] || approvingId) return;
    setApprovingId(candidate.id);
    try {
      const ok = await onApproveFoodSupport({
        ...candidate,
        proofPhotos: cleanPhotoList(candidate.proofPhotos),
      });
      if (ok) setAddedIds((prev) => ({ ...prev, [candidate.id]: true }));
    } finally {
      setApprovingId(null);
    }
  };

  const handleApproveAllNew = async () => {
    if (pendingNewItems.length === 0 || isApprovingAll) return;
    setIsApprovingAll(true);
    try {
      if (activeSection === 'schedules') {
        for (const item of scheduleCandidates) {
          if (dismissedIds[item.id] || item.isPossibleDuplicate || addedIds[item.id]) continue;
          const ok = await onApproveCandidate({ ...item, posterUrls: cleanPhotoList(item.posterUrls) });
          if (ok) setAddedIds((prev) => ({ ...prev, [item.id]: true }));
        }
      } else if (activeSection === 'projects' && onApproveProject) {
        for (const item of projectCandidates) {
          if (dismissedIds[item.id] || item.isPossibleDuplicate || addedIds[item.id]) continue;
          const ok = await onApproveProject({
            ...item,
            avatarUrl:
              item.avatarUrl && isSafeHttpUrl(item.avatarUrl) && !failedImages[item.avatarUrl]
                ? item.avatarUrl
                : undefined,
            bannerUrl:
              item.bannerUrl && isSafeHttpUrl(item.bannerUrl) && !failedImages[item.bannerUrl]
                ? item.bannerUrl
                : undefined,
            posterUrls: cleanPhotoList(item.posterUrls),
          });
          if (ok) setAddedIds((prev) => ({ ...prev, [item.id]: true }));
        }
      } else if (activeSection === 'fanclubs' && onApproveFanClub) {
        for (const item of fanClubCandidates) {
          if (dismissedIds[item.id] || item.isPossibleDuplicate || addedIds[item.id]) continue;
          const chosen =
            item.entryType === 'club_event'
              ? selectedClubForEvent[item.id] || item.clubEvent?.matchedClubId || '__create_new__'
              : undefined;
          const ok = await onApproveFanClub(
            { ...item, posterUrls: cleanPhotoList(item.posterUrls) },
            chosen === '__create_new__' ? undefined : chosen
          );
          if (ok) setAddedIds((prev) => ({ ...prev, [item.id]: true }));
        }
      } else if (activeSection === 'food_support' && onApproveFoodSupport) {
        for (const item of foodCandidates) {
          if (dismissedIds[item.id] || item.isPossibleDuplicate || addedIds[item.id]) continue;
          const ok = await onApproveFoodSupport({ ...item, proofPhotos: cleanPhotoList(item.proofPhotos) });
          if (ok) setAddedIds((prev) => ({ ...prev, [item.id]: true }));
        }
      }
    } finally {
      setIsApprovingAll(false);
    }
  };

  const handleDismiss = (id: string) => {
    setDismissedIds((prev) => ({ ...prev, [id]: true }));
  };

  const renderPhotoGallery = (candidateId: string, title: string, rawUrls: string[] | undefined, isAdded: boolean) => {
    const activePhotos = cleanPhotoList(rawUrls);
    return (
      <div className="space-y-1.5">
        {activePhotos.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {activePhotos.map((photoUrl, pIdx) => (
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
                    alt={`${title} photo ${pIdx + 1}`}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    onError={() => setFailedImages((prev) => ({ ...prev, [photoUrl]: true }))}
                    className="w-full h-full object-contain bg-slate-100 dark:bg-slate-900"
                  />
                </button>
                {!isAdded && (
                  <button
                    type="button"
                    onClick={() => handleRemovePhoto(candidateId, photoUrl)}
                    className="absolute top-1 right-1 w-5 h-5 rounded-full bg-slate-900/75 hover:bg-rose-600 text-white flex items-center justify-center opacity-85 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer"
                    title="Remove this photo"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
                <span className="absolute bottom-0.5 left-1 text-[9px] font-bold px-1 rounded bg-slate-900/70 text-white">
                  {pIdx + 1}/{activePhotos.length}
                </span>
              </div>
            ))}
          </div>
        )}

        {!isAdded && (
          <div>
            {photoAddOpenForId === candidateId ? (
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
                  onClick={() => handleAddPhoto(candidateId)}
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
                  setPhotoAddOpenForId(candidateId);
                  setPhotoAddInput('');
                }}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>
                  {activePhotos.length > 0 ? 'Add another photo URL' : 'Attach photo URL(s) from post/carousel'}
                </span>
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-5 bg-slate-900/65 backdrop-blur-sm">
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200/80 dark:border-slate-700 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-emerald-50 via-teal-50/70 to-sky-50 dark:from-slate-800 dark:via-slate-800 dark:to-slate-800 border-b border-emerald-100 dark:border-slate-700 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <Link2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-extrabold text-[#1A3668] dark:text-white tracking-tight">
                  {sectionMeta.modalTitle}
                </h2>
                <span className="inline-flex items-center gap-1 text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800">
                  <Crown className="w-3 h-3" />
                  Owner Only
                </span>
                <span className="inline-flex items-center gap-1 text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                  Free Direct Fetch
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                {sectionMeta.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-white/70 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            aria-label="Close scanner"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Target Hub Section Switcher */}
        <div className="px-5 py-2.5 bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto">
          <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500 mr-1 shrink-0">
            Add to:
          </span>
          {(
            [
              { id: 'schedules', label: 'Schedules', icon: Calendar },
              { id: 'projects', label: 'Projects', icon: Film },
              { id: 'fanclubs', label: 'Fan Clubs', icon: Users },
              { id: 'food_support', label: 'Food Support', icon: Truck },
            ] as Array<{ id: ScannerTargetSection; label: string; icon: React.ComponentType<{ className?: string }> }>
          ).map((sec) => {
            const Icon = sec.icon;
            const active = activeSection === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                disabled={isScanning}
                onClick={() => handleSwitchSection(sec.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold border transition-all cursor-pointer shrink-0 ${
                  active
                    ? 'bg-[#1A3668] dark:bg-emerald-600 text-white border-transparent shadow-xs'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-emerald-50 dark:hover:bg-slate-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{sec.label}</span>
              </button>
            );
          })}
        </div>

        {/* Direct Paste Links Controls */}
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-3">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-bold text-[#1A3668] dark:text-sky-300 flex items-center gap-1.5">
                <MessageSquarePlus className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                <span>
                  Paste 1 or more X/Twitter, Instagram, YouTube, or webpage post links (up to 8)
                </span>
                {parsedSourceUrls.length > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-sky-600 text-white text-[10px]">
                    {parsedSourceUrls.length}
                  </span>
                )}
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
              placeholder={sectionMeta.linksPlaceholder}
              className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/40 resize-none font-mono"
            />
            {parsedSourceUrls.length >= 2 && (
              <label className="flex items-center gap-2 px-3 py-2 rounded-xl bg-sky-50/80 dark:bg-sky-950/30 border border-sky-200/80 dark:border-sky-800/60 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={combineIntoSingle}
                  onChange={(e) => setCombineIntoSingle(e.target.checked)}
                  disabled={isScanning}
                  className="w-3.5 h-3.5 rounded accent-sky-600 cursor-pointer shrink-0"
                />
                <span className="text-[11px] font-semibold text-[#1A3668] dark:text-sky-200">
                  Combine all {parsedSourceUrls.length} links into 1 {sectionMeta.itemNounSingular} (merges all photos &amp; details even across different accounts/platforms)
                </span>
              </label>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {parsedSourceUrls.length > 0
                  ? `${parsedSourceUrls.length} valid link${parsedSourceUrls.length === 1 ? '' : 's'} detected — same-author posts from the same campaign auto-merge into 1 item with all photos.`
                  : 'Supports separate posts at once OR multiple posts from the same campaign/thread.'}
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
                    <span>{sectionMeta.linkBtnLabel} &amp; Photos</span>
                  </>
                )}
              </button>
            </div>
          </div>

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
              <div className="w-12 h-12 mx-auto rounded-2xl bg-sky-50 dark:bg-sky-950/50 border border-sky-200/70 dark:border-sky-800 flex items-center justify-center text-sky-600 dark:text-sky-400 mb-3">
                <Link2 className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-extrabold text-slate-800 dark:text-white">
                Paste any X/Twitter, Instagram, YouTube, or webpage link above
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1.5 leading-relaxed">
                {sectionMeta.emptyReadyDescLinks}
              </p>
            </div>
          )}

          {isScanning && (
            <div className="text-center py-12 px-4">
              <RefreshCw className="w-8 h-8 mx-auto text-sky-600 dark:text-sky-400 animate-spin mb-3" />
              <p className="text-sm font-bold text-slate-800 dark:text-white">
                Reading full post/thread text &amp; pulling all attached photos...
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Preserving original-language details, extracting dates/links &amp; photos, and checking for duplicates.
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
                      {newItems.length} new {newItems.length === 1 ? sectionMeta.itemNounSingular : sectionMeta.itemNounPlural} extracted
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
                  {duplicateItems.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowDuplicates((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px] font-bold cursor-pointer"
                    >
                      {showDuplicates ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      <span>
                        {showDuplicates ? 'Hide' : 'Show'} {sectionMeta.existingLabel} ({duplicateItems.length})
                      </span>
                    </button>
                  )}

                  {pendingNewItems.length >= 2 && (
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
                          : `Approve All New (${pendingNewItems.length})`}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {posterOcrStatus && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-sky-50/90 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 text-xs font-semibold text-sky-800 dark:text-sky-200">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0 text-sky-600 dark:text-sky-400" />
                  <span>{posterOcrStatus}</span>
                </div>
              )}

              {/* Empty Results */}
              {displayedIdsSet.size === 0 ? (
                <div className="text-center py-8 px-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 space-y-2.5">
                  <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                    {duplicateItems.length > 0
                      ? `Every link extracted is already in your ${sectionMeta.label}`
                      : `No new ${sectionMeta.itemNounPlural} waiting for approval`}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                    {duplicateItems.length > 0
                      ? `Click "Show ${sectionMeta.existingLabel}" above if you still want to review or re-add it.`
                      : 'Paste another public X/Twitter, Instagram, YouTube, or webpage link above to extract its details and photos.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {/* ================================================= */}
                  {/* 1. SCHEDULES CANDIDATES                           */}
                  {/* ================================================= */}
                  {activeSection === 'schedules' &&
                    scheduleCandidates
                      .filter((ev) => displayedIdsSet.has(ev.id))
                      .map((ev) => {
                        const isAdded = Boolean(addedIds[ev.id]);
                        const isBusy = approvingId === ev.id;
                        const safeLink = isSafeHttpUrl(ev.link) ? ev.link : '';
                        const safeThreadLinks = (ev.threadLinks || []).filter((u) => isSafeHttpUrl(u));
                        const activePosters = cleanPhotoList(ev.posterUrls);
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

                                <h4 className="text-sm sm:text-[15px] font-extrabold text-[#1A3668] dark:text-white leading-snug">
                                  {ev.title}
                                </h4>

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

                                {ev.description && (
                                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap break-words">
                                    {ev.description}
                                  </p>
                                )}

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
                                        {ev.registration.endTime ? ` (${ev.registration.endTime})` : ''}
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
                                        {ev.purchasing.endTime ? ` (${ev.purchasing.endTime})` : ''}
                                      </span>
                                    )}
                                    {ev.winnerAnnouncement && (
                                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800">
                                        <Trophy className="w-3 h-3" />
                                        Winners: {ev.winnerAnnouncement.date || 'TBA'}
                                        {ev.winnerAnnouncement.time ? ` (${ev.winnerAnnouncement.time})` : ''}
                                      </span>
                                    )}
                                  </div>
                                )}

                                {renderPhotoGallery(ev.id, ev.title, ev.posterUrls, isAdded)}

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

                              {!isAdded && (
                                <div className="flex sm:flex-col items-stretch gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleApproveSchedule(ev)}
                                    disabled={isBusy || isApprovingAll}
                                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold shadow-xs cursor-pointer transition-all"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>{isBusy ? 'Saving...' : 'Approve & Add'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onEditCandidate({ ...ev, posterUrls: cleanPhotoList(ev.posterUrls) })
                                    }
                                    disabled={isBusy || isApprovingAll}
                                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[#1A3668] dark:text-slate-200 border border-slate-200 dark:border-slate-600 text-xs font-bold cursor-pointer transition-all"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                    <span>Edit First</span>
                                  </button>
                                  {activePosters.length > 0 && (!ev.purchasing || !ev.winnerAnnouncement) && (
                                    <button
                                      type="button"
                                      onClick={() => handleManualPosterOcr(ev)}
                                      disabled={Boolean(ocrBusyCandidateId) || isBusy || isApprovingAll}
                                      className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-50 dark:bg-sky-950/50 hover:bg-sky-100 dark:hover:bg-sky-900/60 disabled:opacity-60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 text-xs font-bold cursor-pointer transition-all"
                                    >
                                      <RefreshCw className={`w-3.5 h-3.5 ${ocrBusyCandidateId === ev.id ? 'animate-spin' : ''}`} />
                                      <span>{ocrBusyCandidateId === ev.id ? 'Reading...' : 'Read Posters (Free)'}</span>
                                    </button>
                                  )}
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

                  {/* ================================================= */}
                  {/* 2. PROJECTS CANDIDATES                            */}
                  {/* ================================================= */}
                  {activeSection === 'projects' &&
                    projectCandidates
                      .filter((p) => displayedIdsSet.has(p.id))
                      .map((proj) => {
                        const isAdded = Boolean(addedIds[proj.id]);
                        const isBusy = approvingId === proj.id;
                        const artistInfo = MEMBER_LABELS[proj.artist] || MEMBER_LABELS.jimmysea;
                        const activePhotos = cleanPhotoList(proj.posterUrls);

                        return (
                          <div
                            key={proj.id}
                            className={`rounded-xl border p-4 transition-all ${
                              isAdded
                                ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/70'
                                : proj.isPossibleDuplicate
                                  ? 'bg-amber-50/40 dark:bg-amber-950/20 border-amber-200/80 dark:border-amber-800/60'
                                  : 'bg-white dark:bg-slate-800/70 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                              <div className="space-y-2.5 flex-1 min-w-0">
                                <div className="flex items-center flex-wrap gap-1.5">
                                  <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-md bg-purple-100 dark:bg-purple-950/70 text-purple-800 dark:text-purple-200">
                                    {PROJECT_CATEGORY_LABELS[proj.category] || proj.category}
                                  </span>
                                  <span className={`text-[10.5px] font-bold px-2 py-0.5 rounded-md border ${artistInfo.badgeClass}`}>
                                    {artistInfo.label}
                                  </span>
                                  <span className="text-[10.5px] font-bold uppercase px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                                    {proj.status}
                                  </span>
                                  {activePhotos.length > 0 && (
                                    <span className="inline-flex items-center gap-1 text-[10.5px] font-bold px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
                                      <Images className="w-3 h-3" />
                                      {activePhotos.length} Photo{activePhotos.length === 1 ? '' : 's'}
                                    </span>
                                  )}
                                  {proj.isPossibleDuplicate && !isAdded && (
                                    <span className="inline-flex items-center gap-1 text-[10.5px] font-bold px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-200 border border-amber-300 dark:border-amber-700">
                                      <AlertTriangle className="w-3 h-3" />
                                      Already in Projects{proj.matchedExistingTitle ? `: "${proj.matchedExistingTitle}"` : ''}
                                    </span>
                                  )}
                                  {isAdded && (
                                    <span className="inline-flex items-center gap-1 text-[10.5px] font-bold px-2 py-0.5 rounded-md bg-emerald-600 text-white">
                                      <CheckCircle2 className="w-3 h-3" />
                                      Added to Projects
                                    </span>
                                  )}
                                </div>

                                <div>
                                  <h4 className="text-sm sm:text-[15px] font-extrabold text-[#1A3668] dark:text-white leading-snug">
                                    {proj.title}
                                  </h4>
                                  {(proj.englishTitle || proj.thaiTitle) && (
                                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                      {[proj.englishTitle, proj.thaiTitle].filter((s) => s && s !== proj.title).join(' • ')}
                                    </p>
                                  )}
                                </div>

                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                                  {(proj.releaseDate || proj.year) && (
                                    <span className="inline-flex items-center gap-1 font-semibold">
                                      <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                                      {proj.releaseDate
                                        ? `Release Date: ${formatDisplayDate(proj.releaseDate)}`
                                        : proj.year}
                                    </span>
                                  )}
                                  {proj.platform && (
                                    <span className="inline-flex items-center gap-1">
                                      <Tv className="w-3.5 h-3.5 text-sky-600" />
                                      {proj.platform}
                                    </span>
                                  )}
                                  {proj.role && <span>Role: {proj.role}</span>}
                                  {proj.jimmyRole && <span>🥑 {proj.jimmyRole}</span>}
                                  {proj.seaRole && <span>🌊 {proj.seaRole}</span>}
                                  {proj.director && <span>Dir: {proj.director}</span>}
                                  {proj.episodeCount && <span>{proj.episodeCount}</span>}
                                </div>

                                {((proj.avatarUrl && isSafeHttpUrl(proj.avatarUrl) && !failedImages[proj.avatarUrl]) ||
                                  (proj.bannerUrl && isSafeHttpUrl(proj.bannerUrl) && !failedImages[proj.bannerUrl])) && (
                                  <div className="flex flex-wrap items-center gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700/80">
                                    {proj.avatarUrl && isSafeHttpUrl(proj.avatarUrl) && !failedImages[proj.avatarUrl] && (
                                      <div className="flex items-center gap-2">
                                        <div className="relative group w-11 h-11 rounded-full overflow-hidden border border-slate-200 dark:border-slate-700 bg-white shrink-0">
                                          <button
                                            type="button"
                                            onClick={() => setPreviewPhotoUrl(proj.avatarUrl!)}
                                            className="w-full h-full block cursor-pointer"
                                            title="Preview extracted display photo"
                                          >
                                            <img
                                              src={proj.avatarUrl}
                                              alt={`${proj.title} display photo`}
                                              referrerPolicy="no-referrer"
                                              onError={() => setFailedImages((prev) => ({ ...prev, [proj.avatarUrl!]: true }))}
                                              className="w-full h-full object-cover"
                                            />
                                          </button>
                                          {!isAdded && (
                                            <button
                                              type="button"
                                              onClick={() => handleClearProjectBrandImage(proj.id, 'avatarUrl')}
                                              className="absolute inset-0 bg-slate-900/60 text-white opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity cursor-pointer"
                                              title="Remove display photo"
                                            >
                                              <X className="w-3.5 h-3.5" />
                                            </button>
                                          )}
                                        </div>
                                        <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                                          Display Photo
                                        </span>
                                      </div>
                                    )}

                                    {proj.bannerUrl && isSafeHttpUrl(proj.bannerUrl) && !failedImages[proj.bannerUrl] && (
                                      <div className="flex items-center gap-2 min-w-0">
                                        <div className="relative group w-32 h-11 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-900 shrink-0">
                                          <button
                                            type="button"
                                            onClick={() => setPreviewPhotoUrl(proj.bannerUrl!)}
                                            className="w-full h-full block cursor-pointer"
                                            title="Preview extracted header banner"
                                          >
                                            <img
                                              src={proj.bannerUrl}
                                              alt={`${proj.title} header banner`}
                                              referrerPolicy="no-referrer"
                                              onError={() => setFailedImages((prev) => ({ ...prev, [proj.bannerUrl!]: true }))}
                                              className="w-full h-full object-cover"
                                            />
                                          </button>
                                          {!isAdded && (
                                            <button
                                              type="button"
                                              onClick={() => handleClearProjectBrandImage(proj.id, 'bannerUrl')}
                                              className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-slate-900/75 hover:bg-rose-600 text-white opacity-85 sm:opacity-0 sm:group-hover:opacity-100 flex items-center justify-center transition-opacity cursor-pointer"
                                              title="Remove header banner"
                                            >
                                              <X className="w-2.5 h-2.5" />
                                            </button>
                                          )}
                                        </div>
                                        <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                                          Profile Header
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                )}

                                {proj.description && (
                                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap break-words">
                                    {proj.description}
                                  </p>
                                )}

                                {proj.watchLinks && proj.watchLinks.length > 0 && (
                                  <div className="flex flex-wrap gap-1.5">
                                    {proj.watchLinks.map((wl, idx) =>
                                      isSafeHttpUrl(wl.url) ? (
                                        <a
                                          key={`${wl.url}-${idx}`}
                                          href={wl.url}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 hover:underline"
                                        >
                                          <span>{wl.label || wl.platform || 'Watch / Official'}</span>
                                          <ExternalLink className="w-2.5 h-2.5" />
                                        </a>
                                      ) : null
                                    )}
                                  </div>
                                )}

                                {renderPhotoGallery(proj.id, proj.title, proj.posterUrls, isAdded)}

                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                                  {proj.sourceName && <span>Source: {proj.sourceName}</span>}
                                  {proj.primaryLink && isSafeHttpUrl(proj.primaryLink) && (
                                    <a
                                      href={proj.primaryLink}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
                                    >
                                      <span>Open Source Link</span>
                                      <ExternalLink className="w-3 h-3" />
                                    </a>
                                  )}
                                </div>
                              </div>

                              {!isAdded && (
                                <div className="flex sm:flex-col items-stretch gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleApproveProjectItem(proj)}
                                    disabled={isBusy || isApprovingAll || !onApproveProject}
                                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold shadow-xs cursor-pointer transition-all"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>{isBusy ? 'Saving...' : 'Approve & Add'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDismiss(proj.id)}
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

                  {/* ================================================= */}
                  {/* 3. FAN CLUBS & FAN CLUB EVENTS CANDIDATES         */}
                  {/* ================================================= */}
                  {activeSection === 'fanclubs' &&
                    fanClubCandidates
                      .filter((fc) => displayedIdsSet.has(fc.id))
                      .map((item) => {
                        const isAdded = Boolean(addedIds[item.id]);
                        const isBusy = approvingId === item.id;
                        const isEvent = item.entryType === 'club_event' && Boolean(item.clubEvent);
                        const ev = item.clubEvent;
                        const club = item.club;
                        const actorInfo = MEMBER_LABELS[club.actor] || MEMBER_LABELS.everyone;
                        const chosenClubId =
                          selectedClubForEvent[item.id] ?? ev?.matchedClubId ?? '__create_new__';

                        return (
                          <div
                            key={item.id}
                            className={`rounded-xl border p-4 transition-all ${
                              isAdded
                                ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/70'
                                : item.isPossibleDuplicate
                                  ? 'bg-amber-50/40 dark:bg-amber-950/20 border-amber-200/80 dark:border-amber-800/60'
                                  : 'bg-white dark:bg-slate-800/70 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                              <div className="space-y-2.5 flex-1 min-w-0">
                                <div className="flex items-center flex-wrap gap-1.5">
                                  <span
                                    className={`text-[10.5px] font-bold px-2 py-0.5 rounded-md ${
                                      isEvent
                                        ? 'bg-pink-100 dark:bg-pink-950/70 text-pink-800 dark:text-pink-200'
                                        : 'bg-indigo-100 dark:bg-indigo-950/70 text-indigo-800 dark:text-indigo-200'
                                    }`}
                                  >
                                    {isEvent && ev
                                      ? `Fan Club Event • ${FANCLUB_EVENT_CATEGORY_LABELS[ev.category] || 'Event'}`
                                      : `🌍 Fan Club Directory (${club.flagEmoji || '🌐'} ${club.countryName})`}
                                  </span>
                                  <span className={`text-[10.5px] font-bold px-2 py-0.5 rounded-md border ${actorInfo.badgeClass}`}>
                                    {actorInfo.label}
                                  </span>
                                  {item.isPossibleDuplicate && !isAdded && (
                                    <span className="inline-flex items-center gap-1 text-[10.5px] font-bold px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-200 border border-amber-300 dark:border-amber-700">
                                      <AlertTriangle className="w-3 h-3" />
                                      Already exists{item.matchedExistingTitle ? `: "${item.matchedExistingTitle}"` : ''}
                                    </span>
                                  )}
                                  {isAdded && (
                                    <span className="inline-flex items-center gap-1 text-[10.5px] font-bold px-2 py-0.5 rounded-md bg-emerald-600 text-white">
                                      <CheckCircle2 className="w-3 h-3" />
                                      {isEvent ? 'Event Saved to Fan Club' : 'Added to Fan Clubs'}
                                    </span>
                                  )}
                                </div>

                                <h4 className="text-sm sm:text-[15px] font-extrabold text-[#1A3668] dark:text-white leading-snug">
                                  {isEvent && ev ? ev.title : club.name}
                                  {!isEvent && club.handle && (
                                    <span className="ml-2 text-xs font-semibold text-sky-600 dark:text-sky-400">
                                      {club.handle}
                                    </span>
                                  )}
                                </h4>

                                {isEvent && ev ? (
                                  <>
                                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                                      <span className="inline-flex items-center gap-1.5 font-semibold">
                                        <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                                        {formatDisplayDate(ev.date)}
                                        {ev.endDate ? ` – ${formatDisplayDate(ev.endDate)}` : ''}
                                      </span>
                                      {ev.time && (
                                        <span className="inline-flex items-center gap-1">
                                          <Clock className="w-3.5 h-3.5 text-sky-600" />
                                          {ev.time}
                                        </span>
                                      )}
                                      {ev.location && (
                                        <span className="inline-flex items-center gap-1.5 flex-wrap">
                                          <MapPin className="w-3.5 h-3.5 text-rose-500" />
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

                                    {/* Attach to existing Fan Club or Create New */}
                                    {!isAdded && (
                                      <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center gap-2">
                                        <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 shrink-0">
                                          Attach event to Fan Club:
                                        </label>
                                        <select
                                          value={chosenClubId}
                                          onChange={(e) =>
                                            setSelectedClubForEvent((prev) => ({
                                              ...prev,
                                              [item.id]: e.target.value,
                                            }))
                                          }
                                          className="flex-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                                        >
                                          <option value="__create_new__">
                                            + Create New Fan Club (&ldquo;{ev.clubName || club.name}&rdquo;)
                                          </option>
                                          {existingFanClubs.map((existing) => (
                                            <option key={existing.id} value={existing.id}>
                                              {existing.flagEmoji} {existing.name}
                                              {existing.handle ? ` (${existing.handle})` : ''}
                                            </option>
                                          ))}
                                        </select>
                                      </div>
                                    )}

                                    {ev.description && (
                                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap break-words">
                                        {ev.description}
                                      </p>
                                    )}
                                  </>
                                ) : (
                                  <>
                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                                      <span>
                                        {club.flagEmoji} {club.countryName}
                                        {club.city ? ` • ${club.city}` : ''}
                                      </span>
                                      {club.socials.length > 0 && (
                                        <span>{club.socials.length} social link{club.socials.length === 1 ? '' : 's'}</span>
                                      )}
                                    </div>
                                    {club.description && (
                                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap break-words">
                                        {club.description}
                                      </p>
                                    )}
                                    {club.socials.length > 0 && (
                                      <div className="flex flex-wrap gap-1.5">
                                        {club.socials.map((soc, idx) =>
                                          isSafeHttpUrl(soc.url) ? (
                                            <a
                                              key={`${soc.url}-${idx}`}
                                              href={soc.url}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-lg bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 hover:underline"
                                            >
                                              <span className="uppercase">{soc.label || soc.platform}</span>
                                              <ExternalLink className="w-2.5 h-2.5" />
                                            </a>
                                          ) : null
                                        )}
                                      </div>
                                    )}
                                  </>
                                )}

                                {renderPhotoGallery(
                                  item.id,
                                  isEvent && ev ? ev.title : club.name,
                                  item.posterUrls,
                                  isAdded
                                )}

                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                                  {item.sourceName && <span>Source: {item.sourceName}</span>}
                                  {item.sourceLink && isSafeHttpUrl(item.sourceLink) && (
                                    <a
                                      href={item.sourceLink}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
                                    >
                                      <span>View Post</span>
                                      <ExternalLink className="w-3 h-3" />
                                    </a>
                                  )}
                                </div>
                              </div>

                              {!isAdded && (
                                <div className="flex sm:flex-col items-stretch gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleApproveFanClubItem(item)}
                                    disabled={isBusy || isApprovingAll || !onApproveFanClub}
                                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold shadow-xs cursor-pointer transition-all"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>{isBusy ? 'Saving...' : 'Approve & Add'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDismiss(item.id)}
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

                  {/* ================================================= */}
                  {/* 4. FOOD SUPPORT CANDIDATES                        */}
                  {/* ================================================= */}
                  {activeSection === 'food_support' &&
                    foodCandidates
                      .filter((f) => displayedIdsSet.has(f.id))
                      .map((proj) => {
                        const isAdded = Boolean(addedIds[proj.id]);
                        const isBusy = approvingId === proj.id;
                        const actorInfo = MEMBER_LABELS[proj.actor] || MEMBER_LABELS.everyone;

                        return (
                          <div
                            key={proj.id}
                            className={`rounded-xl border p-4 transition-all ${
                              isAdded
                                ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/70'
                                : proj.isPossibleDuplicate
                                  ? 'bg-amber-50/40 dark:bg-amber-950/20 border-amber-200/80 dark:border-amber-800/60'
                                  : 'bg-white dark:bg-slate-800/70 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                              <div className="space-y-2.5 flex-1 min-w-0">
                                <div className="flex items-center flex-wrap gap-1.5">
                                  <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-md bg-orange-100 dark:bg-orange-950/70 text-orange-800 dark:text-orange-200">
                                    {proj.supportType === 'other' && proj.customSupportType
                                      ? `✨ ${proj.customSupportType}`
                                      : SUPPORT_TYPE_LABELS[proj.supportType] || proj.supportType}
                                  </span>
                                  <span className={`text-[10.5px] font-bold px-2 py-0.5 rounded-md border ${actorInfo.badgeClass}`}>
                                    {actorInfo.label}
                                  </span>
                                  <span className="text-[10.5px] font-bold uppercase px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                                    {proj.status === 'open'
                                      ? '🟢 Open'
                                      : proj.status === 'reached'
                                        ? '🎯 Reached'
                                        : '🎉 Delivered'}
                                  </span>
                                  {proj.isPossibleDuplicate && !isAdded && (
                                    <span className="inline-flex items-center gap-1 text-[10.5px] font-bold px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-200 border border-amber-300 dark:border-amber-700">
                                      <AlertTriangle className="w-3 h-3" />
                                      Already listed{proj.matchedExistingTitle ? `: "${proj.matchedExistingTitle}"` : ''}
                                    </span>
                                  )}
                                  {isAdded && (
                                    <span className="inline-flex items-center gap-1 text-[10.5px] font-bold px-2 py-0.5 rounded-md bg-emerald-600 text-white">
                                      <CheckCircle2 className="w-3 h-3" />
                                      Added to Food Support
                                    </span>
                                  )}
                                </div>

                                <h4 className="text-sm sm:text-[15px] font-extrabold text-[#1A3668] dark:text-white leading-snug">
                                  {proj.title}
                                </h4>

                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                                  <span className="inline-flex items-center gap-1 font-semibold">
                                    <HeartHandshake className="w-3.5 h-3.5 text-emerald-600" />
                                    {proj.flagEmoji || '🇹🇭'} {proj.organizerName}
                                  </span>
                                  {proj.eventName && <span>For: {proj.eventName}</span>}
                                  {proj.eventDate && (
                                    <span className="inline-flex items-center gap-1">
                                      <Calendar className="w-3.5 h-3.5 text-sky-600" />
                                      {formatDisplayDate(proj.eventDate)}
                                    </span>
                                  )}
                                  {proj.deadline && (
                                    <span className="text-amber-700 dark:text-amber-300 font-semibold">
                                      Deadline: {formatDisplayDate(proj.deadline)}
                                    </span>
                                  )}
                                  {proj.location && (
                                    <span className="inline-flex items-center gap-1">
                                      <MapPin className="w-3.5 h-3.5 text-rose-500" />
                                      {proj.location}
                                    </span>
                                  )}
                                </div>

                                {proj.targetAmount > 0 && (
                                  <div className="inline-flex items-center gap-2 text-xs font-bold px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800">
                                    <span>
                                      Goal: {proj.currentAmount.toLocaleString()} / {proj.targetAmount.toLocaleString()} {proj.currency}
                                    </span>
                                  </div>
                                )}

                                {proj.description && (
                                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap break-words">
                                    {proj.description}
                                  </p>
                                )}

                                {renderPhotoGallery(proj.id, proj.title, proj.proofPhotos, isAdded)}

                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                                  {proj.sourceName && <span>Source: {proj.sourceName}</span>}
                                  {proj.hashtags && (
                                    <span className="text-sky-600 dark:text-sky-400 font-medium">{proj.hashtags}</span>
                                  )}
                                  {proj.donationUrl && isSafeHttpUrl(proj.donationUrl) && (
                                    <a
                                      href={proj.donationUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 font-bold text-purple-700 dark:text-purple-400 hover:underline"
                                    >
                                      <span>Donation / Form Link</span>
                                      <ExternalLink className="w-3 h-3" />
                                    </a>
                                  )}
                                  {proj.announcementUrl && isSafeHttpUrl(proj.announcementUrl) && (
                                    <a
                                      href={proj.announcementUrl}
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

                              {!isAdded && (
                                <div className="flex sm:flex-col items-stretch gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleApproveFoodItem(proj)}
                                    disabled={isBusy || isApprovingAll || !onApproveFoodSupport}
                                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold shadow-xs cursor-pointer transition-all"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>{isBusy ? 'Saving...' : 'Approve & Add'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDismiss(proj.id)}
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

            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-slate-50 dark:bg-slate-800/70 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <span>
            {scannedAt
              ? `Last scanned: ${new Date(scannedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
              : 'Visible only to Hub Owner • Admins continue adding items manually'}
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
              alt="Scanned photo preview"
              referrerPolicy="no-referrer"
              className="max-w-full max-h-[82vh] rounded-xl object-contain bg-slate-900 shadow-2xl"
            />
          </div>
        </div>
      )}
    </div>
  );
};
