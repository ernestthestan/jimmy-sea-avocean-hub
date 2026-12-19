import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Calendar as CalendarIcon,
  List as ListIcon,
  Plus,
  Edit2,
  Edit3,
  Trash2,
  MapPin,
  Clock,
  ExternalLink,
  Settings,
  Download,
  Upload,
  Check,
  X,
  Sparkles,
  Search,
  Image as ImageIcon,
  Images,
  RotateCcw,
  Globe,
  Share2,
  AlignLeft,
  AlignCenter,
  AlignRight,
  HeartHandshake,
  Tv,
  Lock,
  Unlock,
  Copy,
  Hash,
  Eye,
  Navigation,
  FileImage,
  ArrowLeft,
  CheckCircle2,
  Bell,
  BellRing,
  Mail,
  Phone,
  MessageCircle,
  CalendarPlus,
  Smartphone,
  Sun,
  Moon,
  Camera,
  Filter,
  Key,
  EyeOff,
  Shield,
  Crown,
  LogOut,
  UserCheck,
  MessageSquare,
  Send,
  Inbox,
  Palette,
  SlidersHorizontal,
  Layers,
  Maximize2,
  Minimize2,
  Expand,
  FileText,
  BookOpen,
  Activity,
  Users,
  Languages,
  Loader2,
  Ticket,
  ClipboardList,
  Truck,
  Film,
  RefreshCw,
  Heart,
  ShoppingBag,
  Link2
} from 'lucide-react';
import {
  testFirestoreConnection,
  startDailyVisitsTracking,
  subscribeToEvents,
  saveEventToFirestore,
  updateEventPosterFitInFirestore,
  deleteEventFromFirestore,
  subscribeToSettings,
  saveSettingsToFirestore,
  subscribeToFanMessages,
  fetchFanMessagesFromFirestore,
  sendFanMessageToFirestore,
  updateFanMessageInFirestore,
  deleteFanMessageFromFirestore,
  subscribeToFanClubs,
  saveFanClubToFirestore,
  deleteFanClubFromFirestore,
  subscribeToFoodProjects,
  saveFoodProjectToFirestore,
  deleteFoodProjectFromFirestore,
  subscribeToCareerProjects,
  saveCareerProjectToFirestore,
  deleteCareerProjectFromFirestore,
  subscribeToActorProfiles,
  saveActorProfilesToFirestore,
  onQuotaExceededChange,
  ensureDefaultAdminAccounts,
  authenticateUserAccount,
  registerAdminAccount,
  approveAdminAccount,
  rejectAdminAccount,
  deleteAdminAccount,
  updateAdminAccountScope,
  createAdminAccountDirectly,
  subscribeToAdminAccounts,
  updateAdminAccountPassword,
  recordAuditLog,
  subscribeToAuditHistory,
  getBangkokDateKey,
  type LiveStats,
  type AdminAccount,
  type AdminCategory,
  type AuditLogEntry
} from './lib/firestoreSync';
import {
  TRANSLATION_LANGUAGES,
  type TranslationLanguage,
  translateText
} from './lib/translateService';
import { compressImageFile, compressDataUrl } from './lib/imageCompression';
import { FanHub } from './components/FanHub';
import type { FanClub, FanClubEvent, FoodSupportProject, ProofMedia } from './types/fanhub';
import { INITIAL_FAN_CLUBS, INITIAL_FOOD_SUPPORT_PROJECTS } from './data/initialFanHubData';
import { ProjectsHub } from './components/ProjectsHub';
import {
  OwnerScheduleScannerModal,
  type ScannerTargetSection,
  type ScannedScheduleCandidate,
  type ScannedProjectCandidate,
  type ScannedFanClubCandidate,
  type ScannedFoodSupportCandidate
} from './components/OwnerScheduleScannerModal';
import type { CareerProject, ActorProfile } from './types/projects';
import { INITIAL_ACTOR_PROFILES } from './data/initialActorProfiles';
import { INITIAL_CAREER_PROJECTS } from './data/initialProjects';
import { AppreciationWall } from './components/AppreciationWall';
import { OfficialHashtagPicker } from './components/OfficialHashtagPicker';
import { HashtagsDisplayCard } from './components/HashtagsDisplayCard';
import { SocialPlatformIcon, resolveOfficialPlatformKey } from './components/SocialPlatformIcon';
import { FreezeWhileModalOpen, useModalPerformanceLock } from './components/FreezeWhileModalOpen';
import { PageLanguageSwitcher } from './components/PageLanguageSwitcher';
import {
  WholePageTranslatorEngine,
  getSavedSiteLanguage,
  saveSiteLanguage,
  type SiteLanguageCode
} from './lib/wholePageTranslator';
import {
  formatOrdinal,
  isEffectiveRecurringYearly,
  getEffectiveRecurrenceType,
  inferRecurringOriginYear,
  resolveDynamicRecurringDisplay,
  addDaysToDateKey,
  replaceEpisodeNumberInText,
  IWASY_AUTO_ID_PREFIX,
  mergeAutoSeriesEpisodes
} from './lib/autoScheduleUtils';

// --- Type Definitions ---
export type UserRole = 'visitor' | 'admin' | 'owner';
export type AccentChoice = 'purple' | 'blue' | 'green';

export type FanMessageCategory = 'calendar' | 'project' | 'fanclub' | 'foodsupport' | 'thanks';

export interface FanMessage {
  id: string;
  senderName: string;
  eventTitle: string; // Used as main title for all types (Event, Project, Fan Club, Food Campaign, or Thank You Note)
  eventDate?: string;
  sourceUrl?: string;
  message: string;
  createdAt: string;
  isRead: boolean;
  category?: FanMessageCategory;
  // Wanna say thanks & Appreciation Wall fields
  thanksTo?: string; // e.g. 'Jimmy & Sea', 'Jimmy', 'Sea', 'Admins & Hub Team', 'Avocean', 'JimmySea Avocean Family'
  approvedForWall?: boolean; // When true, public on Appreciation Wall
  wallApprovedAt?: string;
  // Career Project fields
  projectCategory?: string; // Series, Movie, Music Video, Brand Endorsement, Owned Brand, Other
  projectArtist?: string; // Jimmy & Sea, Jimmy, Sea, Avocean
  projectYear?: string;
  characterNames?: string; // e.g. "Jimmy as Pongpeun, Sea as Pepper"
  // Fan Club Directory fields
  fanClubCountry?: string;
  fanClubCity?: string;
  fanClubEventTitle?: string;
  fanClubEventDate?: string;
  fanClubEventLocation?: string;
  fanClubEventLink?: string;
  // Food Support fields
  foodSupportTarget?: string;
  foodSupportOrganizer?: string;
}

export interface Member {
  id: string;
  name: string;
  emoji: string;
  circleBg: string;
  pillBg: string;
  pillBorder: string;
  textColor: string;
}

export interface WatchPlatform {
  id: string;
  name: string;
  platform: string;
  url: string;
}

export type RecurrenceType = 'birthday' | 'anniversary' | 'yearly';

export interface ScheduleEvent {
  id: string;
  title: string;
  date: string; // Start date YYYY-MM-DD
  endDate?: string; // Optional end date YYYY-MM-DD for multi-day events
  isAllDay?: boolean; // All-day event flag
  isRecurringYearly?: boolean; // Repeats every year on the same month & day
  recurrenceType?: RecurrenceType; // 'birthday' (gold border + cake) | 'anniversary' (red border + hearts) | 'yearly'
  originYear?: number; // Optional birth year / start year so ages & anniversary counts auto-update every year
  time?: string;
  endTime?: string; // Optional end time HH:mm
  timezone?: string;
  location?: string;
  locationUrl?: string; // Google Maps link
  posterUrl?: string; // Image URL or Base64 data URL (primary cover)
  posterUrls?: string[]; // Multiple photos/posters (e.g. seating map, perks chart, teaser posters)
  posterFit?: 'contain' | 'cover'; // Display fit: 'contain' = Auto-fit full photo without crop, 'cover' = Fill container
  members: string[]; // member ids
  category?: string;
  link?: string;
  description?: string;
  hashtags?: string;
  watchPlatforms?: WatchPlatform[];
  notes?: string;
  // Registration Period Fields
  hasRegistration?: boolean;
  registrationStartDate?: string; // YYYY-MM-DD
  registrationStartTime?: string; // e.g. 10:00 AM or 10:00
  registrationEndDate?: string; // YYYY-MM-DD
  registrationEndTime?: string; // e.g. 6:00 PM or 18:00
  registrationTimezone?: string; // e.g. BKK
  registrationUrl?: string; // Link to registration form or ticket platform
  registrationNotes?: string; // Guidelines or instructions
  registrationMedias?: string[]; // Registration posters, tier charts, seating map
  // Purchasing / Top Spender Period Fields
  hasPurchasingPeriod?: boolean;
  purchasingAvailability?: 'available' | 'sold_out'; // Stock / slot availability status
  purchasingStartDate?: string; // YYYY-MM-DD
  purchasingStartTime?: string; // e.g. 10:00 AM or 10:00
  purchasingEndDate?: string; // YYYY-MM-DD
  purchasingEndTime?: string; // e.g. 11:59 PM or 23:59
  purchasingTimezone?: string; // e.g. BKK
  purchasingUrl?: string; // Primary link to purchasing store / campaign / receipt submission (backward compatible)
  purchasingLinks?: PurchasingLinkItem[]; // Multiple online store / purchasing links with labels & notes
  purchasingNotes?: string; // Top Spender rules, minimum purchase, reward tiers
  purchasingMedias?: string[]; // Campaign posters, top spender tier charts, product promo images
  // Winner Announcement Date & Details
  hasWinnerAnnouncement?: boolean;
  winnerAnnouncementDate?: string; // YYYY-MM-DD
  winnerAnnouncementTime?: string; // e.g. 6:00 PM or 18:00
  winnerAnnouncementTimezone?: string; // e.g. BKK
  winnerAnnouncementUrl?: string; // Link to winners post / livestream / announcement page
  winnerAnnouncementNotes?: string; // Winner details & confirmation guidelines
  winnerAnnouncementMedias?: string[]; // Official winner list poster, announcement graphics
  updatedAt?: string;
}

export interface UserReminder {
  id: string;
  eventId: string;
  eventTitle: string;
  eventDate: string;
  userTimezone: string;
  convertedTimeStr: string;
  timingMinutes: number;
  timingLabel: string;
  type: 'calendar' | 'email' | 'sms' | 'whatsapp' | 'browser';
  targetContact?: string;
  createdAt: string;
  milestoneType?: 'main' | 'registration' | 'purchasing' | 'winner';
  milestoneLabel?: string;
}

export type TitleSizeChoice = 'compact' | 'medium' | 'large' | 'xlarge';
export type SubtitleSizeChoice = 'small' | 'medium' | 'large' | 'xlarge';
export type HeaderAlignmentChoice = 'left' | 'center' | 'right';
export type ContainerWidthChoice = 'auto' | 'compact' | 'wide' | 'ultra' | 'full';

export interface AppSettings {
  greeting: string;
  greetingSize?: SubtitleSizeChoice;
  bannerTitle: string;
  bannerTitleSize?: TitleSizeChoice;
  bannerSubtitle: string;
  bannerSubtitleSize?: SubtitleSizeChoice;
  headerAlignment?: HeaderAlignmentChoice;
  containerWidth?: ContainerWidthChoice; // Responsive auto-adjust or customizable screen width
  bannerTag?: string;
  bannerImageUrl: string;
  bannerPhotos?: string[]; // Multiple photos carousel
  bannerFit?: 'cover' | 'contain'; // Cover vs Contain
  bannerHeight?: 'compact' | 'medium' | 'tall' | 'auto'; // Customizable slot height
  bannerPreset: string;
  calendarMediaFit?: 'contain' | 'cover'; // Global default calendar media fit
  websiteIcon?: string;
  ownerPin: string; // Master passcode: full control over banner, settings, members & events
  adminPin: string; // Helper passcode: can only add and edit calendar events
  timeFormat?: '12h' | '24h';
  members: Member[];
  dismissedAutoEventIds?: string[]; // Auto-scheduled series episodes explicitly removed by Owner
}

export interface BannerPreset {
  id: string;
  name: string;
  gradient: string;
}

export interface TimezoneOption {
  code: string;
  label: string;
  offset: string;
  numericOffset: number;
  region: string;
  category: 'Popular Fan Zones' | 'Asia & Pacific' | 'Americas' | 'Europe & Africa' | 'Other';
}

export interface CountryCodeOption {
  country: string;
  code: string;
  flag: string;
}

// --- Country Calling Codes for SMS Reminders ---
const COUNTRY_CODES: CountryCodeOption[] = [
  { country: 'Thailand', code: '+66', flag: '🇹🇭' },
  { country: 'Philippines', code: '+63', flag: '🇵🇭' },
  { country: 'Japan', code: '+81', flag: '🇯🇵' },
  { country: 'South Korea', code: '+82', flag: '🇰🇷' },
  { country: 'Singapore', code: '+65', flag: '🇸🇬' },
  { country: 'Malaysia', code: '+60', flag: '🇲🇾' },
  { country: 'Indonesia', code: '+62', flag: '🇮🇩' },
  { country: 'Taiwan', code: '+886', flag: '🇹🇼' },
  { country: 'Hong Kong', code: '+852', flag: '🇭🇰' },
  { country: 'Vietnam', code: '+84', flag: '🇻🇳' },
  { country: 'United States & Canada', code: '+1', flag: '🇺🇸' },
  { country: 'United Kingdom', code: '+44', flag: '🇬🇧' },
  { country: 'Australia', code: '+61', flag: '🇦🇺' },
  { country: 'Germany', code: '+49', flag: '🇩🇪' },
  { country: 'France', code: '+33', flag: '🇫🇷' },
  { country: 'Italy', code: '+39', flag: '🇮🇹' },
  { country: 'Spain', code: '+34', flag: '🇪🇸' },
  { country: 'Brazil', code: '+55', flag: '🇧🇷' },
  { country: 'India', code: '+91', flag: '🇮🇳' },
  { country: 'Mexico', code: '+52', flag: '🇲🇽' },
  { country: 'Peru', code: '+51', flag: '🇵🇪' }
];

// --- Comprehensive World Timezone Directory ---
const ALL_TIMEZONES: TimezoneOption[] = [
  // Popular fan schedule zones first
  { code: 'BKK', label: 'BKK - Bangkok', offset: 'UTC+7', numericOffset: 7, region: 'Thailand, Vietnam, Jakarta', category: 'Popular Fan Zones' },
  { code: 'JST', label: 'JST - Tokyo', offset: 'UTC+9', numericOffset: 9, region: 'Japan', category: 'Popular Fan Zones' },
  { code: 'KST', label: 'KST - Seoul', offset: 'UTC+9', numericOffset: 9, region: 'South Korea', category: 'Popular Fan Zones' },
  { code: 'PHT', label: 'PHT - Manila', offset: 'UTC+8', numericOffset: 8, region: 'Philippines', category: 'Popular Fan Zones' },
  { code: 'SGT', label: 'SGT - Singapore', offset: 'UTC+8', numericOffset: 8, region: 'Singapore', category: 'Popular Fan Zones' },
  { code: 'MYT', label: 'MYT - Kuala Lumpur', offset: 'UTC+8', numericOffset: 8, region: 'Malaysia', category: 'Popular Fan Zones' },
  { code: 'HKT', label: 'HKT - Hong Kong', offset: 'UTC+8', numericOffset: 8, region: 'Hong Kong', category: 'Popular Fan Zones' },
  { code: 'TPE', label: 'TPE - Taipei (CST)', offset: 'UTC+8', numericOffset: 8, region: 'Taiwan', category: 'Popular Fan Zones' },
  { code: 'WIB', label: 'WIB - Jakarta', offset: 'UTC+7', numericOffset: 7, region: 'Western Indonesia', category: 'Popular Fan Zones' },
  { code: 'UTC', label: 'UTC - Universal Time', offset: 'UTC+0', numericOffset: 0, region: 'Coordinated Universal Time', category: 'Popular Fan Zones' },
  { code: 'GMT', label: 'GMT/BST - London', offset: 'UTC+0/+1', numericOffset: 1, region: 'United Kingdom, Ireland', category: 'Popular Fan Zones' },
  { code: 'CET', label: 'CET/CEST - Central Europe', offset: 'UTC+1/+2', numericOffset: 2, region: 'Paris, Rome, Berlin, Madrid', category: 'Popular Fan Zones' },
  { code: 'PST', label: 'PST/PDT - US Pacific', offset: 'UTC-8/-7', numericOffset: -7, region: 'Los Angeles, San Francisco, Vancouver', category: 'Popular Fan Zones' },
  { code: 'EST', label: 'EST/EDT - US Eastern', offset: 'UTC-5/-4', numericOffset: -4, region: 'New York, Toronto, Miami', category: 'Popular Fan Zones' },
  { code: 'CST_US', label: 'CST/CDT - US Central', offset: 'UTC-6/-5', numericOffset: -5, region: 'Chicago, Dallas, Mexico City', category: 'Popular Fan Zones' },
  { code: 'PET', label: 'PET - Peru Time', offset: 'UTC-5', numericOffset: -5, region: 'Lima, Peru', category: 'Popular Fan Zones' },
  { code: 'AEST', label: 'AEST - Sydney', offset: 'UTC+10', numericOffset: 10, region: 'Sydney, Melbourne, Brisbane', category: 'Popular Fan Zones' },

  // Asia & Pacific
  { code: 'ICT', label: 'ICT - Indochina Time', offset: 'UTC+7', numericOffset: 7, region: 'Bangkok, Phnom Penh, Vientiane', category: 'Asia & Pacific' },
  { code: 'WITA', label: 'WITA - Central Indonesia', offset: 'UTC+8', numericOffset: 8, region: 'Bali, Makassar', category: 'Asia & Pacific' },
  { code: 'WIT', label: 'WIT - Eastern Indonesia', offset: 'UTC+9', numericOffset: 9, region: 'Jayapura, Maluku', category: 'Asia & Pacific' },
  { code: 'IST', label: 'IST - India Standard Time', offset: 'UTC+5:30', numericOffset: 5.5, region: 'New Delhi, Mumbai, Colombo', category: 'Asia & Pacific' },
  { code: 'NPT', label: 'NPT - Nepal Time', offset: 'UTC+5:45', numericOffset: 5.75, region: 'Kathmandu', category: 'Asia & Pacific' },
  { code: 'PKT', label: 'PKT - Pakistan Standard', offset: 'UTC+5', numericOffset: 5, region: 'Karachi, Islamabad, Tashkent', category: 'Asia & Pacific' },
  { code: 'BST_BD', label: 'BST - Bangladesh Standard', offset: 'UTC+6', numericOffset: 6, region: 'Dhaka, Almaty', category: 'Asia & Pacific' },
  { code: 'MMT', label: 'MMT - Myanmar Time', offset: 'UTC+6:30', numericOffset: 6.5, region: 'Yangon, Naypyidaw', category: 'Asia & Pacific' },
  { code: 'ACST', label: 'ACST - Central Australia', offset: 'UTC+9:30', numericOffset: 9.5, region: 'Adelaide, Darwin', category: 'Asia & Pacific' },
  { code: 'AWST', label: 'AWST - Western Australia', offset: 'UTC+8', numericOffset: 8, region: 'Perth', category: 'Asia & Pacific' },
  { code: 'NZST', label: 'NZST - New Zealand', offset: 'UTC+12/+13', numericOffset: 13, region: 'Auckland, Wellington', category: 'Asia & Pacific' },
  { code: 'FJT', label: 'FJT - Fiji Time', offset: 'UTC+12', numericOffset: 12, region: 'Suva', category: 'Asia & Pacific' },
  { code: 'TOT', label: 'TOT - Tonga Time', offset: 'UTC+13', numericOffset: 13, region: "Nuku'alofa", category: 'Asia & Pacific' },
  { code: 'LINT', label: 'LINT - Line Islands', offset: 'UTC+14', numericOffset: 14, region: 'Kiritimati', category: 'Asia & Pacific' },
  { code: 'CHAST', label: 'CHAST - Chatham Islands', offset: 'UTC+12:45', numericOffset: 12.75, region: 'Chatham Islands', category: 'Asia & Pacific' },

  // Americas
  { code: 'HST', label: 'HST - Hawaii Standard', offset: 'UTC-10', numericOffset: -10, region: 'Honolulu, Tahiti', category: 'Americas' },
  { code: 'AKST', label: 'AKST - Alaska Standard', offset: 'UTC-9', numericOffset: -9, region: 'Anchorage, Juneau', category: 'Americas' },
  { code: 'MST', label: 'MST/MDT - US Mountain', offset: 'UTC-7/-6', numericOffset: -6, region: 'Denver, Phoenix, Calgary', category: 'Americas' },
  { code: 'AST', label: 'AST - Atlantic Standard', offset: 'UTC-4', numericOffset: -4, region: 'Halifax, Santiago, San Juan', category: 'Americas' },
  { code: 'NST', label: 'NST - Newfoundland Time', offset: 'UTC-3:30', numericOffset: -3.5, region: "St. John's", category: 'Americas' },
  { code: 'BRT', label: 'BRT - Brasília Time', offset: 'UTC-3', numericOffset: -3, region: 'São Paulo, Rio de Janeiro', category: 'Americas' },
  { code: 'ART', label: 'ART - Argentina Time', offset: 'UTC-3', numericOffset: -3, region: 'Buenos Aires', category: 'Americas' },
  { code: 'COT', label: 'COT - Colombia Time', offset: 'UTC-5', numericOffset: -5, region: 'Bogotá, Lima, Quito', category: 'Americas' },
  { code: 'SST', label: 'SST - Samoa Standard', offset: 'UTC-11', numericOffset: -11, region: 'Pago Pago, Midway', category: 'Americas' },

  // Europe & Africa & Middle East
  { code: 'WET', label: 'WET - Western European', offset: 'UTC+0', numericOffset: 0, region: 'Lisbon, Casablanca', category: 'Europe & Africa' },
  { code: 'EET', label: 'EET/EEST - Eastern Europe', offset: 'UTC+2/+3', numericOffset: 3, region: 'Athens, Helsinki, Cairo, Istanbul', category: 'Europe & Africa' },
  { code: 'SAST', label: 'SAST - South Africa', offset: 'UTC+2', numericOffset: 2, region: 'Johannesburg, Cape Town', category: 'Europe & Africa' },
  { code: 'EAT', label: 'EAT - East Africa', offset: 'UTC+3', numericOffset: 3, region: 'Nairobi, Addis Ababa', category: 'Europe & Africa' },
  { code: 'GST', label: 'GST - Gulf Standard', offset: 'UTC+4', numericOffset: 4, region: 'Dubai, Abu Dhabi, Muscat', category: 'Europe & Africa' },
  { code: 'AST_ARAB', label: 'AST - Arabia Standard', offset: 'UTC+3', numericOffset: 3, region: 'Riyadh, Doha, Kuwait, Baghdad', category: 'Europe & Africa' },
  { code: 'IRST', label: 'IRST - Iran Standard', offset: 'UTC+3:30', numericOffset: 3.5, region: 'Tehran', category: 'Europe & Africa' },
  { code: 'MSK', label: 'MSK - Moscow Standard', offset: 'UTC+3', numericOffset: 3, region: 'Moscow, Saint Petersburg', category: 'Europe & Africa' },
  { code: 'AZOT', label: 'AZOT - Azores Time', offset: 'UTC-1', numericOffset: -1, region: 'Azores, Cape Verde', category: 'Europe & Africa' },

  // Custom
  { code: 'CUSTOM', label: 'Custom Timezone...', offset: '', numericOffset: 0, region: 'Enter manual code or city', category: 'Other' }
];

const STREAMING_PLATFORM_PRESETS = [
  { name: 'Official Trailer', platform: 'Trailer', icon: 'film', defaultUrl: 'https://youtube.com/@gmmtv' },
  { name: 'GMMTV', platform: 'YouTube', icon: 'youtube', defaultUrl: 'https://youtube.com/@gmmtv' },
  { name: 'GMMTV', platform: 'Facebook', icon: 'facebook', defaultUrl: 'https://facebook.com/gmmtvofficial' },
  { name: 'TrueID', platform: 'TrueID', icon: 'tv', defaultUrl: 'https://trueid.net' },
  { name: 'WeTV', platform: 'WeTV Thailand', icon: 'tv', defaultUrl: 'https://wetv.vip' },
  { name: 'iQIYI', platform: 'iQIYI', icon: 'tv', defaultUrl: 'https://iq.com' },
  { name: 'AIS PLAY', platform: 'AIS PLAY', icon: 'tv', defaultUrl: 'https://aisplay.ais.co.th' },
  { name: 'TikTok', platform: 'TikTok Live', icon: 'tv', defaultUrl: 'https://tiktok.com/@gmmtvofficial' },
  { name: 'X / Twitter', platform: 'Space / Live', icon: 'tv', defaultUrl: 'https://x.com/gmmtvofficial' }
];

export interface DetectedPlatformInfo {
  name: string;
  platform: string;
  categoryTag?: string;
}

// Automatically detect website/platform name and channel from any URL
export function detectPlatformFromUrl(url: string): DetectedPlatformInfo {
  const trimmed = (url || '').trim().toLowerCase();
  if (!trimmed) {
    return { name: 'GMMTV', platform: 'YouTube' };
  }

  // 0. Official Trailer / Teaser
  if (trimmed.includes('trailer') || trimmed.includes('teaser') || trimmed.includes('pilot')) {
    const isGMMTV = trimmed.includes('gmmtv');
    return {
      name: isGMMTV ? 'GMMTV Official Trailer' : 'Official Trailer',
      platform: 'Trailer',
      categoryTag: 'Trailer'
    };
  }

  // 1. YouTube
  if (trimmed.includes('youtube.com') || trimmed.includes('youtu.be')) {
    if (trimmed.includes('gmmtv')) {
      return { name: 'GMMTV', platform: 'YouTube', categoryTag: 'YouTube' };
    }
    return { name: 'YouTube Stream', platform: 'YouTube', categoryTag: 'YouTube' };
  }

  // 2. Facebook
  if (trimmed.includes('facebook.com') || trimmed.includes('fb.watch') || trimmed.includes('fb.com')) {
    if (trimmed.includes('gmmtv')) {
      return { name: 'GMMTV', platform: 'Facebook', categoryTag: 'Facebook' };
    }
    return { name: 'Facebook Live', platform: 'Facebook', categoryTag: 'Facebook' };
  }

  // 3. X (Twitter)
  if (trimmed.includes('x.com') || trimmed.includes('twitter.com')) {
    if (trimmed.includes('/i/spaces/') || trimmed.includes('/broadcasts/') || trimmed.includes('/space/')) {
      return { name: 'X / Twitter Space', platform: 'Space / Live', categoryTag: 'X Space' };
    }
    if (trimmed.includes('gmmtv')) {
      return { name: 'GMMTV Official', platform: 'X / Twitter', categoryTag: 'X' };
    }
    return { name: 'X / Twitter', platform: 'X / Twitter', categoryTag: 'X' };
  }

  // 4. TrueID
  if (trimmed.includes('trueid.net')) {
    return { name: 'TrueID', platform: 'TrueID', categoryTag: 'TrueID' };
  }

  // 5. WeTV
  if (trimmed.includes('wetv.vip') || trimmed.includes('wetv.com')) {
    return { name: 'WeTV Thailand', platform: 'WeTV Thailand', categoryTag: 'WeTV' };
  }

  // 6. iQIYI
  if (trimmed.includes('iq.com') || trimmed.includes('iqiyi.com')) {
    return { name: 'iQIYI', platform: 'iQIYI', categoryTag: 'iQIYI' };
  }

  // 6b. Viki (Rakuten Viki)
  if (trimmed.includes('viki.com')) {
    return { name: 'Viki', platform: 'Viki', categoryTag: 'Viki' };
  }

  // 6c. Viu
  if (trimmed.includes('viu.com')) {
    return { name: 'Viu', platform: 'Viu', categoryTag: 'Viu' };
  }

  // 6d. GagaOOLala
  if (trimmed.includes('gagaoolala.com')) {
    return { name: 'GagaOOLala', platform: 'GagaOOLala', categoryTag: 'GagaOOLala' };
  }

  // 7. AIS PLAY
  if (trimmed.includes('aisplay.ais.co.th') || trimmed.includes('ais.th')) {
    return { name: 'AIS PLAY', platform: 'AIS PLAY', categoryTag: 'AIS PLAY' };
  }

  // 8. Netflix
  if (trimmed.includes('netflix.com')) {
    return { name: 'Netflix', platform: 'Netflix', categoryTag: 'Netflix' };
  }

  // 9. TikTok
  if (trimmed.includes('tiktok.com')) {
    if (trimmed.includes('/live')) {
      return { name: 'TikTok Live', platform: 'TikTok Live', categoryTag: 'TikTok' };
    }
    return { name: 'TikTok', platform: 'TikTok', categoryTag: 'TikTok' };
  }

  // 10. Instagram
  if (trimmed.includes('instagram.com')) {
    if (trimmed.includes('/live')) {
      return { name: 'Instagram Live', platform: 'Instagram Live', categoryTag: 'Instagram' };
    }
    return { name: 'Instagram', platform: 'Instagram', categoryTag: 'Instagram' };
  }

  // 11. Twitch
  if (trimmed.includes('twitch.tv')) {
    return { name: 'Twitch', platform: 'Twitch Stream', categoryTag: 'Twitch' };
  }

  // 12. Bilibili
  if (trimmed.includes('bilibili.com') || trimmed.includes('bilibili.tv')) {
    return { name: 'Bilibili', platform: 'Bilibili', categoryTag: 'Bilibili' };
  }

  // 13. oneD / One31
  if (trimmed.includes('oned.net') || trimmed.includes('one31.net')) {
    return { name: 'oneD', platform: 'oneD Live', categoryTag: 'oneD' };
  }

  // 14. Bugaboo.tv / Ch7HD
  if (trimmed.includes('bugaboo.tv')) {
    return { name: 'Bugaboo.tv', platform: 'Ch7HD', categoryTag: 'Bugaboo' };
  }

  // 15. Ticket / Event Platforms
  if (trimmed.includes('eventpop.me')) {
    return { name: 'Eventpop', platform: 'Online Event', categoryTag: 'Eventpop' };
  }
  if (trimmed.includes('ticketmelon.com')) {
    return { name: 'Ticketmelon', platform: 'Live Stream', categoryTag: 'Ticketmelon' };
  }
  if (trimmed.includes('thaiticketmajor.com')) {
    return { name: 'ThaiTicketMajor', platform: 'TTM Live', categoryTag: 'ThaiTicketMajor' };
  }

  // 16. Smart Domain Name Fallback
  try {
    const raw = trimmed.startsWith('http://') || trimmed.startsWith('https://') ? trimmed : `https://${trimmed}`;
    const urlObj = new URL(raw);
    const host = urlObj.hostname.replace(/^(www|m|live|stream|web)\./, '');
    const mainName = host.split('.')[0] || 'Live';
    const formatted = mainName.charAt(0).toUpperCase() + mainName.slice(1);
    return { name: formatted, platform: formatted, categoryTag: formatted };
  } catch {
    return { name: 'Live Stream', platform: 'Online' };
  }
}

export interface PopularHashtagItem {
  tag: string;
  category: 'jimmy' | 'sea' | 'avocean' | 'general';
  desc: string;
}

// Quick add hashtags for usually used ones requested by user
export const POPULAR_HASHTAGS: PopularHashtagItem[] = [
  // User requested Jimmy individual hashtags
  { tag: '#jimmyyjp', category: 'jimmy', desc: 'Jimmy Jitaraphol (Official X/IG)' },
  { tag: '#Tiny', category: 'jimmy', desc: 'Jimmy Fandom' },
  // User requested Sea individual hashtags
  { tag: '#Sea_tawinan', category: 'sea', desc: 'Sea Tawinan (Official X/IG)' },
  { tag: '#ChaoTalay', category: 'sea', desc: 'Sea Fandom (English)' },
  { tag: '#ชาวทะเล', category: 'sea', desc: 'Sea Fandom (Thai)' },
  // User requested Avocean fandom & JimmySea couple hashtags
  { tag: '#AVOCEAN', category: 'avocean', desc: 'JimmySea Official Fandom' },
  { tag: '#JimmySea', category: 'avocean', desc: 'Jimmy & Sea Duo' },
  { tag: '#จิมมี่ซี', category: 'avocean', desc: 'JimmySea (Thai)' },
  { tag: '#GMMTV', category: 'general', desc: 'GMMTV Official Agency' }
];

const REMINDER_TIMING_OPTIONS = [
  { minutes: 15, label: '15 minutes before' },
  { minutes: 30, label: '30 minutes before' },
  { minutes: 60, label: '1 hour before' },
  { minutes: 120, label: '2 hours before' },
  { minutes: 1440, label: '1 day before' },
  { minutes: 0, label: 'At event start time' }
];

// --- Default Configuration & Presets ---
const BANNER_PRESETS: BannerPreset[] = [
  {
    id: 'avocean-dream',
    name: 'Avocean Pastel',
    gradient: 'linear-gradient(135deg, #DDD6FE 0%, #BAE6FD 52%, #BBF7D0 100%)'
  },
  {
    id: 'sunset-sea',
    name: 'Ocean Sunset',
    gradient: 'linear-gradient(135deg, #FDE68A 0%, #DDD6FE 50%, #7DD3FC 100%)'
  },
  {
    id: 'twilight-wave',
    name: 'Deep Sea Glow',
    gradient: 'linear-gradient(135deg, #C4B5FD 0%, #93C5FD 50%, #6EE7B7 100%)'
  }
];

// --- User Accent Theme Color Options ---
export const ACCENT_THEMES: Record<
  AccentChoice,
  {
    id: AccentChoice;
    name: string;
    emoji: string;
    colorHex: string;
    hoverHex: string;
    lightBg: string;
    lightText: string;
    badgeBorder: string;
    boxBg: string;
    boxCardBg: string;
    boxBorder: string;
    boxCardBorder: string;
    boxItemBorder: string;
    boxHeading: string;
    boxIcon: string;
    boxPill: string;
    boxLinkText: string;
  }
> = {
  purple: {
    id: 'purple',
    name: 'Jimmy Purple',
    emoji: '🥑',
    colorHex: '#7C3AED',
    hoverHex: '#6D28D9',
    lightBg: 'bg-purple-50 dark:bg-purple-950/50',
    lightText: 'text-purple-700 dark:text-purple-300',
    badgeBorder: 'border-purple-200 dark:border-purple-800',
    boxBg: 'from-purple-50/90 via-violet-50/75 to-purple-50/90 dark:from-purple-950/45 dark:via-violet-950/35 dark:to-purple-950/45',
    boxCardBg: 'from-purple-50/95 via-violet-50/80 to-white dark:from-purple-950/50 dark:via-violet-950/35 dark:to-slate-900/90',
    boxBorder: 'border-purple-200/80 dark:border-purple-800/60',
    boxCardBorder: 'border-purple-300/80 dark:border-purple-700/70',
    boxItemBorder: 'border-purple-200/70 dark:border-purple-800/50',
    boxHeading: 'text-purple-900 dark:text-purple-200',
    boxIcon: 'text-purple-600 dark:text-purple-400',
    boxPill: 'bg-purple-100/90 dark:bg-purple-900/60 text-purple-800 dark:text-purple-200',
    boxLinkText: 'text-purple-700 dark:text-purple-300'
  },
  blue: {
    id: 'blue',
    name: 'Sea Blue',
    emoji: '🌊',
    colorHex: '#0284C7',
    hoverHex: '#0369A1',
    lightBg: 'bg-sky-50 dark:bg-sky-950/50',
    lightText: 'text-sky-700 dark:text-sky-300',
    badgeBorder: 'border-sky-200 dark:border-sky-800',
    boxBg: 'from-sky-50/90 via-blue-50/75 to-sky-50/90 dark:from-sky-950/45 dark:via-blue-950/35 dark:to-sky-950/45',
    boxCardBg: 'from-sky-50/95 via-blue-50/80 to-white dark:from-sky-950/50 dark:via-blue-950/35 dark:to-slate-900/90',
    boxBorder: 'border-sky-200/80 dark:border-sky-800/60',
    boxCardBorder: 'border-sky-300/80 dark:border-sky-700/70',
    boxItemBorder: 'border-sky-200/70 dark:border-sky-800/50',
    boxHeading: 'text-sky-900 dark:text-sky-200',
    boxIcon: 'text-sky-600 dark:text-sky-400',
    boxPill: 'bg-sky-100/90 dark:bg-sky-900/60 text-sky-800 dark:text-sky-200',
    boxLinkText: 'text-sky-700 dark:text-sky-300'
  },
  green: {
    id: 'green',
    name: 'Avocean Green',
    emoji: '💚',
    colorHex: '#16A34A',
    hoverHex: '#15803D',
    lightBg: 'bg-emerald-50 dark:bg-emerald-950/50',
    lightText: 'text-emerald-700 dark:text-emerald-300',
    badgeBorder: 'border-emerald-200 dark:border-emerald-800',
    boxBg: 'from-emerald-50/90 via-green-50/75 to-emerald-50/90 dark:from-emerald-950/45 dark:via-green-950/35 dark:to-emerald-950/45',
    boxCardBg: 'from-emerald-50/95 via-green-50/80 to-white dark:from-emerald-950/50 dark:via-green-950/35 dark:to-slate-900/90',
    boxBorder: 'border-emerald-200/80 dark:border-emerald-800/60',
    boxCardBorder: 'border-emerald-300/80 dark:border-emerald-700/70',
    boxItemBorder: 'border-emerald-200/70 dark:border-emerald-800/50',
    boxHeading: 'text-emerald-900 dark:text-emerald-200',
    boxIcon: 'text-emerald-600 dark:text-emerald-400',
    boxPill: 'bg-emerald-100/90 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200',
    boxLinkText: 'text-emerald-700 dark:text-emerald-300'
  }
};

const DEFAULT_SETTINGS: AppSettings = {
  greeting: 'Hey ErnestTheStan!',
  greetingSize: 'small',
  bannerTitle: 'JIMMY SEA AVOCEAN HUB',
  bannerTitleSize: 'medium',
  bannerSubtitle: 'Official Fan Schedule, Appearances & Trending Projects 🥑🌊💚',
  bannerSubtitleSize: 'medium',
  headerAlignment: 'left',
  containerWidth: 'auto',
  bannerImageUrl: '',
  bannerPhotos: [],
  bannerFit: 'cover',
  bannerHeight: 'medium',
  bannerPreset: 'avocean-dream',
  websiteIcon: 'trio',
  ownerPin: 'ErnestTheStan05!',
  adminPin: 'Avocean2026!',
  timeFormat: '12h',
  members: [
    {
      id: 'jimmy',
      name: 'Jimmy',
      emoji: '🥑',
      circleBg: '#7C3AED',
      pillBg: '#EFE7FF',
      pillBorder: '#C4B5FD',
      textColor: '#1A3668'
    },
    {
      id: 'sea',
      name: 'Sea',
      emoji: '🌊',
      circleBg: '#0284C7',
      pillBg: '#E0F2FE',
      pillBorder: '#93C5FD',
      textColor: '#1A3668'
    },
    {
      id: 'avocean',
      name: 'Avocean',
      emoji: '💚',
      circleBg: '#16A34A',
      pillBg: '#DCFCE7',
      pillBorder: '#86EFAC',
      textColor: '#1A3668'
    }
  ]
};

const SAMPLE_EVENTS: ScheduleEvent[] = [
  {
    id: 'sample-gmmtvnext',
    title: 'GMMTVNEXT: GENERATION HAPPY',
    date: '2026-11-03',
    endDate: '2026-11-05',
    time: '16:00',
    endTime: '20:00',
    timezone: 'BKK',
    location: 'UNION HALL, UNION MALL',
    locationUrl: 'https://maps.google.com/?q=Union+Hall+Union+Mall+Bangkok',
    members: ['jimmy', 'sea', 'avocean'],
    category: 'Event',
    link: 'https://x.com/gmmtvofficial',
    description: 'งานแถลงข่าวเปิดตัวซีรีส์และโปรเจกต์ใหม่ประจำปีของ GMMTV พร้อมการปรากฏตัวของทัพนักแสดงและกิจกรรมสุดพิเศษกับแฟนคลับ\nAnnual GMMTV press conference & showcase featuring lineup reveals, live artist appearances, and exclusive fan interactions.',
    hashtags: '#GMMTVNEXT #GMMTV2027 #JimmySea #Avocean',
    watchPlatforms: [
      { id: 'w1', name: 'GMMTV', platform: 'YouTube', url: 'https://youtube.com/@gmmtv' },
      { id: 'w2', name: 'GMMTV', platform: 'Facebook', url: 'https://facebook.com/gmmtvofficial' }
    ]
  },
  {
    id: 'sample-1',
    title: 'JimmySea Brand Photoshoot & Live Q&A',
    date: '2026-10-30',
    endDate: '2026-10-31',
    time: '18:00',
    endTime: '20:30',
    timezone: 'BKK',
    location: 'Siam Paragon, Bangkok',
    locationUrl: 'https://maps.google.com/?q=Siam+Paragon+Bangkok',
    members: ['jimmy', 'sea', 'avocean'],
    category: 'Event',
    posterUrl: '/assets/aistudio/Screenshot_2026-10-29_160833_2a5e0be1.png',
    link: 'https://x.com',
    description: 'งานเปิดตัวพรีเซนเตอร์แบรนด์อย่างเป็นทางการ พร้อมมุมถ่ายภาพสุดพิเศษและการตอบคำถามแฟนคลับทั่วโลกสดจากพารากอนฮอลล์',
    hashtags: '#JimmySeaLiveQA #JimmySea #Avocean',
    watchPlatforms: [
      { id: 'w3', name: 'GMMTV', platform: 'YouTube', url: 'https://youtube.com/@gmmtv' }
    ]
  },
  {
    id: 'sample-2',
    title: 'Jimmy Solo Clinic Talk & Book Corner',
    date: '2026-10-24',
    time: '14:00',
    timezone: 'BKK',
    location: 'CentralWorld, Bangkok',
    locationUrl: 'https://maps.google.com/?q=CentralWorld+Bangkok',
    members: ['jimmy'],
    category: 'Appearance',
    link: '',
    description: 'คุณหมอจิมมี่ร่วมแบ่งปันสาระความรู้ด้านสุขภาพและการดูแลตนเอง พร้อมแจกลายเซ็นสมุดบันทึกรุ่นลิมิเต็ดเอดิชัน ณ บริเวณชั้น 1 ศูนย์การค้าเซ็นทรัลเวิลด์',
    hashtags: '#DoctorJimmy #JimmyJitaraphol'
  },
  {
    id: 'sample-3',
    title: 'Sea BadmintonDay Charity Match',
    date: '2026-10-26',
    time: '16:30',
    timezone: 'BKK',
    location: 'GMMTV Live Studio',
    locationUrl: '',
    members: ['sea'],
    category: 'Broadcast',
    link: 'https://youtube.com',
    description: 'แมตช์การแข่งขันแบดมินตันนัดพิเศษโดย ซี ทวินันท์ เพื่อระดมทุนสนับสนุนอุปกรณ์กีฬาให้กับเยาวชนที่ขาดแคลน',
    hashtags: '#SeaTawinan #BadmintonDayWithSea',
    watchPlatforms: [
      { id: 'w4', name: 'GMMTV', platform: 'YouTube', url: 'https://youtube.com' }
    ]
  },
  {
    id: 'sample-4',
    title: 'Avocean Halloween Fan Project & Space',
    date: '2026-10-31',
    time: '20:00',
    timezone: 'BKK',
    location: 'X (Twitter) Space',
    locationUrl: '',
    members: ['avocean', 'jimmy', 'sea'],
    category: 'Fan Event',
    link: 'https://x.com',
    description: 'กิจกรรมปาร์ตี้ฮาโลวีนออนไลน์รวมพลชาว Avocean ทั่วทุกมุมโลก พูดคุยใน X Space เปิดตัวลุคคอสตูมสุดเซอร์ไพรส์ และร่วมกิจกรรมแจกของที่ระลึก',
    hashtags: '#AvoceanHalloween2026 #JimmySeaFandom',
    watchPlatforms: [
      { id: 'w5', name: 'X / Twitter', platform: 'Space', url: 'https://x.com' }
    ]
  }
];

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];
const SHORT_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
];
const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const FULL_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const STORAGE_SETTINGS_KEY = 'avocean_calendar_settings_v5';
const STORAGE_EVENTS_KEY = 'avocean_calendar_events_v5';
const STORAGE_ADMIN_KEY = 'avocean_is_admin_v5';
const STORAGE_ROLE_KEY = 'avocean_user_role_v5';
const STORAGE_REMINDERS_KEY = 'avocean_user_reminders_v4';
const STORAGE_DARK_MODE_KEY = 'avocean_dark_mode_v5';

// Helper to format YYYY-MM-DD
const toDateKey = (year: number, month: number, day: number) => {
  const m = String(month + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
};

// Parse YYYY-MM-DD safely in local time
const parseDateKey = (dateStr: string) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
};

// Calculate all YYYY-MM-DD date keys in a range [startDate, endDate]
const getDateRangeKeys = (startDateStr: string, endDateStr?: string): string[] => {
  if (!endDateStr || endDateStr <= startDateStr) {
    return [startDateStr];
  }
  const keys: string[] = [];
  const start = parseDateKey(startDateStr);
  const end = parseDateKey(endDateStr);

  const curr = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  let count = 0;
  while (curr <= end && count < 31) {
    keys.push(toDateKey(curr.getFullYear(), curr.getMonth(), curr.getDate()));
    curr.setDate(curr.getDate() + 1);
    count++;
  }
  return keys.length > 0 ? keys : [startDateStr];
};

// Calculate number of days in an event (1 for single-day, 2 or 3+ for multi-day)
const getEventDaysCount = (startDateStr: string, endDateStr?: string): number => {
  if (!endDateStr || endDateStr <= startDateStr) return 1;
  const start = parseDateKey(startDateStr);
  const end = parseDateKey(endDateStr);
  const diffTime = end.getTime() - start.getTime();
  const diffDays = Math.round(diffTime / (1000 * 3600 * 24)) + 1;
  return Math.max(1, Math.min(31, diffDays));
};

// Leap-year check for Feb 29 recurring dates
const isLeapYear = (year: number): boolean =>
  (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

// Project a YYYY-MM-DD date onto another calendar year (keeps exact month & day; Feb 29 maps to Feb 28 in non-leap years)
const projectDateKeyToYear = (dateStr: string, targetYear: number): string => {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const [, month, day] = parts;
  const safeDay = month === 2 && day === 29 && !isLeapYear(targetYear) ? 28 : day;
  return toDateKey(targetYear, month - 1, safeDay);
};

// Project a yearly recurring event (single-day or multi-day) onto a specific calendar year
const getRecurringDateRangeForYear = (ev: ScheduleEvent, targetYear: number): string[] => {
  const projectedStart = projectDateKeyToYear(ev.date, targetYear);
  const spanDays = getEventDaysCount(ev.date, ev.endDate);
  if (spanDays <= 1) {
    return [projectedStart];
  }
  const endDt = parseDateKey(projectedStart);
  endDt.setDate(endDt.getDate() + spanDays - 1);
  const projectedEnd = toDateKey(endDt.getFullYear(), endDt.getMonth(), endDt.getDate());
  return getDateRangeKeys(projectedStart, projectedEnd);
};

// Get the next upcoming occurrence (YYYY-MM-DD) of a yearly recurring date on or after referenceDateStr
const getNextRecurringDateKey = (dateStr: string, referenceDateStr: string): string => {
  const refYear = parseDateKey(referenceDateStr).getFullYear();
  const thisYearKey = projectDateKeyToYear(dateStr, refYear);
  if (thisYearKey >= referenceDateStr) return thisYearKey;
  return projectDateKeyToYear(dateStr, refYear + 1);
};

// Resolve effective start/end date range for displaying an event in a given calendar year or next upcoming occurrence
const getEffectiveEventDateRange = (
  ev: ScheduleEvent,
  referenceDateStr: string,
  contextYear?: number
): { date: string; endDate?: string } => {
  if (!isEffectiveRecurringYearly(ev)) {
    return { date: ev.date, endDate: ev.endDate };
  }
  const effectiveStart =
    typeof contextYear === 'number'
      ? projectDateKeyToYear(ev.date, contextYear)
      : getNextRecurringDateKey(ev.date, referenceDateStr);
  const spanDays = getEventDaysCount(ev.date, ev.endDate);
  if (spanDays <= 1) {
    return { date: effectiveStart, endDate: undefined };
  }
  const endDt = parseDateKey(effectiveStart);
  endDt.setDate(endDt.getDate() + spanDays - 1);
  return {
    date: effectiveStart,
    endDate: toDateKey(endDt.getFullYear(), endDt.getMonth(), endDt.getDate())
  };
};

// Format full readable date range string (e.g. "Friday, 30 – Saturday, 31 October 2026 (2-Day Event)")
const formatEventFullDateRange = (startDateStr: string, endDateStr?: string): string => {
  const startDt = parseDateKey(startDateStr);
  const startDayName = FULL_DAYS[startDt.getDay()];
  const startDayNum = startDt.getDate();
  const startMonthName = MONTHS[startDt.getMonth()];
  const startYear = startDt.getFullYear();

  if (!endDateStr || endDateStr <= startDateStr) {
    return `${startDayName}, ${startDayNum} ${startMonthName} ${startYear}`;
  }

  const endDt = parseDateKey(endDateStr);
  const endDayName = FULL_DAYS[endDt.getDay()];
  const endDayNum = endDt.getDate();
  const endMonthName = MONTHS[endDt.getMonth()];
  const endYear = endDt.getFullYear();
  const daysCount = getEventDaysCount(startDateStr, endDateStr);

  if (startMonthName === endMonthName && startYear === endYear) {
    return `${startDayName}, ${startDayNum} – ${endDayName}, ${endDayNum} ${startMonthName} ${startYear} (${daysCount}-Day Event)`;
  }

  if (startYear === endYear) {
    return `${startDayName}, ${startDayNum} ${startMonthName} – ${endDayName}, ${endDayNum} ${endMonthName} ${startYear} (${daysCount}-Day Event)`;
  }

  return `${startDayName}, ${startDayNum} ${startMonthName} ${startYear} – ${endDayName}, ${endDayNum} ${endMonthName} ${endYear} (${daysCount}-Day Event)`;
};

// Short format for badges or pills e.g. "30–31 Oct (2D)"
const formatEventShortDateRange = (startDateStr: string, endDateStr?: string): string => {
  const startDt = parseDateKey(startDateStr);
  const startDay = startDt.getDate();
  const startMonth = SHORT_MONTHS[startDt.getMonth()];

  if (!endDateStr || endDateStr <= startDateStr) {
    return `${startDay} ${startMonth}`;
  }

  const endDt = parseDateKey(endDateStr);
  const endDay = endDt.getDate();
  const endMonth = SHORT_MONTHS[endDt.getMonth()];
  const daysCount = getEventDaysCount(startDateStr, endDateStr);

  if (startMonth === endMonth) {
    return `${startDay}–${endDay} ${startMonth} (${daysCount}D)`;
  }
  return `${startDay} ${startMonth} – ${endDay} ${endMonth} (${daysCount}D)`;
};

// Extract all posters/photos for an event, backwards-compatible with legacy single posterUrl,
// and automatically include any Winner Announcement media photos (deduplicated)
export const getEventPosters = (ev: ScheduleEvent): string[] => {
  const combined: string[] = [];
  const pushUnique = (url?: string) => {
    const trimmed = (url || '').trim();
    if (trimmed && !combined.includes(trimmed)) {
      combined.push(trimmed);
    }
  };

  if (ev.posterUrls && ev.posterUrls.length > 0) {
    ev.posterUrls.forEach(pushUnique);
  } else if (ev.posterUrl) {
    pushUnique(ev.posterUrl);
  }

  if (ev.winnerAnnouncementMedias && ev.winnerAnnouncementMedias.length > 0) {
    ev.winnerAnnouncementMedias.forEach(pushUnique);
  }

  return combined;
};

// Helper to compute a simple, fast text checksum for verifying cache freshness
export const computeTextChecksum = (text?: string | null): string => {
  if (!text) return '0_0';
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = (hash << 5) - hash + text.charCodeAt(i);
    hash |= 0;
  }
  return `${text.length}_${hash}`;
};

// Helper to render event description with auto-linked clickable URLs & clean responsive section dividers
const isStandaloneDividerLine = (line: string): boolean =>
  /^[ \t]*([-=_—–─━═*·•]{3,})[ \t]*$/.test(line);

const renderInlineTextWithLinks = (segment: string, keyPrefix: string) => {
  // Match URLs starting with http:// or https://, as well as bare domains like bit.ly/... or register.gmm-tv.com/...
  const urlRegex = /(https?:\/\/[^\s<>"'{}|\\^`]+|(?:www\.|bit\.ly\/|register\.[a-z0-9.-]+)[^\s<>"'{}|\\^`]*)/gi;
  const parts = segment.split(urlRegex);

  return parts.map((part, index) => {
    if (part.match(urlRegex)) {
      // Clean up any trailing punctuation like . , ) > ] ;
      const cleanUrl = part.replace(/[.,)>\];]+$/, '');
      const trailingPunctuation = part.slice(cleanUrl.length);
      const targetHref = cleanUrl.startsWith('http://') || cleanUrl.startsWith('https://')
        ? cleanUrl
        : `https://${cleanUrl}`;

      return (
        <React.Fragment key={`${keyPrefix}-${index}`}>
          <a
            href={targetHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-0.5 text-purple-600 dark:text-purple-400 hover:text-purple-800 dark:hover:text-purple-300 font-bold underline underline-offset-2 break-all"
            onClick={(e) => e.stopPropagation()}
          >
            <span>{cleanUrl}</span>
            <ExternalLink className="w-3 h-3 inline shrink-0 ml-0.5" />
          </a>
          {trailingPunctuation}
        </React.Fragment>
      );
    }
    return <React.Fragment key={`${keyPrefix}-${index}`}>{part}</React.Fragment>;
  });
};

export const renderDescriptionTextWithLinks = (text?: string | null) => {
  if (!text) return null;

  const lines = text.split(/\r?\n/);
  const hasDivider = lines.some((line) => isStandaloneDividerLine(line));
  if (!hasDivider) {
    return renderInlineTextWithLinks(text, 'seg-0');
  }

  const nodes: React.ReactNode[] = [];
  let buffer: string[] = [];
  let blockIdx = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (isStandaloneDividerLine(line)) {
      // Trim extra blank lines immediately before the divider for clean, balanced spacing
      while (buffer.length > 0 && buffer[buffer.length - 1].trim() === '') {
        buffer.pop();
      }
      if (buffer.length > 0) {
        nodes.push(
          <React.Fragment key={`txt-${blockIdx}`}>
            {renderInlineTextWithLinks(buffer.join('\n'), `seg-${blockIdx}`)}
          </React.Fragment>
        );
        blockIdx++;
        buffer = [];
      }
      nodes.push(
        <div
          key={`div-${blockIdx}`}
          role="separator"
          aria-hidden="true"
          className="my-3.5 w-full flex items-center gap-2 select-none"
        >
          <span className="h-px flex-1 bg-gradient-to-r from-transparent via-slate-300 dark:via-slate-600 to-slate-300 dark:to-slate-600" />
          <span className="w-1.5 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600 shrink-0" />
          <span className="h-px flex-1 bg-gradient-to-l from-transparent via-slate-300 dark:via-slate-600 to-slate-300 dark:to-slate-600" />
        </div>
      );
      blockIdx++;
      // Skip extra blank lines immediately after the divider
      while (i + 1 < lines.length && lines[i + 1].trim() === '') {
        i++;
      }
    } else {
      buffer.push(line);
    }
  }

  if (buffer.length > 0) {
    nodes.push(
      <React.Fragment key={`txt-${blockIdx}`}>
        {renderInlineTextWithLinks(buffer.join('\n'), `seg-${blockIdx}`)}
      </React.Fragment>
    );
  }

  return nodes;
};

export interface PurchasingLinkItem {
  label: string;
  url: string;
  note?: string;
}

// Normalize a URL or bare domain (e.g. "shop.line.me/@nolasuperfans" -> "https://shop.line.me/@nolasuperfans")
export const normalizeExternalUrl = (raw?: string): string => {
  const cleaned = (raw || '').trim().replace(/[.,;)"']+$/, '');
  if (!cleaned) return '';
  if (/^https?:\/\//i.test(cleaned)) return cleaned;
  if (/^(?:[a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}(?:\/.*)?$/i.test(cleaned)) {
    return `https://${cleaned}`;
  }
  return cleaned;
};

// Infer a friendly store/app label from a purchasing URL when no custom label was provided
export const inferPurchasingStoreLabel = (url: string): string => {
  const lower = (url || '').toLowerCase();
  if (lower.includes('shop.line.me')) return 'LINE Shopping';
  if (lower.includes('line.me') || lower.includes('lin.ee')) return 'LINE';
  if (lower.includes('shopee.')) return 'Shopee';
  if (lower.includes('lazada.')) return 'Lazada';
  if (lower.includes('tiktok.com')) return 'TikTok Shop';
  if (lower.includes('gmm-tv.com')) return 'GMMTV Shop';
  if (lower.includes('thaiticketmajor.com')) return 'ThaiTicketMajor';
  if (lower.includes('allticket.com')) return 'ALL TICKET';
  if (lower.includes('ticketmelon.com')) return 'Ticketmelon';
  if (lower.includes('eventpop.me')) return 'Eventpop';
  if (lower.includes('konvy.com')) return 'Konvy';
  if (lower.includes('watsons.')) return 'Watsons';
  if (lower.includes('eveandboy.')) return 'EVEANDBOY';
  if (lower.includes('beautrium.')) return 'BEAUTRIUM';
  if (lower.includes('central.co.th')) return 'Central Online';
  if (lower.includes('grab.com')) return 'GrabMart';
  if (lower.includes('7eleven.co.th')) return '7-Eleven ALL Online';
  return '';
};

// Extract one or more store/purchasing links from raw pasted text (supports bare domains, LINE @handles & multi-line bullet lists)
export const extractPurchasingLinksFromInput = (
  rawText: string,
  explicitLabel?: string
): PurchasingLinkItem[] => {
  const results: PurchasingLinkItem[] = [];
  const seen = new Set<string>();
  const urlRegex = /(?:https?:\/\/)?(?:www\.)?(?:[a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}(?:\/[^\s<>()"']*)?/gi;
  const lineHandleRegex = /(?:^|\s)(@[a-zA-Z0-9._-]{2,})/g;
  const segments = (rawText || '')
    .split(/(?:\r?\n|(?=\s+•\s+))/)
    .map((l) => l.trim())
    .filter(Boolean);

  for (const line of segments) {
    const matches = Array.from(line.matchAll(urlRegex));
    if (matches.length === 0) {
      // Support LINE @handles without an explicit domain (e.g. "@nolasuperfans" or "LINE Shopping: @store")
      const handleMatches = Array.from(line.matchAll(lineHandleRegex));
      if (handleMatches.length > 0) {
        const handle = handleMatches[0][1];
        const lowerLine = `${explicitLabel || ''} ${line}`.toLowerCase();
        const isLineShopping = lowerLine.includes('line shopping') || lowerLine.includes('lineshopping');
        const url = isLineShopping
          ? `https://shop.line.me/${handle}`
          : `https://line.me/R/ti/p/${handle}`;
        if (!seen.has(url.toLowerCase())) {
          seen.add(url.toLowerCase());
          let label = (explicitLabel || '').trim();
          const noteParts: string[] = [];
          const handleIdx = line.indexOf(handle);
          const beforeHandle = handleIdx >= 0 ? line.slice(0, handleIdx).trim() : '';
          const afterHandle = handleIdx >= 0 ? line.slice(handleIdx + handle.length).trim() : '';
          if (!label && beforeHandle) {
            label = beforeHandle.replace(/^[\s•·\-*▪▫►➤➜➔→✅🛍️🔗]+/, '').replace(/[:\-–—|]+$/, '').trim();
          }
          if (!label) {
            label = isLineShopping ? 'LINE Shopping' : 'LINE';
          }
          noteParts.push(handle);
          if (afterHandle) {
            const cleanAfter = afterHandle.replace(/^[:\-–—|•·]+/, '').trim();
            if (cleanAfter) noteParts.push(cleanAfter);
          }
          results.push({
            label,
            url,
            ...(noteParts.length > 0 ? { note: noteParts.join(' · ') } : {})
          });
        }
      }
      continue;
    }

    for (const m of matches) {
      const rawMatch = m[0];
      const url = normalizeExternalUrl(rawMatch);
      if (!url || seen.has(url.toLowerCase())) continue;
      seen.add(url.toLowerCase());

      const matchIdx = m.index ?? 0;
      const beforeUrl = line.slice(0, matchIdx).trim();
      const afterUrl = line.slice(matchIdx + rawMatch.length).trim();

      let label = (explicitLabel || '').trim();
      const noteParts: string[] = [];

      if (!label && beforeUrl) {
        const stripped = beforeUrl.replace(/^[\s•·\-*▪▫►➤➜➔→✅🛍️🔗]+/, '').trim();
        const colonIdx = stripped.indexOf(':');
        if (colonIdx > 0) {
          label = stripped.slice(0, colonIdx).trim();
          const afterColon = stripped.slice(colonIdx + 1).trim();
          if (afterColon) noteParts.push(afterColon);
        } else {
          label = stripped.replace(/[:\-–—|]+$/, '').trim();
        }
      }

      if (!label) {
        label = inferPurchasingStoreLabel(url);
      }

      if (afterUrl) {
        const cleanAfter = afterUrl.replace(/^[:\-–—|•·]+/, '').trim();
        if (cleanAfter) noteParts.push(cleanAfter);
      }

      results.push({
        label,
        url,
        ...(noteParts.length > 0 ? { note: noteParts.join(' · ') } : {})
      });
    }
  }

  return results;
};

// Resolve all purchasing store links & physical in-store counters for an event (supports purchasingLinks[] and legacy purchasingUrl)
export const getEventPurchasingLinks = (ev: ScheduleEvent): PurchasingLinkItem[] => {
  if (ev.purchasingLinks && ev.purchasingLinks.length > 0) {
    return ev.purchasingLinks
      .map((item) => ({
        label: (item.label || '').trim(),
        url: normalizeExternalUrl(item.url),
        ...(item.note && item.note.trim() ? { note: item.note.trim() } : {})
      }))
      .filter((item) => Boolean(item.url || item.label));
  }
  if (ev.purchasingUrl && ev.purchasingUrl.trim()) {
    const parsed = extractPurchasingLinksFromInput(ev.purchasingUrl);
    if (parsed.length > 0) return parsed;
    const normalized = normalizeExternalUrl(ev.purchasingUrl);
    return normalized ? [{ label: '', url: normalized }] : [];
  }
  return [];
};

const formatPurchasingLinkButtonLabel = (
  item: PurchasingLinkItem,
  totalLinks: number,
  isClosed: boolean
): string => {
  if (item.label && item.label.trim()) return item.label.trim();
  if (totalLinks === 1) return isClosed ? 'Purchasing Link' : 'Shop / Join Campaign';
  try {
    return new URL(item.url).hostname.replace(/^www\./, '');
  } catch {
    return isClosed ? 'Purchasing Link' : 'Online Store';
  }
};

export interface RegistrationStatusInfo {
  hasReg: boolean;
  status: 'open' | 'upcoming' | 'closed' | 'none';
  statusLabel: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
}

// Convert a UTC millisecond timestamp into a YYYY-MM-DD date string in the specified timezone code
const getDateKeyInTimezone = (nowMs: number, tzCode?: string): string => {
  const offsetMinutes = Math.round(getTimezoneOffsetHours(tzCode) * 60);
  const shifted = new Date(nowMs + offsetMinutes * 60 * 1000);
  return toDateKey(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate());
};

// Convert a date (YYYY-MM-DD), optional time (12h/24h), and timezone code into exact UTC ms
const getPeriodBoundaryUtcMs = (
  dateStr: string | undefined,
  timeStr: string | undefined,
  tzCode: string | undefined,
  boundary: 'start' | 'end'
): number | null => {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim())) return null;
  const [y, mon, d] = dateStr.trim().split('-').map(Number);
  if (!y || !mon || !d) return null;
  const offsetMinutes = Math.round(getTimezoneOffsetHours(tzCode) * 60);
  const trimmedTime = (timeStr || '').trim();
  if (trimmedTime && trimmedTime.toLowerCase() !== 'all day') {
    const [h, m] = parseHourAndMinute(trimmedTime);
    return Date.UTC(y, mon - 1, d, h, m || 0, 0, 0) - offsetMinutes * 60 * 1000;
  }
  if (boundary === 'start') {
    return Date.UTC(y, mon - 1, d, 0, 0, 0, 0) - offsetMinutes * 60 * 1000;
  }
  return Date.UTC(y, mon - 1, d, 23, 59, 59, 999) - offsetMinutes * 60 * 1000;
};

// Compute registration status based on exact start/end date, time, and timezone
export const getRegistrationStatusInfo = (
  ev: ScheduleEvent,
  _todayStr: string,
  nowMs: number = Date.now()
): RegistrationStatusInfo => {
  if (!ev.hasRegistration && !ev.registrationStartDate && !ev.registrationEndDate) {
    return {
      hasReg: false,
      status: 'none',
      statusLabel: '',
      badgeBg: '',
      badgeText: '',
      badgeBorder: ''
    };
  }

  const startDate = ev.registrationStartDate || '';
  const endDate = ev.registrationEndDate || startDate;
  const tz = ev.registrationTimezone || ev.timezone || 'BKK';

  const startUtcMs = getPeriodBoundaryUtcMs(startDate, ev.registrationStartTime, tz, 'start');
  let endUtcMs = getPeriodBoundaryUtcMs(endDate, ev.registrationEndTime, tz, 'end');
  if (
    startUtcMs !== null &&
    endUtcMs !== null &&
    startDate === endDate &&
    ev.registrationStartTime &&
    ev.registrationEndTime &&
    endUtcMs <= startUtcMs
  ) {
    endUtcMs += 24 * 60 * 60 * 1000;
  }

  if (startUtcMs !== null && nowMs < startUtcMs) {
    return {
      hasReg: true,
      status: 'upcoming',
      statusLabel: 'Registration Upcoming',
      badgeBg: 'bg-amber-100 dark:bg-amber-950/80',
      badgeText: 'text-amber-800 dark:text-amber-300',
      badgeBorder: 'border-amber-300 dark:border-amber-700'
    };
  }

  if (endUtcMs !== null && nowMs >= endUtcMs) {
    return {
      hasReg: true,
      status: 'closed',
      statusLabel: 'Registration Closed',
      badgeBg: 'bg-slate-100 dark:bg-slate-800',
      badgeText: 'text-slate-600 dark:text-slate-400',
      badgeBorder: 'border-slate-200 dark:border-slate-700'
    };
  }

  return {
    hasReg: true,
    status: 'open',
    statusLabel: 'Registration OPEN',
    badgeBg: 'bg-emerald-100 dark:bg-emerald-950/80',
    badgeText: 'text-emerald-800 dark:text-emerald-300',
    badgeBorder: 'border-emerald-300 dark:border-emerald-700'
  };
};

// Format readable registration period label e.g. "1 Nov, 10:00 AM – 5 Nov, 6:00 PM BKK"
export const formatRegistrationSchedule = (ev: ScheduleEvent, is12h: boolean): string => {
  const startD = ev.registrationStartDate;
  const endD = ev.registrationEndDate;
  const startT = ev.registrationStartTime ? (is12h ? formatTime12h(ev.registrationStartTime) : ev.registrationStartTime) : '';
  const endT = ev.registrationEndTime ? (is12h ? formatTime12h(ev.registrationEndTime) : ev.registrationEndTime) : '';
  const tz = ev.registrationTimezone || ev.timezone || 'BKK';

  if (!startD && !endD) return '';

  const formatSingleDate = (dStr: string) => {
    const dt = parseDateKey(dStr);
    return `${dt.getDate()} ${SHORT_MONTHS[dt.getMonth()]}`;
  };

  if (startD && endD && startD !== endD) {
    const sLabel = `${formatSingleDate(startD)}${startT ? ` ${startT}` : ''}`;
    const eLabel = `${formatSingleDate(endD)}${endT ? ` ${endT}` : ''}`;
    return `${sLabel} – ${eLabel} (${tz})`;
  }

  const dateLabel = formatSingleDate(startD || endD || '');
  if (startT && endT) {
    return `${dateLabel}, ${startT} – ${endT} (${tz})`;
  }
  if (startT) {
    return `${dateLabel} at ${startT} (${tz})`;
  }
  return `${dateLabel} (${tz})`;
};

export interface PurchasingStatusInfo {
  hasPurchasing: boolean;
  status: 'open' | 'upcoming' | 'closed' | 'sold_out' | 'none';
  availability: 'available' | 'sold_out';
  isSoldOut: boolean;
  statusLabel: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
}

export const getPurchasingStatusInfo = (
  ev: ScheduleEvent,
  _todayStr: string,
  nowMs: number = Date.now()
): PurchasingStatusInfo => {
  if (!ev.hasPurchasingPeriod && !ev.purchasingStartDate && !ev.purchasingEndDate) {
    return {
      hasPurchasing: false,
      status: 'none',
      availability: 'available',
      isSoldOut: false,
      statusLabel: '',
      badgeBg: '',
      badgeText: '',
      badgeBorder: ''
    };
  }

  const availability: 'available' | 'sold_out' =
    ev.purchasingAvailability === 'sold_out' ? 'sold_out' : 'available';
  const isSoldOut = availability === 'sold_out';

  if (isSoldOut) {
    return {
      hasPurchasing: true,
      status: 'sold_out',
      availability: 'sold_out',
      isSoldOut: true,
      statusLabel: 'Sold Out',
      badgeBg: 'bg-red-100 dark:bg-red-950/80',
      badgeText: 'text-red-700 dark:text-red-300',
      badgeBorder: 'border-red-300 dark:border-red-700'
    };
  }

  const startDate = ev.purchasingStartDate || '';
  const endDate = ev.purchasingEndDate || startDate;
  const tz = ev.purchasingTimezone || ev.timezone || 'BKK';

  const startUtcMs = getPeriodBoundaryUtcMs(startDate, ev.purchasingStartTime, tz, 'start');
  let endUtcMs = getPeriodBoundaryUtcMs(endDate, ev.purchasingEndTime, tz, 'end');
  if (
    startUtcMs !== null &&
    endUtcMs !== null &&
    startDate === endDate &&
    ev.purchasingStartTime &&
    ev.purchasingEndTime &&
    endUtcMs <= startUtcMs
  ) {
    endUtcMs += 24 * 60 * 60 * 1000;
  }

  if (startUtcMs !== null && nowMs < startUtcMs) {
    return {
      hasPurchasing: true,
      status: 'upcoming',
      availability: 'available',
      isSoldOut: false,
      statusLabel: 'Purchasing Starts Soon',
      badgeBg: 'bg-yellow-50 dark:bg-yellow-950/70',
      badgeText: 'text-yellow-800 dark:text-yellow-300',
      badgeBorder: 'border-yellow-300 dark:border-yellow-700'
    };
  }

  if (endUtcMs !== null && nowMs >= endUtcMs) {
    return {
      hasPurchasing: true,
      status: 'closed',
      availability: 'available',
      isSoldOut: false,
      statusLabel: 'Purchasing Closed',
      badgeBg: 'bg-slate-100 dark:bg-slate-800',
      badgeText: 'text-slate-600 dark:text-slate-400',
      badgeBorder: 'border-slate-200 dark:border-slate-700'
    };
  }

  return {
    hasPurchasing: true,
    status: 'open',
    availability: 'available',
    isSoldOut: false,
    statusLabel: 'Purchasing Open · Available',
    badgeBg: 'bg-emerald-100 dark:bg-emerald-950/80',
    badgeText: 'text-emerald-800 dark:text-emerald-300',
    badgeBorder: 'border-emerald-300 dark:border-emerald-700'
  };
};

export const formatPurchasingSchedule = (ev: ScheduleEvent, is12h: boolean): string => {
  const startD = ev.purchasingStartDate;
  const endD = ev.purchasingEndDate;
  const startT = ev.purchasingStartTime ? (is12h ? formatTime12h(ev.purchasingStartTime) : ev.purchasingStartTime) : '';
  const endT = ev.purchasingEndTime ? (is12h ? formatTime12h(ev.purchasingEndTime) : ev.purchasingEndTime) : '';
  const tz = ev.purchasingTimezone || ev.timezone || 'BKK';

  if (!startD && !endD) return '';

  const formatSingleDate = (dStr: string) => {
    const dt = parseDateKey(dStr);
    return `${dt.getDate()} ${SHORT_MONTHS[dt.getMonth()]}`;
  };

  if (startD && endD && startD !== endD) {
    const sLabel = `${formatSingleDate(startD)}${startT ? ` ${startT}` : ''}`;
    const eLabel = `${formatSingleDate(endD)}${endT ? ` ${endT}` : ''}`;
    return `${sLabel} – ${eLabel} (${tz})`;
  }

  const dateLabel = formatSingleDate(startD || endD || '');
  if (startT && endT) {
    return `${dateLabel}, ${startT} – ${endT} (${tz})`;
  }
  if (startT) {
    return `${dateLabel} at ${startT} (${tz})`;
  }
  return `${dateLabel} (${tz})`;
};

export interface WinnerAnnouncementStatusInfo {
  hasWinner: boolean;
  status: 'today' | 'upcoming' | 'past' | 'none';
  statusLabel: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
}

export const getWinnerAnnouncementStatusInfo = (
  ev: ScheduleEvent,
  _todayStr: string,
  nowMs: number = Date.now()
): WinnerAnnouncementStatusInfo => {
  if (!ev.hasWinnerAnnouncement && !ev.winnerAnnouncementDate) {
    return {
      hasWinner: false,
      status: 'none',
      statusLabel: '',
      badgeBg: '',
      badgeText: '',
      badgeBorder: ''
    };
  }

  const announceDate = ev.winnerAnnouncementDate || '';
  const tz = ev.winnerAnnouncementTimezone || ev.timezone || 'BKK';
  const todayInEventTz = getDateKeyInTimezone(nowMs, tz);

  if (announceDate && todayInEventTz === announceDate) {
    return {
      hasWinner: true,
      status: 'today',
      statusLabel: 'Winners Announced TODAY!',
      badgeBg: 'bg-fuchsia-100 dark:bg-fuchsia-950/80',
      badgeText: 'text-fuchsia-800 dark:text-fuchsia-300',
      badgeBorder: 'border-fuchsia-300 dark:border-fuchsia-700'
    };
  }

  if (announceDate && todayInEventTz < announceDate) {
    return {
      hasWinner: true,
      status: 'upcoming',
      statusLabel: 'Winner Reveal Upcoming',
      badgeBg: 'bg-purple-100 dark:bg-purple-950/80',
      badgeText: 'text-purple-800 dark:text-purple-300',
      badgeBorder: 'border-purple-300 dark:border-purple-700'
    };
  }

  return {
    hasWinner: true,
    status: 'past',
    statusLabel: 'Winners Announced',
    badgeBg: 'bg-slate-100 dark:bg-slate-800',
    badgeText: 'text-slate-600 dark:text-slate-400',
    badgeBorder: 'border-slate-200 dark:border-slate-700'
  };
};

export const formatWinnerAnnouncementSchedule = (ev: ScheduleEvent, is12h: boolean): string => {
  const dStr = ev.winnerAnnouncementDate;
  if (!dStr) return '';
  const tStr = ev.winnerAnnouncementTime ? (is12h ? formatTime12h(ev.winnerAnnouncementTime) : ev.winnerAnnouncementTime) : '';
  const tz = ev.winnerAnnouncementTimezone || ev.timezone || 'BKK';
  const dt = parseDateKey(dStr);
  const dateLabel = `${dt.getDate()} ${SHORT_MONTHS[dt.getMonth()]}`;
  return tStr ? `${dateLabel} at ${tStr} (${tz})` : `${dateLabel} (${tz})`;
};

export type ReminderMilestone = 'main' | 'registration' | 'purchasing' | 'winner';

export interface EventMilestoneDetails {
  key: ReminderMilestone;
  label: string;
  badgeLabel: string;
  icon: string;
  date: string;
  time: string;
  timezone: string;
  url?: string;
  notes?: string;
}

export const getEventMilestone = (ev: ScheduleEvent, milestone: ReminderMilestone): EventMilestoneDetails => {
  switch (milestone) {
    case 'purchasing':
      return {
        key: 'purchasing',
        label: 'Purchasing / Top Spender Deadline',
        badgeLabel: 'Top Spender Cut-Off',
        icon: '🛍️',
        date: ev.purchasingEndDate || ev.purchasingStartDate || ev.date,
        time: ev.purchasingEndTime || ev.purchasingStartTime || (ev.isAllDay ? 'All Day' : ev.time || '23:59'),
        timezone: ev.purchasingTimezone || ev.timezone || 'BKK',
        url: ev.purchasingUrl,
        notes: ev.purchasingNotes
      };
    case 'winner':
      return {
        key: 'winner',
        label: 'Winner Announcement Date',
        badgeLabel: 'Winners Reveal',
        icon: '👑',
        date: ev.winnerAnnouncementDate || ev.date,
        time: ev.winnerAnnouncementTime || '18:00',
        timezone: ev.winnerAnnouncementTimezone || ev.timezone || 'BKK',
        url: ev.winnerAnnouncementUrl,
        notes: ev.winnerAnnouncementNotes
      };
    case 'registration':
      return {
        key: 'registration',
        label: 'Registration / Ticket Sales',
        badgeLabel: 'Tickets Opening',
        icon: '🎟️',
        date: ev.registrationStartDate || ev.date,
        time: ev.registrationStartTime || '10:00',
        timezone: ev.registrationTimezone || ev.timezone || 'BKK',
        url: ev.registrationUrl,
        notes: ev.registrationNotes
      };
    case 'main':
    default:
      return {
        key: 'main',
        label: 'Main Event Schedule',
        badgeLabel: 'Live Event',
        icon: '📅',
        date: ev.date,
        time: ev.time || '18:00',
        timezone: ev.timezone || 'BKK',
        url: ev.link,
        notes: ev.description
      };
  }
};

// Get numeric offset in hours for any timezone code
const getTimezoneOffsetHours = (tzCode?: string): number => {
  if (!tzCode) return 7;
  const found = ALL_TIMEZONES.find((t) => t.code === tzCode);
  return found ? found.numericOffset : 7;
};

// Convert 24h or any time string to 12h AM/PM format (e.g. "18:00" -> "6:00 PM")
const formatTime12h = (timeStr?: string): string => {
  if (!timeStr) return '';
  const trimmed = timeStr.trim();
  if (!trimmed) return '';

  // Already has AM / PM
  if (/(am|pm)/i.test(trimmed)) {
    return trimmed.replace(/(\d{1,2}:\d{2})\s*(am|pm)/i, (_, t, p) => `${t} ${p.toUpperCase()}`);
  }

  // Matches "HH:mm" or "H:mm" with optional trailing text (e.g. "18:00 BKK")
  const match = trimmed.match(/^(\d{1,2}):(\d{2})(?:\s+(.+))?$/);
  if (match) {
    let hours = parseInt(match[1], 10);
    const minutes = match[2];
    const trailing = match[3] ? ` ${match[3].trim()}` : '';
    if (!isNaN(hours) && hours >= 0 && hours <= 24) {
      const period = hours >= 12 ? 'PM' : 'AM';
      hours = hours % 12;
      if (hours === 0) hours = 12;
      return `${hours}:${minutes} ${period}${trailing}`;
    }
  }

  // Matches single hour "HH"
  const matchHour = trimmed.match(/^(\d{1,2})(?:\s+(.+))?$/);
  if (matchHour) {
    let hours = parseInt(matchHour[1], 10);
    const trailing = matchHour[2] ? ` ${matchHour[2].trim()}` : '';
    if (!isNaN(hours) && hours >= 0 && hours <= 24) {
      const period = hours >= 12 ? 'PM' : 'AM';
      hours = hours % 12;
      if (hours === 0) hours = 12;
      return `${hours}:00 ${period}${trailing}`;
    }
  }

  return trimmed;
};

// Parse any time string (12h or 24h) to [hour24, minute]
const parseHourAndMinute = (timeStr?: string): [number, number] => {
  if (!timeStr) return [18, 0];
  const trimmed = timeStr.trim();
  // 1. Matches "6:00 PM", "18:00", "06:30 am", etc.
  const match12 = trimmed.match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?/i);
  if (match12) {
    let h = parseInt(match12[1], 10);
    const m = parseInt(match12[2], 10);
    const mer = match12[3]?.toUpperCase();
    if (mer === 'PM' && h < 12) h += 12;
    if (mer === 'AM' && h === 12) h = 0;
    return [isNaN(h) ? 18 : h, isNaN(m) ? 0 : m];
  }
  // 2. Matches hour only with AM/PM e.g. "6 PM", "6PM", "11am"
  const matchHourOnlyAmPm = trimmed.match(/^(\d{1,2})\s*(AM|PM)/i);
  if (matchHourOnlyAmPm) {
    let h = parseInt(matchHourOnlyAmPm[1], 10);
    const mer = matchHourOnlyAmPm[2].toUpperCase();
    if (mer === 'PM' && h < 12) h += 12;
    if (mer === 'AM' && h === 12) h = 0;
    return [isNaN(h) ? 18 : h, 0];
  }
  // 3. Simple colon e.g. "18:00"
  if (trimmed.includes(':')) {
    const [h, m] = trimmed.split(':').map(Number);
    return [isNaN(h) ? 18 : h, isNaN(m) ? 0 : m];
  }
  const h = parseInt(trimmed, 10);
  return [isNaN(h) ? 18 : h, 0];
};

// Time converter between timezones (with 12-hour AM/PM primary output)
const convertEventTimeAndDate = (
  timeStr: string = '18:00',
  fromTzCode: string = 'BKK',
  toTzCode: string = 'BKK',
  dateStr: string = '2026-11-03',
  prefer12h: boolean = true
) => {
  const [h, m] = parseHourAndMinute(timeStr);

  const fromOffset = getTimezoneOffsetHours(fromTzCode);
  const toOffset = getTimezoneOffsetHours(toTzCode);
  const diffHours = toOffset - fromOffset;

  const [y, mon, d] = dateStr.split('-').map(Number);
  const baseUtcMs = Date.UTC(y, mon - 1, d, h, m || 0);
  const convertedMs = baseUtcMs + diffHours * 3600 * 1000;
  const convertedDate = new Date(convertedMs);

  const utcHours = convertedDate.getUTCHours();
  const newM = String(convertedDate.getUTCMinutes()).padStart(2, '0');

  // 12-hour format with AM/PM (e.g. 7:00 PM)
  const period = utcHours >= 12 ? 'PM' : 'AM';
  let h12 = utcHours % 12;
  if (h12 === 0) h12 = 12;
  const convertedTime12 = `${h12}:${newM} ${period}`;
  const convertedTime24 = `${String(utcHours).padStart(2, '0')}:${newM}`;

  const convertedDateStr = toDateKey(
    convertedDate.getUTCFullYear(),
    convertedDate.getUTCMonth(),
    convertedDate.getUTCDate()
  );

  let dayShift = '';
  if (convertedDateStr > dateStr) {
    dayShift = '(+1 day next day)';
  } else if (convertedDateStr < dateStr) {
    dayShift = '(-1 day previous day)';
  }

  return {
    time: prefer12h ? convertedTime12 : convertedTime24,
    time12: convertedTime12,
    time24: convertedTime24,
    date: convertedDateStr,
    dayShift,
    fullDateLabel: `${FULL_DAYS[convertedDate.getUTCDay()]}, ${convertedDate.getUTCDate()} ${SHORT_MONTHS[convertedDate.getUTCMonth()]}`
  };
};

// Calculate duration string e.g. "2 hrs duration" or "1h 30m duration"
const getEventTimeDurationLabel = (startTime?: string, endTime?: string): string | null => {
  if (!startTime || !endTime) return null;
  const [sh, sm] = parseHourAndMinute(startTime);
  const [eh, em] = parseHourAndMinute(endTime);
  let diffMin = (eh * 60 + em) - (sh * 60 + sm);
  if (diffMin <= 0) {
    diffMin += 24 * 60; // Overnight
  }
  const hours = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  if (hours > 0 && mins > 0) {
    return `${hours}h ${mins}m duration`;
  }
  if (hours > 0) {
    return `${hours} hr${hours > 1 ? 's' : ''} duration`;
  }
  return `${mins} mins duration`;
};

// Format event time and timezone in 12-hour format (e.g. "6:00 PM – 8:00 PM BKK" or "6:00 PM BKK")
const formatEventTime = (ev: ScheduleEvent, prefer12h: boolean = true) => {
  if (ev.isAllDay || ev.time?.toLowerCase() === 'all day') {
    return 'All Day';
  }
  if (!ev.time && !ev.endTime) return null;
  const startFmt = ev.time ? (prefer12h ? formatTime12h(ev.time) : ev.time) : '';
  const endFmt = ev.endTime ? (prefer12h ? formatTime12h(ev.endTime) : ev.endTime) : '';
  let timeRange = '';
  if (startFmt && endFmt) {
    timeRange = `${startFmt} – ${endFmt}`;
  } else {
    timeRange = startFmt || endFmt;
  }
  const tz = ev.timezone ? (ev.timezone === 'CST_US' ? 'CST' : ev.timezone) : '';
  if (tz) {
    if (timeRange.toLowerCase().includes(tz.toLowerCase())) {
      return timeRange;
    }
    return `${timeRange} ${tz}`;
  }
  return timeRange;
};

/**
 * Automatically calculates the visitor's device local time for an event
 * e.g. An event at 18:00 BKK (UTC+7) displays in Manila (UTC+8) as 7:00 PM Your Time
 */
const getVisitorLocalTimeLabel = (ev: ScheduleEvent, prefer12h: boolean = true): string | null => {
  if (ev.isAllDay || !ev.time || ev.time.toLowerCase() === 'all day') return null;
  try {
    const fromOffset = getTimezoneOffsetHours(ev.timezone || 'BKK');
    const [h, m] = parseHourAndMinute(ev.time);
    const [y, mon, d] = ev.date.split('-').map(Number);
    const startUtcMs = Date.UTC(y, mon - 1, d, h - fromOffset, m || 0);
    const startDate = new Date(startUtcMs);

    const timeOptions: Intl.DateTimeFormatOptions = {
      hour: 'numeric',
      minute: '2-digit',
      hour12: prefer12h
    };
    const localStartStr = new Intl.DateTimeFormat(undefined, timeOptions).format(startDate);

    let localEndStr = '';
    if (ev.endTime) {
      const [eh, em] = parseHourAndMinute(ev.endTime);
      const endUtcMs = Date.UTC(y, mon - 1, d, eh - fromOffset, em || 0);
      const endDate = new Date(endUtcMs);
      localEndStr = new Intl.DateTimeFormat(undefined, timeOptions).format(endDate);
    }

    const range = localEndStr ? `${localStartStr} – ${localEndStr}` : localStartStr;

    // Check if the date rolled over to next or previous day in visitor's local timezone
    const localDateStr = toDateKey(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
    let dateShift = '';
    if (localDateStr > ev.date) {
      dateShift = ' (+1 day)';
    } else if (localDateStr < ev.date) {
      dateShift = ' (-1 day)';
    }

    return `${range}${dateShift}`;
  } catch {
    return null;
  }
};

// Generate 1-Click Google Calendar URL (Supports Milestones like Purchasing Deadline & Winner Announcement)
const createGoogleCalendarUrl = (ev: ScheduleEvent, milestone: ReminderMilestone = 'main') => {
  const m = getEventMilestone(ev, milestone);
  const fromOffset = getTimezoneOffsetHours(m.timezone);
  const [h, min] = parseHourAndMinute(m.time);
  const [year, month, day] = m.date.split('-').map(Number);

  const utcMs = Date.UTC(year, month - 1, day, h - fromOffset, min || 0);
  const startDate = new Date(utcMs);

  let endDate: Date;
  if (milestone === 'main') {
    const endTargetDateStr = ev.endDate && ev.endDate > ev.date ? ev.endDate : ev.date;
    const [endYear, endMonth, endDay] = endTargetDateStr.split('-').map(Number);
    if (ev.endTime) {
      const [endH, endM] = parseHourAndMinute(ev.endTime);
      endDate = new Date(Date.UTC(endYear, endMonth - 1, endDay, endH - fromOffset, endM || 0));
      if (endDate <= startDate) {
        endDate = new Date(endDate.getTime() + 24 * 3600 * 1000);
      }
    } else {
      const endDurationHours = ev.endDate && ev.endDate > ev.date ? 4 : 2;
      endDate = new Date(Date.UTC(endYear, endMonth - 1, endDay, h - fromOffset + endDurationHours, min || 0));
    }
  } else {
    endDate = new Date(startDate.getTime() + 60 * 60 * 1000);
  }

  const formatUtc = (d: Date) => d.toISOString().replace(/-|:|\.\d\d\d/g, '');

  const startUtc = formatUtc(startDate);
  const endUtc = formatUtc(endDate);

  const eventTitle = milestone === 'main' ? ev.title : `[${m.label}] ${ev.title}`;
  const title = encodeURIComponent(eventTitle);
  const watchLinks = (ev.watchPlatforms || []).map((w) => `${w.name} (${w.platform}): ${w.url}`).join('\n');
  const details = encodeURIComponent(
    `${m.label}\n\n${m.notes ? `Details / Guidelines: ${m.notes}\n\n` : ''}${m.url ? `Link: ${m.url}\n\n` : ''}${ev.description || ''}\n\n${ev.hashtags || ''}\n\nWhere to watch:\n${watchLinks}\n\n${ev.link ? `Event Link: ${ev.link}` : ''}`
  );
  const location = encodeURIComponent(ev.location || '');

  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${startUtc}/${endUtc}&details=${details}&location=${location}`;
};

// Generate and download .ics file (Supports Milestones like Purchasing Deadline & Winner Announcement)
const downloadIcsFile = (ev: ScheduleEvent, reminderMinutes: number = 15, milestone: ReminderMilestone = 'main') => {
  const m = getEventMilestone(ev, milestone);
  const fromOffset = getTimezoneOffsetHours(m.timezone);
  const [h, min] = parseHourAndMinute(m.time);
  const [year, month, day] = m.date.split('-').map(Number);

  const utcMs = Date.UTC(year, month - 1, day, h - fromOffset, min || 0);
  const startDate = new Date(utcMs);

  let endDate: Date;
  if (milestone === 'main') {
    const endTargetDateStr = ev.endDate && ev.endDate > ev.date ? ev.endDate : ev.date;
    const [endYear, endMonth, endDay] = endTargetDateStr.split('-').map(Number);
    if (ev.endTime) {
      const [endH, endM] = parseHourAndMinute(ev.endTime);
      endDate = new Date(Date.UTC(endYear, endMonth - 1, endDay, endH - fromOffset, endM || 0));
      if (endDate <= startDate) {
        endDate = new Date(endDate.getTime() + 24 * 3600 * 1000);
      }
    } else {
      const endDurationHours = ev.endDate && ev.endDate > ev.date ? 4 : 2;
      endDate = new Date(Date.UTC(endYear, endMonth - 1, endDay, h - fromOffset + endDurationHours, min || 0));
    }
  } else {
    endDate = new Date(startDate.getTime() + 60 * 60 * 1000);
  }

  const formatUtc = (d: Date) => d.toISOString().replace(/-|:|\.\d\d\d/g, '');
  const nowUtc = formatUtc(new Date());

  const eventTitle = milestone === 'main' ? ev.title : `[${m.label}] ${ev.title}`;
  const watchLinks = (ev.watchPlatforms || []).map((w) => `${w.name} (${w.platform}): ${w.url}`).join('\\n');
  const descriptionText = `${m.label}\\n\\n${m.notes ? `Details / Guidelines: ${m.notes}\\n\\n` : ''}${m.url ? `Link: ${m.url}\\n\\n` : ''}${(ev.description || '').replace(/\n/g, '\\n')}\\n\\n${ev.hashtags || ''}\\n\\nWatch:\\n${watchLinks}`;

  const icsLines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Avocean//JimmySea Schedule//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:avocean-${ev.id}-${milestone}-${Date.now()}@avocean.app`,
    `DTSTAMP:${nowUtc}`,
    `DTSTART:${formatUtc(startDate)}`,
    `DTEND:${formatUtc(endDate)}`,
    `SUMMARY:${eventTitle}`,
    `DESCRIPTION:${descriptionText}`,
    `LOCATION:${ev.location || ''}`,
    'BEGIN:VALARM',
    `TRIGGER:-PT${reminderMinutes}M`,
    'ACTION:DISPLAY',
    `DESCRIPTION:Reminder: ${eventTitle}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR'
  ];

  const blob = new Blob([icsLines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${ev.date}-${milestone}-${ev.title.slice(0, 20).replace(/[^a-zA-Z0-9]/g, '_')}.ics`;
  a.click();
  URL.revokeObjectURL(url);
};

// Custom Badge Component for individual member
const MemberCircleIcon: React.FC<{
  member: Member;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}> = ({ member, size = 'md', className = '' }) => {
  const sizeClasses = {
    xs: 'w-4 h-4 text-[9px]',
    sm: 'w-6 h-6 text-xs',
    md: 'w-7 h-7 text-sm',
    lg: 'w-11 h-11 text-xl'
  };

  return (
    <span
      style={{ backgroundColor: member.circleBg }}
      className={`inline-flex items-center justify-center rounded-full text-white select-none shrink-0 shadow-xs ${sizeClasses[size] || sizeClasses.md} ${className}`}
      title={member.name}
    >
      <span className="leading-none">{member.emoji}</span>
    </span>
  );
};

// Overlapping Trio Logo Component
const TrioBadges: React.FC<{ members: Member[]; size?: 'sm' | 'lg' }> = ({
  members,
  size = 'sm'
}) => {
  const dims =
    size === 'lg'
      ? { circle: 'w-12 h-12 text-xl border-[3px] border-white dark:border-slate-800', overlap: '-ml-2.5' }
      : { circle: 'w-5 h-5 text-[10px] border-[1.5px] border-white dark:border-slate-800', overlap: '-ml-1.5' };

  return (
    <div className="inline-flex items-center justify-center">
      {members.map((m, idx) => (
        <div
          key={m.id}
          style={{ backgroundColor: m.circleBg, zIndex: idx + 1 }}
          className={`rounded-full flex items-center justify-center text-white shadow-xs select-none ${dims.circle} ${
            idx > 0 ? dims.overlap : ''
          }`}
        >
          <span className="leading-none">{m.emoji}</span>
        </div>
      ))}
    </div>
  );
};

export default function App() {
  // --- Dark Mode State --- (Defaults to light mode to match user preference and prevent dark screens on new devices)
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_DARK_MODE_KEY);
      if (saved !== null) return saved === 'true';
      return false; // Default to luminous pastel light mode
    } catch {
      return false;
    }
  });

  // Toggle Dark Mode
  const toggleDarkMode = () => {
    setIsDarkMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STORAGE_DARK_MODE_KEY, String(next));
      } catch (e) {
        console.warn('Dark mode storage failed', e);
      }
      return next;
    });
  };

  // Sync isDarkMode to documentElement, color-scheme, and theme-color so mobile browsers
  // (Samsung Internet, Chrome Android Auto-Dark) never force-darken Light Mode
  useEffect(() => {
    const root = document.documentElement;
    const csMeta = document.getElementById('app-color-scheme') || document.querySelector('meta[name="color-scheme"]');
    const tcMeta = document.getElementById('app-theme-color') || document.querySelector('meta[name="theme-color"]');

    if (isDarkMode) {
      root.classList.add('dark');
      document.body.classList.add('dark');
      root.style.colorScheme = 'dark';
      if (csMeta) csMeta.setAttribute('content', 'dark');
      if (tcMeta) tcMeta.setAttribute('content', '#15202B');
    } else {
      root.classList.remove('dark');
      document.body.classList.remove('dark');
      root.style.colorScheme = 'only light';
      if (csMeta) csMeta.setAttribute('content', 'light only');
      if (tcMeta) tcMeta.setAttribute('content', '#F3E8FF');
    }
  }, [isDarkMode]);

  // Purge legacy content caches from localStorage: everything is strictly cloud-driven from Firestore
  useEffect(() => {
    try {
      const CONTENT_KEYS_TO_CLEAR = [
        'avocean_career_projects_v1',
        'avocean_projects_initialized',
        'avocean_actor_profiles_v1',
        'avocean_schedule_events_v2',
        'avocean_schedule_events_v1',
        STORAGE_EVENTS_KEY,
        'avocean_app_settings_v3',
        'avocean_app_settings_v2',
        STORAGE_SETTINGS_KEY,
        'avocean_fan_clubs_v3',
        'avocean_fanhub_initialized',
        'avocean_food_projects_v3',
        'avocean_fan_messages_v1',
        'avocean_inbox_initialized',
        'avocean_audit_logs_v1'
      ];
      CONTENT_KEYS_TO_CLEAR.forEach((k) => localStorage.removeItem(k));
    } catch {}
  }, []);

  // --- Role & Access Control State (Visitor, Admin, Owner) ---
  const [userRole, setUserRole] = useState<UserRole>(() => {
    try {
      const savedRole = localStorage.getItem(STORAGE_ROLE_KEY);
      if (savedRole === 'owner' || savedRole === 'admin') {
        return savedRole;
      }
      if (localStorage.getItem(STORAGE_ADMIN_KEY) === 'true') {
        return 'owner';
      }
      return 'visitor';
    } catch {
      return 'visitor';
    }
  });

  const isOwner = userRole === 'owner';
  const isAdmin = userRole === 'admin';

  // Current Logged-in User Account State (Email & Password Auth)
  const [currentAccount, setCurrentAccount] = useState<AdminAccount | null>(() => {
    try {
      const saved = localStorage.getItem('avocean_current_account');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  // Admin Scope Category & Granular RBAC Permissions
  const adminCategory: AdminCategory = currentAccount?.adminCategory || 'general';
  const isGeneralAdmin = isAdmin && adminCategory === 'general';
  const isFanClubAdmin = isAdmin && adminCategory === 'fanclub';

  // Master Permissions
  const canEditEvents = isOwner || isGeneralAdmin; // Calendar schedule events
  const canEditProjects = isOwner || isGeneralAdmin; // Career projects (shows, movies, music videos, brands)
  const canEditMessages = isOwner || isGeneralAdmin; // Fan messages moderation
  const canEditSettings = isOwner; // Hub banner, greeting & metadata (Owner only)
  const canManageAdmins = isOwner; // Manage registered admin accounts (Owner only)

  // Fan Club permission helper: Owner or assigned Fan Club Admin
  // Fan Club permission helper: Owner or assigned Fan Club Admin (supports single or multiple assigned clubs)
  const canEditClub = (club: FanClub) => {
    if (isOwner) return true;
    if (!isFanClubAdmin) return false;
    // Check multiple assigned club IDs array
    if (currentAccount?.assignedClubIds && currentAccount.assignedClubIds.includes(club.id)) return true;
    // Check multiple assigned club names array
    if (currentAccount?.assignedClubNames && currentAccount.assignedClubNames.some((n) => n.trim().toLowerCase() === club.name?.trim().toLowerCase())) return true;
    // Legacy single fields fallback
    if (currentAccount?.assignedClubId && club.id === currentAccount.assignedClubId) return true;
    if (currentAccount?.assignedClubName && club.name?.trim().toLowerCase() === currentAccount.assignedClubName.trim().toLowerCase()) return true;
    // Match comma-separated list in assignedClubName
    if (currentAccount?.assignedClubName?.split(',').some((n) => n.trim().toLowerCase() === club.name?.trim().toLowerCase())) return true;
    return false;
  };

  // Food Support permission helper: Owner or assigned Admin
  const canEditFoodProject = (project: FoodSupportProject) => {
    if (isOwner) return true;
    if (!isFanClubAdmin) return false;
    if (currentAccount?.assignedFoodProjectId && project.id === currentAccount.assignedFoodProjectId) return true;
    if (currentAccount?.assignedFoodProjectTitle && project.title?.trim().toLowerCase() === currentAccount.assignedFoodProjectTitle.trim().toLowerCase()) return true;
    const allAssignedNames: string[] = [
      ...(currentAccount?.assignedClubNames || []),
      ...(currentAccount?.assignedClubName ? currentAccount.assignedClubName.split(',').map((s) => s.trim()) : [])
    ];
    if (allAssignedNames.some((cName) =>
      cName && (
        (project.organizerName && project.organizerName.toLowerCase().includes(cName.toLowerCase())) ||
        (project.title && project.title.toLowerCase().includes(cName.toLowerCase()))
      )
    )) {
      return true;
    }
    return false;
  };

  const currentUserEmail = currentAccount?.email || (userRole === 'owner' ? 'Owner' : userRole === 'admin' ? 'Admin' : 'visitor');

  // Login & Admin Registration Modal State
  const [loginModalOpen, setLoginModalOpen] = useState<boolean>(false);
  const [loginMode, setLoginMode] = useState<'signin' | 'register'>('signin');
  const [loginRoleTab, setLoginRoleTab] = useState<'admin' | 'owner'>('owner');
  const [loginEmailInput, setLoginEmailInput] = useState<string>('');
  const [loginPasswordInput, setLoginPasswordInput] = useState<string>('');
  const [loginError, setLoginError] = useState<string>('');
  const [loginLoading, setLoginLoading] = useState<boolean>(false);
  const [showLoginPassword, setShowLoginPassword] = useState<boolean>(false);

  // Admin Account Creation (Register with own email, passcode & category)
  const [regCategory, setRegCategory] = useState<AdminCategory>('general');
  const [regAssignedClubId, setRegAssignedClubId] = useState<string>('');
  const [regAssignedClubName, setRegAssignedClubName] = useState<string>('');
  const [regCustomClubName, setRegCustomClubName] = useState<string>('');
  const [regEmailInput, setRegEmailInput] = useState<string>('');
  const [regDisplayNameInput, setRegDisplayNameInput] = useState<string>('');
  const [regPasswordInput, setRegPasswordInput] = useState<string>('');
  const [regConfirmPasswordInput, setRegConfirmPasswordInput] = useState<string>('');
  const [regAdminPasscodeInput, setRegAdminPasscodeInput] = useState<string>('');
  const [showRegAuthCode, setShowRegAuthCode] = useState<boolean>(false);
  const [regError, setRegError] = useState<string>('');
  const [regLoading, setRegLoading] = useState<boolean>(false);
  const [showRegPassword, setShowRegPassword] = useState<boolean>(false);

  // Registered Admin Accounts List (Real-time Firestore sync)
  const [registeredAdmins, setRegisteredAdmins] = useState<AdminAccount[]>([]);
  const [adminAccountsModalOpen, setAdminAccountsModalOpen] = useState<boolean>(false);
  const [adminTabFilter, setAdminTabFilter] = useState<'all' | 'general' | 'fanclub' | 'pending'>('all');
  const [adminSearchQuery, setAdminSearchQuery] = useState<string>('');
  const [editingAdminScope, setEditingAdminScope] = useState<AdminAccount | null>(null);
  const [scopeCategoryEdit, setScopeCategoryEdit] = useState<AdminCategory>('general');
  const [scopeClubIdEdit, setScopeClubIdEdit] = useState<string>('');
  const [scopeClubNameEdit, setScopeClubNameEdit] = useState<string>('');
  const [scopeCustomClubName, setScopeCustomClubName] = useState<string>('');
  const [scopeSelectedClubIds, setScopeSelectedClubIds] = useState<string[]>([]);
  const [scopeSelectedClubNames, setScopeSelectedClubNames] = useState<string[]>([]);
  const [isDirectCreateOpen, setIsDirectCreateOpen] = useState<boolean>(false);
  const [directEmail, setDirectEmail] = useState<string>('');
  const [directPassword, setDirectPassword] = useState<string>('');
  const [directDisplayName, setDirectDisplayName] = useState<string>('');
  const [directCategory, setDirectCategory] = useState<AdminCategory>('general');
  const [directClubId, setDirectClubId] = useState<string>('');
  const [directClubName, setDirectClubName] = useState<string>('');
  const [directCustomClubName, setDirectCustomClubName] = useState<string>('');
  const [directSelectedClubIds, setDirectSelectedClubIds] = useState<string[]>([]);
  const [directSelectedClubNames, setDirectSelectedClubNames] = useState<string[]>([]);
  const [directError, setDirectError] = useState<string>('');
  const [directLoading, setDirectLoading] = useState<boolean>(false);

  // Change Password Modal State (Admins can change default Avocean2026 to their own; Owner can change ErnestTheStan05!)
  const [changePasswordModalOpen, setChangePasswordModalOpen] = useState<boolean>(false);
  const [changePassEmail, setChangePassEmail] = useState<string>('');
  const [currentPasswordInput, setCurrentPasswordInput] = useState<string>('');
  const [newPasswordInput, setNewPasswordInput] = useState<string>('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState<string>('');
  const [passwordError, setPasswordError] = useState<string>('');
  const [showPasswordField, setShowPasswordField] = useState<boolean>(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState<boolean>(false);

  // Log In & Activity Audit History Modal State
  const [auditModalOpen, setAuditModalOpen] = useState<boolean>(false);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [auditFilterTab, setAuditFilterTab] = useState<'all' | 'logins' | 'events' | 'fanhub' | 'settings'>('all');
  const [auditSearchQuery, setAuditSearchQuery] = useState<string>('');

  // Visitor's Detected Local Timezone (e.g. "Asia/Bangkok", "America/New_York", "Europe/London")
  const userLocalTimezone = useMemo(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local';
    } catch {
      return 'Local';
    }
  }, []);

  // Real-time Today's date string (YYYY-MM-DD) based strictly on visitor's local timezone
  const [todayDateStr, setTodayDateStr] = useState<string>(() => {
    const now = new Date();
    return toDateKey(now.getFullYear(), now.getMonth(), now.getDate());
  });
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Calendar State: Defaults dynamically to current month & today in user's timezone
  const [currentMonthDate, setCurrentMonthDate] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDateStr, setSelectedDateStr] = useState<string>(() => {
    const now = new Date();
    return toDateKey(now.getFullYear(), now.getMonth(), now.getDate());
  });
  const [showWeekOnly, setShowWeekOnly] = useState<boolean>(false);
  const [monthPickerOpen, setMonthPickerOpen] = useState<boolean>(false);
  const [monthPickerYear, setMonthPickerYear] = useState<number>(() => new Date().getFullYear());
  const monthPickerRef = useRef<HTMLDivElement | null>(null);
  const [activeTab, setActiveTab] = useState<'calendar' | 'list' | 'projects' | 'fanhub' | 'appreciation'>('calendar');
  const [fanHubSubTab, setFanHubSubTab] = useState<'directory' | 'foodsupport'>('directory');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [listViewFilter, setListViewFilter] = useState<'upcoming' | 'past' | 'all'>('upcoming');
  const [selectedDayActiveEventId, setSelectedDayActiveEventId] = useState<string | null>(null);

  // --- Global Whole-Page Language Translation (Persists across all tabs & reloads) ---
  const [siteLanguage, setSiteLanguage] = useState<SiteLanguageCode>(() => getSavedSiteLanguage());
  const [isPageTranslating, setIsPageTranslating] = useState<boolean>(false);
  const pageTranslatorRef = useRef<WholePageTranslatorEngine | null>(null);

  useEffect(() => {
    const engine = new WholePageTranslatorEngine((busy) => {
      setIsPageTranslating(busy);
    });
    pageTranslatorRef.current = engine;
    engine.start();
    const initialLang = getSavedSiteLanguage();
    if (initialLang !== 'original') {
      engine.setLanguage(initialLang);
    }
    return () => {
      engine.stop();
      pageTranslatorRef.current = null;
    };
  }, []);

  const handleSelectSiteLanguage = (nextLang: SiteLanguageCode) => {
    setSiteLanguage(nextLang);
    saveSiteLanguage(nextLang);
    pageTranslatorRef.current?.setLanguage(nextLang);
    if (nextLang === 'original') {
      showToast('Restored original language');
    } else {
      const langObj = TRANSLATION_LANGUAGES.find((l) => l.code === nextLang);
      showToast(`Translating page to ${langObj ? `${langObj.flag} ${langObj.name}` : nextLang}...`);
    }
  };

  // --- Fan Clubs Directory & Food Support State (Pure Cloud Firestore) ---
  const [fanClubs, setFanClubs] = useState<FanClub[]>([]);
  const [foodProjects, setFoodProjects] = useState<FoodSupportProject[]>([]);

  const handleSaveFanClub = (club: FanClub) => {
    setFanClubs((prev) => {
      const exists = prev.some((c) => c.id === club.id);
      return exists ? prev.map((c) => (c.id === club.id ? club : c)) : [club, ...prev];
    });
    saveFanClubToFirestore(club);
    recordAuditLog({
      userEmail: currentUserEmail,
      role: userRole === 'owner' ? 'owner' : 'admin',
      actionType: 'edit_fan_club',
      details: `Saved fan club "${club.name}" (${club.countryName || 'Global'})`
    }).catch(() => {});
    showToast(`Fan club "${club.name}" saved!`);
  };

  const handleDeleteFanClub = (clubId: string) => {
    const targetClub = fanClubs.find((c) => c.id === clubId);
    setFanClubs((prev) => prev.filter((c) => c.id !== clubId));
    deleteFanClubFromFirestore(clubId);
    recordAuditLog({
      userEmail: currentUserEmail,
      role: userRole === 'owner' ? 'owner' : 'admin',
      actionType: 'delete_fan_club',
      details: `Deleted fan club "${targetClub ? targetClub.name : clubId}"`
    }).catch(() => {});
    showToast('Fan club removed from directory.');
  };

  const handleSaveFoodProject = (project: FoodSupportProject) => {
    setFoodProjects((prev) => {
      const exists = prev.some((p) => p.id === project.id);
      return exists ? prev.map((p) => (p.id === project.id ? project : p)) : [project, ...prev];
    });
    saveFoodProjectToFirestore(project);
    recordAuditLog({
      userEmail: currentUserEmail,
      role: userRole === 'owner' ? 'owner' : 'admin',
      actionType: 'edit_food_project',
      details: `Saved food project "${project.title}" (Progress: ${project.currentAmount.toLocaleString()} / ${project.targetAmount.toLocaleString()} ${project.currency})`
    }).catch(() => {});
    showToast(`Food support project "${project.title}" saved!`);
  };

  const handleDeleteFoodProject = (projectId: string) => {
    const targetProj = foodProjects.find((p) => p.id === projectId);
    setFoodProjects((prev) => prev.filter((p) => p.id !== projectId));
    deleteFoodProjectFromFirestore(projectId);
    recordAuditLog({
      userEmail: currentUserEmail,
      role: userRole === 'owner' ? 'owner' : 'admin',
      actionType: 'delete_food_project',
      details: `Deleted food project "${targetProj ? targetProj.title : projectId}"`
    }).catch(() => {});
    showToast('Food support project removed.');
  };

  // --- Jimmy & Sea Career Projects State (Pure Cloud Firestore) ---
  const [careerProjects, setCareerProjects] = useState<CareerProject[]>([]);

  const handleSaveCareerProject = (project: CareerProject) => {
    setCareerProjects((prev) => {
      const exists = prev.some((p) => p.id === project.id);
      return exists ? prev.map((p) => (p.id === project.id ? project : p)) : [project, ...prev];
    });
    saveCareerProjectToFirestore(project);
    recordAuditLog({
      userEmail: currentUserEmail,
      role: userRole === 'owner' ? 'owner' : 'admin',
      actionType: 'edit_career_project',
      details: `Saved career project "${project.title}" (${project.category})`
    }).catch(() => {});
    showToast(`Project "${project.title}" saved!`);
  };

  const handleDeleteCareerProject = (projectId: string) => {
    const targetProj = careerProjects.find((p) => p.id === projectId);
    setCareerProjects((prev) => prev.filter((p) => p.id !== projectId));
    deleteCareerProjectFromFirestore(projectId);
    recordAuditLog({
      userEmail: currentUserEmail,
      role: userRole === 'owner' ? 'owner' : 'admin',
      actionType: 'delete_career_project',
      details: `Deleted career project "${targetProj ? targetProj.title : projectId}"`
    }).catch(() => {});
    showToast('Project removed.');
  };

  // --- Actor Profiles State (Jimmy, Avocean, Sea) - Kept in memory across tab switches ---
  const [actorProfiles, setActorProfiles] = useState<Record<'jimmy' | 'avocean' | 'sea', ActorProfile>>(INITIAL_ACTOR_PROFILES);

  // Continuous background listener for Actor Profiles (never unmounts)
  useEffect(() => {
    const unsub = subscribeToActorProfiles(INITIAL_ACTOR_PROFILES, (updated) => {
      setActorProfiles(updated);
    });
    return () => unsub();
  }, []);

  const handleSaveActorProfiles = async (
    nextProfiles: Record<'jimmy' | 'avocean' | 'sea', ActorProfile>,
    updatedActorId?: 'jimmy' | 'avocean' | 'sea'
  ) => {
    await saveActorProfilesToFirestore(nextProfiles, updatedActorId);
    setActorProfiles(nextProfiles);
  };


  // Automatically update today's date string and live clock for period open/closed transitions
  useEffect(() => {
    const syncLiveClock = () => {
      const now = new Date();
      const current = toDateKey(now.getFullYear(), now.getMonth(), now.getDate());
      setTodayDateStr((prev) => (prev !== current ? current : prev));
      setNowMs(now.getTime());
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncLiveClock();
      }
    };
    const interval = setInterval(syncLiveClock, 30000); // Check every 30s
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  // Settings & Events State (Pure Cloud Firestore - Live Real-Time)
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);

  const is12Hour = (settings.timeFormat || '12h') === '12h';

  const [events, setEvents] = useState<ScheduleEvent[]>([]);

  const [activeMemberIds, setActiveMemberIds] = useState<string[]>(['jimmy', 'sea', 'avocean']);

  // User Saved Reminders State
  const [userReminders, setUserReminders] = useState<UserReminder[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_REMINDERS_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Modals & UI State
  const [isEditMode, setIsEditMode] = useState<boolean>(false);
  const [eventModalOpen, setEventModalOpen] = useState<boolean>(false);
  const [editingEvent, setEditingEvent] = useState<ScheduleEvent | null>(null);
  // Default selected event set to 'sample-1' (JimmySea Brand Photoshoot & Live Q&A on Oct 30)
  const [detailEvent, setDetailEvent] = useState<ScheduleEvent | null>(() => {
    return SAMPLE_EVENTS.find((e) => e.id === 'sample-1') || SAMPLE_EVENTS[0] || null;
  });
  const [settingsModalOpen, setSettingsModalOpen] = useState<boolean>(false);
  const [backupModalOpen, setBackupModalOpen] = useState<boolean>(false);
  const [scheduleScannerModalOpen, setScheduleScannerModalOpen] = useState<boolean>(false);
  const [showPurchasingTimelines, setShowPurchasingTimelines] = useState<boolean>(true);
  const [showCalendarEvents, setShowCalendarEvents] = useState<boolean>(true);
  const [showCalendarPurchasing, setShowCalendarPurchasing] = useState<boolean>(true);
  const [purchasingPhaseFilters, setPurchasingPhaseFilters] = useState<
    Array<'active' | 'upcoming' | 'ending_soon' | 'sold_out' | 'winner'>
  >([]);
  const togglePurchasingPhaseFilter = (
    key: 'active' | 'upcoming' | 'ending_soon' | 'sold_out' | 'winner'
  ) => {
    setPurchasingPhaseFilters((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };
  const handleToggleCalendarEvents = () => {
    if (showCalendarEvents && !showCalendarPurchasing) {
      setShowCalendarEvents(false);
      setShowCalendarPurchasing(true);
    } else {
      setShowCalendarEvents((prev) => !prev);
    }
  };
  const handleToggleCalendarPurchasing = () => {
    if (showCalendarPurchasing && !showCalendarEvents) {
      setShowCalendarPurchasing(false);
      setShowCalendarEvents(true);
    } else {
      setShowCalendarPurchasing((prev) => !prev);
    }
  };
  const [scannerInitialSection, setScannerInitialSection] = useState<ScannerTargetSection>('schedules');
  const openOwnerScanner = (section: ScannerTargetSection = 'schedules') => {
    setScannerInitialSection(section);
    setScheduleScannerModalOpen(true);
  };
  const [myRemindersModalOpen, setMyRemindersModalOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [copiedHashtags, setCopiedHashtags] = useState<boolean>(false);
  const [copiedIndividualTag, setCopiedIndividualTag] = useState<string | null>(null);
  const [isQuotaExceeded, setIsQuotaExceeded] = useState<boolean>(false);
  const [showQuotaBanner, setShowQuotaBanner] = useState<boolean>(true);

  useEffect(() => {
    const unsub = onQuotaExceededChange((exceeded) => {
      setIsQuotaExceeded(exceeded);
    });
    return () => unsub();
  }, []);

  // --- Translation State for Native Event Descriptions ---
  const [preferredTranslationLang, setPreferredTranslationLang] = useState<string>(() => {
    try {
      return localStorage.getItem('avocean_preferred_trans_lang') || 'en';
    } catch {
      return 'en';
    }
  });

  const [translationsCache, setTranslationsCache] = useState<Record<string, Record<string, string>>>(() => {
    try {
      const saved = localStorage.getItem('avocean_translations_cache_v3');
      if (saved) {
        const parsed = JSON.parse(saved);
        // Filter out any stale error strings like QUERY LENGTH LIMIT EXCEEDED
        const cleaned: Record<string, Record<string, string>> = {};
        for (const [evId, langMap] of Object.entries(parsed)) {
          if (langMap && typeof langMap === 'object') {
            cleaned[evId] = {};
            for (const [lang, val] of Object.entries(langMap as Record<string, string>)) {
              if (
                typeof val === 'string' &&
                !val.includes('QUERY LENGTH LIMIT') &&
                !val.startsWith('MYMEMORY WARNING')
              ) {
                cleaned[evId][lang] = val;
              }
            }
          }
        }
        return cleaned;
      }
      return {};
    } catch {
      return {};
    }
  });

  // Track whether an event card is actively displaying the translated text vs original
  const [activeTranslationViews, setActiveTranslationViews] = useState<Record<string, boolean>>({});
  const [translatingEventId, setTranslatingEventId] = useState<string | null>(null);
  const [copiedTranslationId, setCopiedTranslationId] = useState<string | null>(null);

  // Photo Lightbox Modal State for Enlarging Event Posters and Photos (with multi-photo gallery support)
  const [enlargedPhoto, setEnlargedPhoto] = useState<{
    url: string;
    title?: string;
    photos?: string[];
    currentIndex?: number;
  } | null>(null);

  // Main Top Banner Gallery View Modal State
  const [bannerGalleryViewOpen, setBannerGalleryViewOpen] = useState<boolean>(false);

  // Active photo index for events with multiple posters/photos (eventId -> photoIndex)
  const [activePhotoIndexByEvent, setActivePhotoIndexByEvent] = useState<Record<string, number>>({});

  // Event photo fit preference ('contain' = auto-fit full uncropped poster with ambient blur, 'cover' = fill card)
  const [eventMediaFitPreference, setEventMediaFitPreference] = useState<'contain' | 'cover'>(() => {
    try {
      const saved = localStorage.getItem('avocean_event_media_fit');
      if (saved === 'contain' || saved === 'cover') return saved;
      return 'contain'; // Default to auto-fit full poster
    } catch {
      return 'contain';
    }
  });
  const [eventPhotoFitOverrides, setEventPhotoFitOverrides] = useState<Record<string, 'contain' | 'cover'>>({});

  // Viewer & Inbox message modal states
  const [leaveMessageModalOpen, setLeaveMessageModalOpen] = useState<boolean>(false);
  const [inboxModalOpen, setInboxModalOpen] = useState<boolean>(false);

  // Extended Event Description states (Reader modal & card view expand)
  const [descriptionModalEvent, setDescriptionModalEvent] = useState<ScheduleEvent | null>(null);
  const [descriptionModalSection, setDescriptionModalSection] = useState<'description' | 'registration' | 'purchasing' | 'winner'>('description');
  const [descriptionModalFontSize, setDescriptionModalFontSize] = useState<'sm' | 'base' | 'lg' | 'xl'>('base');
  const [expandedDescriptions, setExpandedDescriptions] = useState<Record<string, boolean>>({});
  const [expandedPeriodNotes, setExpandedPeriodNotes] = useState<Record<string, boolean>>({});
  const [descriptionModalCopied, setDescriptionModalCopied] = useState<boolean>(false);
  const [notesEditorHeights, setNotesEditorHeights] = useState<{
    registration: number;
    purchasing: number;
    winner: number;
  }>({
    registration: 112,
    purchasing: 144,
    winner: 112
  });

  // Scroll Extended Reader to the requested section (registration / purchasing / winner) when opened from that card
  useEffect(() => {
    if (!descriptionModalEvent || descriptionModalSection === 'description') return;
    const raf = requestAnimationFrame(() => {
      const targetEl = document.getElementById(`extended-reader-${descriptionModalSection}`);
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [descriptionModalEvent, descriptionModalSection]);

  // Close modals on Escape key, or navigate photos with Left/Right arrow keys
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (inboxModalOpen) {
          setInboxModalOpen(false);
          return;
        }
        if (leaveMessageModalOpen) {
          setLeaveMessageModalOpen(false);
          return;
        }
        if (descriptionModalEvent) {
          setDescriptionModalEvent(null);
          return;
        }
        if (enlargedPhoto) {
          setEnlargedPhoto(null);
          return;
        }
        if (bannerGalleryViewOpen) {
          setBannerGalleryViewOpen(false);
          return;
        }
      } else if (enlargedPhoto && e.key === 'ArrowRight' && enlargedPhoto.photos && enlargedPhoto.photos.length > 1) {
        const nextIdx = ((enlargedPhoto.currentIndex ?? 0) + 1) % enlargedPhoto.photos.length;
        setEnlargedPhoto({
          ...enlargedPhoto,
          url: enlargedPhoto.photos[nextIdx],
          currentIndex: nextIdx
        });
      } else if (enlargedPhoto && e.key === 'ArrowLeft' && enlargedPhoto.photos && enlargedPhoto.photos.length > 1) {
        const prevIdx = ((enlargedPhoto.currentIndex ?? 0) - 1 + enlargedPhoto.photos.length) % enlargedPhoto.photos.length;
        setEnlargedPhoto({
          ...enlargedPhoto,
          url: enlargedPhoto.photos[prevIdx],
          currentIndex: prevIdx
        });
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enlargedPhoto, descriptionModalEvent, inboxModalOpen, leaveMessageModalOpen, bannerGalleryViewOpen]);

  // --- Personal Accent Color Choice (Purple, Blue, Green) ---
  const [accentColor, setAccentColor] = useState<AccentChoice>(() => {
    try {
      const saved = localStorage.getItem('avocean_accent_theme_choice') as AccentChoice;
      if (saved && (saved === 'purple' || saved === 'blue' || saved === 'green')) {
        return saved;
      }
    } catch {}
    return 'purple';
  });

  const currentAccent = ACCENT_THEMES[accentColor] || ACCENT_THEMES.purple;

  const handleSelectAccent = (choice: AccentChoice) => {
    setAccentColor(choice);
    try {
      localStorage.setItem('avocean_accent_theme_choice', choice);
    } catch {}
    showToast(`Accent theme updated to ${ACCENT_THEMES[choice].name}!`);
  };

  // --- Real-Time Cloud Visits Stats (Firestore stats/global only, no stale local fallback) ---
  const [visitorStats, setVisitorStats] = useState<LiveStats>({
    todayVisits: 0,
    totalVisits: 0,
    isCloudSynced: false
  });

  // Verify connection to Firestore and ensure default accounts on boot
  useEffect(() => {
    testFirestoreConnection();
    ensureDefaultAdminAccounts();
  }, []);

  // Daily Refreshing Cloud Visits Sync from Firestore
  useEffect(() => {
    const unsubscribe = startDailyVisitsTracking((stats) => {
      setVisitorStats(stats);
    });
    return () => unsubscribe();
  }, []);

  // Real-Time Events Sync from Firestore across all devices
  useEffect(() => {
    const unsubscribe = subscribeToEvents(SAMPLE_EVENTS, (cloudEvents) => {
      setEvents(cloudEvents);
    });
    return () => unsubscribe();
  }, []);

  // Real-Time Audit History Sync from Firestore
  useEffect(() => {
    const unsubscribe = subscribeToAuditHistory((logs) => {
      setAuditLogs(logs);
    });
    return () => unsubscribe();
  }, []);

  // Real-Time Admin Accounts Sync from Firestore
  useEffect(() => {
    const unsub = subscribeToAdminAccounts((accounts) => {
      setRegisteredAdmins(accounts.filter((a) => a.role === 'admin'));
    });
    return () => unsub();
  }, []);

  // Ensure detailEvent is always kept synchronized with latest data from Cloud Firestore across all devices
  useEffect(() => {
    if (detailEvent) {
      const fresh = events.find((e) => e.id === detailEvent.id);
      if (fresh) {
        if (
          fresh.title !== detailEvent.title ||
          fresh.date !== detailEvent.date ||
          fresh.endDate !== detailEvent.endDate ||
          fresh.time !== detailEvent.time ||
          fresh.endTime !== detailEvent.endTime ||
          fresh.timezone !== detailEvent.timezone ||
          fresh.location !== detailEvent.location ||
          fresh.locationUrl !== detailEvent.locationUrl ||
          fresh.posterUrl !== detailEvent.posterUrl ||
          JSON.stringify(fresh.posterUrls) !== JSON.stringify(detailEvent.posterUrls) ||
          fresh.posterFit !== detailEvent.posterFit ||
          fresh.description !== detailEvent.description ||
          fresh.link !== detailEvent.link ||
          fresh.category !== detailEvent.category ||
          fresh.updatedAt !== detailEvent.updatedAt
        ) {
          setDetailEvent(fresh);
        }
      } else if (events.length > 0) {
        setDetailEvent(events[0]);
      } else {
        setDetailEvent(null);
      }
    } else if (events.length > 0) {
      setDetailEvent(events[0]);
    }
  }, [events]);

  // Real-Time Settings & Banner Sync from Firestore
  useEffect(() => {
    const unsubscribe = subscribeToSettings(DEFAULT_SETTINGS, (cloudSettings) => {
      setSettings((prev) => ({
        ...prev,
        ...cloudSettings
      }));
    });
    return () => unsubscribe();
  }, []);

  // --- "Leave a message" State (Pure Cloud Firestore) ---
  const [fanMessages, setFanMessages] = useState<FanMessage[]>([]);

  // Real-Time Fan Messages Sync from Firestore across all devices (PC, Laptop, Phone)
  const [isRefreshingInbox, setIsRefreshingInbox] = useState<boolean>(false);
  const [isSendingMessage, setIsSendingMessage] = useState<boolean>(false);
  const isInitialMsgLoadRef = useRef(true);
  const prevMsgCountRef = useRef(0);

  useEffect(() => {
    const unsubscribe = subscribeToFanMessages([], (cloudMsgs) => {
      // Live arrival notification alert for Owner and Admins
      if (!isInitialMsgLoadRef.current && (isOwner || isAdmin)) {
        if (cloudMsgs.length > prevMsgCountRef.current) {
          const newest = cloudMsgs[0];
          if (newest && !newest.isRead) {
            const catLabel =
              newest.category === 'thanks'
                ? '💖 Thank You note'
                : newest.category === 'project'
                ? '🎬 Project suggestion'
                : newest.category === 'fanclub'
                ? '🌍 Fan Club submission'
                : newest.category === 'foodsupport'
                ? '🍱 Food Support proposal'
                : '📅 Event suggestion';
            showToast(`💌 New ${catLabel} from ${newest.senderName}: "${newest.eventTitle}"`);
          }
        }
      }
      isInitialMsgLoadRef.current = false;
      prevMsgCountRef.current = cloudMsgs.length;
      setFanMessages(cloudMsgs);
    });
    return () => unsubscribe();
  }, [isOwner, isAdmin]);

  // Real-Time Fan Clubs & Food Projects Sync from Firestore across all devices
  useEffect(() => {
    const unsubClubs = subscribeToFanClubs(INITIAL_FAN_CLUBS, (cloudClubs) => {
      setFanClubs(cloudClubs);
    });
    const unsubProjects = subscribeToFoodProjects(INITIAL_FOOD_SUPPORT_PROJECTS, (cloudProjects) => {
      setFoodProjects(cloudProjects);
    });
    return () => {
      unsubClubs();
      unsubProjects();
    };
  }, []);

  // Real-Time Career Projects Sync from Firestore across all devices
  useEffect(() => {
    const unsubProjects = subscribeToCareerProjects(INITIAL_CAREER_PROJECTS, (cloudProjects) => {
      setCareerProjects(cloudProjects);
    });
    return () => unsubProjects();
  }, []);


  const [msgCategory, setMsgCategory] = useState<FanMessageCategory>('calendar');
  const [msgSenderName, setMsgSenderName] = useState<string>('');
  const [msgEventTitle, setMsgEventTitle] = useState<string>('');
  const [msgEventDate, setMsgEventDate] = useState<string>('');
  const [msgSourceUrl, setMsgSourceUrl] = useState<string>('');
  const [msgContent, setMsgContent] = useState<string>('');
  const [messageSubmitted, setMessageSubmitted] = useState<boolean>(false);

  // Category-specific fields for Career Projects
  const [msgProjectCategory, setMsgProjectCategory] = useState<string>('Series');
  const [msgProjectArtist, setMsgProjectArtist] = useState<string>('Jimmy & Sea');
  const [msgProjectYear, setMsgProjectYear] = useState<string>('');
  const [msgCharacterNames, setMsgCharacterNames] = useState<string>('');

  // Category-specific fields for Fan Clubs
  const [msgFanClubCountry, setMsgFanClubCountry] = useState<string>('');
  const [msgFanClubCity, setMsgFanClubCity] = useState<string>('');
  const [msgFanClubEventTitle, setMsgFanClubEventTitle] = useState<string>('');
  const [msgFanClubEventDate, setMsgFanClubEventDate] = useState<string>('');
  const [msgFanClubEventLocation, setMsgFanClubEventLocation] = useState<string>('');
  const [msgFanClubEventLink, setMsgFanClubEventLink] = useState<string>('');

  // Category-specific fields for Food Support
  const [msgFoodSupportTarget, setMsgFoodSupportTarget] = useState<string>('');
  const [msgFoodSupportOrganizer, setMsgFoodSupportOrganizer] = useState<string>('');

  // Category-specific fields for Wanna Say Thanks
  const [msgThanksTo, setMsgThanksTo] = useState<string>('JimmySea');

  // Inbox category filter tab
  const [inboxFilterCategory, setInboxFilterCategory] = useState<'all' | 'calendar' | 'project' | 'fanclub' | 'foodsupport' | 'thanks'>('all');

  const unreadMessageCount = useMemo(() => {
    return fanMessages.filter((m) => !m.isRead).length;
  }, [fanMessages]);

  const approvedThanksCount = useMemo(() => {
    return fanMessages.filter((m) => m.category === 'thanks' && m.approvedForWall === true).length;
  }, [fanMessages]);

  const openLeaveMessageModal = (overrideCategory?: FanMessageCategory) => {
    setMessageSubmitted(false);
    if (overrideCategory) {
      setMsgCategory(overrideCategory);
    } else if (activeTab === 'appreciation') {
      setMsgCategory('thanks');
    } else if (activeTab === 'projects') {
      setMsgCategory('project');
    } else if (activeTab === 'fanhub') {
      setMsgCategory(fanHubSubTab === 'foodsupport' ? 'foodsupport' : 'fanclub');
    } else {
      setMsgCategory('calendar');
    }
    setLeaveMessageModalOpen(true);
  };

  const handleRefreshInbox = async () => {
    setIsRefreshingInbox(true);
    try {
      const fresh = await fetchFanMessagesFromFirestore();
      if (Array.isArray(fresh) && fresh.length > 0) {
        setFanMessages(fresh);
        try {
          localStorage.setItem('avocean_fan_messages_v1', JSON.stringify(fresh));
        } catch {}
        showToast(`Inbox refreshed! ${fresh.length} message${fresh.length > 1 ? 's' : ''} synced.`);
      } else {
        showToast('Inbox is up to date.');
      }
    } catch {
      showToast('Could not refresh inbox. Checking cloud connection...');
    } finally {
      setIsRefreshingInbox(false);
    }
  };

  const handleSendFanMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!msgSenderName.trim()) {
      if (msgCategory !== 'thanks') {
        showToast('Please enter your name or social handle.');
        return;
      }
    }
    if (msgCategory !== 'thanks' && !msgEventTitle.trim()) {
      if (msgCategory === 'project') {
        showToast('Please enter the project or brand title.');
      } else if (msgCategory === 'fanclub') {
        showToast('Please enter the fan club name.');
      } else if (msgCategory === 'foodsupport') {
        showToast('Please enter the food support project title.');
      } else {
        showToast('Please enter the event title or topic.');
      }
      return;
    }
    if (msgCategory !== 'thanks' && !msgSourceUrl.trim()) {
      showToast('Please provide a source link (e.g. social post, official website, or registration URL).');
      return;
    }
    if (!msgContent.trim()) {
      showToast(msgCategory === 'thanks' ? 'Please write your message or words of appreciation!' : 'Please provide details or a description.');
      return;
    }

    const effectiveSender = msgSenderName.trim() || (msgCategory === 'thanks' ? 'Anonymous NomNom 🥑🌊' : 'Anonymous');
    const effectiveTitle = msgCategory === 'thanks'
      ? (msgEventTitle.trim() || `💖 Thank You & Love for ${msgThanksTo}`)
      : msgEventTitle.trim();

    const newMsg: FanMessage = {
      id: `msg-${Date.now()}`,
      senderName: effectiveSender,
      eventTitle: effectiveTitle,
      eventDate: msgEventDate || undefined,
      sourceUrl: msgSourceUrl.trim() || undefined,
      message: msgContent.trim(),
      createdAt: new Date().toISOString(),
      isRead: false,
      category: msgCategory,
      ...(msgCategory === 'thanks'
        ? {
            thanksTo: msgThanksTo
          }
        : {}),
      ...(msgCategory === 'project'
        ? {
            projectCategory: msgProjectCategory,
            projectArtist: msgProjectArtist,
            projectYear: msgProjectYear.trim() || undefined,
            characterNames: msgCharacterNames.trim() || undefined
          }
        : {}),
      ...(msgCategory === 'fanclub'
        ? {
            fanClubCountry: msgFanClubCountry.trim() || undefined,
            fanClubCity: msgFanClubCity.trim() || undefined,
            fanClubEventTitle: msgFanClubEventTitle.trim() || undefined,
            fanClubEventDate: msgFanClubEventDate.trim() || undefined,
            fanClubEventLocation: msgFanClubEventLocation.trim() || undefined,
            fanClubEventLink: msgFanClubEventLink.trim() || undefined
          }
        : {}),
      ...(msgCategory === 'foodsupport'
        ? {
            foodSupportTarget: msgFoodSupportTarget.trim() || undefined,
            foodSupportOrganizer: msgFoodSupportOrganizer.trim() || undefined
          }
        : {})
    };

    setIsSendingMessage(true);

    try {
      // Optimistic state update
      setFanMessages((prev) => [newMsg, ...prev.filter((m) => m.id !== newMsg.id)]);
      // Save directly to Firestore cloud database
      await sendFanMessageToFirestore(newMsg);

      setMessageSubmitted(true);
      setTimeout(() => {
        setMessageSubmitted(false);
        setLeaveMessageModalOpen(false);
        setMsgSenderName('');
        setMsgEventTitle('');
        setMsgEventDate('');
        setMsgSourceUrl('');
        setMsgContent('');
        setMsgCharacterNames('');
        setMsgProjectYear('');
        setMsgFanClubCountry('');
        setMsgFanClubCity('');
        setMsgFanClubEventTitle('');
        setMsgFanClubEventDate('');
        setMsgFanClubEventLocation('');
        setMsgFanClubEventLink('');
        setMsgFoodSupportTarget('');
        setMsgFoodSupportOrganizer('');
        setMsgThanksTo('Jimmy & Sea');
        showToast(msgCategory === 'thanks' ? '💖 Thank you note sent in real time! Your love was received.' : '💌 Message sent in real time to Admins & Owner! Thank you.');
      }, 1200);
    } catch (err) {
      console.warn('Could not sync message to Firestore:', err);
      // Still keep locally and inform
      setMessageSubmitted(true);
      setTimeout(() => {
        setMessageSubmitted(false);
        setLeaveMessageModalOpen(false);
        setMsgSenderName('');
        setMsgEventTitle('');
        setMsgEventDate('');
        setMsgSourceUrl('');
        setMsgContent('');
        setMsgCharacterNames('');
        setMsgProjectYear('');
        setMsgFanClubCountry('');
        setMsgFanClubCity('');
        setMsgFanClubEventTitle('');
        setMsgFanClubEventDate('');
        setMsgFanClubEventLocation('');
        setMsgFanClubEventLink('');
        setMsgFoodSupportTarget('');
        setMsgFoodSupportOrganizer('');
        setMsgThanksTo('Jimmy & Sea');
        showToast('💌 Message saved! Will sync to all devices once online.');
      }, 1200);
    } finally {
      setIsSendingMessage(false);
    }
  };

  const handlePrefillEventFromMessage = (msg: FanMessage) => {
    setInboxModalOpen(false);
    openAddEventModal(msg.eventDate || selectedDateStr);
    if (msg.eventTitle) setFormTitle(msg.eventTitle);
    if (msg.eventDate) setFormDate(msg.eventDate);
    if (msg.sourceUrl) setFormLink(msg.sourceUrl);
    if (msg.message) setFormDescription(msg.message);
    // Mark as read
    handleMarkMessageRead(msg.id);
    showToast('Event details pre-filled from message!');
  };

  const handleCopyMessageDetails = (msg: FanMessage) => {
    const lines = [
      `From: ${msg.senderName} (${msg.createdAt ? new Date(msg.createdAt).toLocaleDateString() : ''})`,
      `Type: ${msg.category === 'project' ? 'Career Project' : msg.category === 'fanclub' ? 'Fan Club Directory' : msg.category === 'foodsupport' ? 'Food Support Campaign' : 'Calendar Event'}`,
      `Title / Name: ${msg.eventTitle}`,
      msg.eventDate ? `Date: ${msg.eventDate}` : null,
      msg.projectCategory ? `Category: ${msg.projectCategory}` : null,
      msg.projectArtist ? `Artist: ${msg.projectArtist}` : null,
      msg.characterNames ? `Characters: ${msg.characterNames}` : null,
      msg.projectYear ? `Year: ${msg.projectYear}` : null,
      msg.fanClubCountry ? `Country / Region: ${msg.fanClubCountry}` : null,
      msg.fanClubCity ? `City: ${msg.fanClubCity}` : null,
      msg.foodSupportOrganizer ? `Organizer: ${msg.foodSupportOrganizer}` : null,
      msg.foodSupportTarget ? `Goal / Target: ${msg.foodSupportTarget}` : null,
      msg.sourceUrl ? `Link: ${msg.sourceUrl}` : null,
      `Details / Notes: ${msg.message}`
    ].filter(Boolean).join('\n');

    navigator.clipboard.writeText(lines);
    showToast('Suggestion details copied to clipboard!');
  };

  const handleMarkMessageRead = async (id: string) => {
    const target = fanMessages.find((m) => m.id === id);
    if (target) {
      const nextRead = !target.isRead;
      setFanMessages((prev) =>
        prev.map((m) => (m.id === id ? { ...m, isRead: nextRead } : m))
      );
      try {
        await updateFanMessageInFirestore(id, { isRead: nextRead });
      } catch (e) {
        console.warn('Could not update message read status in Firestore:', e);
      }
    }
  };

  const handleDeleteMessage = async (id: string) => {
    if (!window.confirm('Delete this message from the Inbox?')) return;
    setFanMessages((prev) => {
      const updated = prev.filter((m) => m.id !== id);
      try {
        localStorage.setItem('avocean_fan_messages_v1', JSON.stringify(updated));
      } catch {}
      return updated;
    });
    try {
      await deleteFanMessageFromFirestore(id);
      showToast('Message removed');
    } catch (e) {
      console.warn('Could not delete message from Firestore:', e);
    }
  };

  const handleToggleApproveForWall = async (msg: FanMessage, approve: boolean) => {
    const updated: FanMessage = {
      ...msg,
      approvedForWall: approve,
      wallApprovedAt: approve ? new Date().toISOString() : undefined,
      isRead: true
    };
    setFanMessages((prev) => prev.map((m) => (m.id === msg.id ? updated : m)));
    try {
      await updateFanMessageInFirestore(msg.id, {
        approvedForWall: approve,
        wallApprovedAt: approve ? new Date().toISOString() : (null as any),
        isRead: true
      });
      showToast(approve ? '💖 Approved & posted to Appreciation Wall!' : 'Removed from Appreciation Wall.');
    } catch (err) {
      console.warn('Could not sync wall approval to Firestore:', err);
      showToast(approve ? '💖 Posted to wall! (Will sync to cloud once connected)' : 'Removed from wall.');
    }
  };

  // --- Banner Photos Carousel & Sizing State (Admin & Owner) ---
  const [bannerPhotosModalOpen, setBannerPhotosModalOpen] = useState<boolean>(false);
  const [currentBannerIndex, setCurrentBannerIndex] = useState<number>(0);
  const [newBannerUrlInput, setNewBannerUrlInput] = useState<string>('');

  // Active list of banner photos (either settings.bannerPhotos, or fallback to settings.bannerImageUrl)
  const activeBannerPhotos: string[] = useMemo(() => {
    if (settings.bannerPhotos && settings.bannerPhotos.length > 0) {
      return settings.bannerPhotos;
    }
    if (settings.bannerImageUrl) {
      return [settings.bannerImageUrl];
    }
    return [];
  }, [settings.bannerPhotos, settings.bannerImageUrl]);

  // Rotate banner photos automatically every 8 seconds (paused while modals are open or tab is hidden to save GPU/CPU)
  useEffect(() => {
    if (activeBannerPhotos.length <= 1) return;
    const interval = setInterval(() => {
      if (document.hidden || document.body.classList.contains('avocean-modal-open')) return;
      setCurrentBannerIndex((prev) => (prev + 1) % activeBannerPhotos.length);
    }, 8000);
    return () => clearInterval(interval);
  }, [activeBannerPhotos.length]);

  const handleAddBannerPhoto = (photoInput: string) => {
    if (!photoInput.trim()) return;
    const currentList = settings.bannerPhotos && settings.bannerPhotos.length > 0
      ? [...settings.bannerPhotos]
      : (settings.bannerImageUrl ? [settings.bannerImageUrl] : []);

    const tokens = photoInput
      .split(/[\n,]+/)
      .map((u) => u.trim())
      .filter((u) => u.length > 0);

    const additions: string[] = [];
    tokens.forEach((url) => {
      if (!currentList.includes(url) && !additions.includes(url)) {
        additions.push(url);
      }
    });

    if (additions.length === 0) {
      showToast('Photo is already in banner collection');
      return;
    }

    const updatedList = [...currentList, ...additions];
    const updatedSettings: AppSettings = {
      ...settings,
      bannerPhotos: updatedList,
      bannerImageUrl: updatedList[0] || ''
    };
    setSettings(updatedSettings);
    saveSettingsToFirestore(updatedSettings).catch((err) => console.warn('Could not sync banner to Firestore:', err));
    setNewBannerUrlInput('');
    showToast(additions.length === 1 ? 'Banner photo added!' : `${additions.length} banner photos added!`);
  };

  const handleRemoveBannerPhoto = (indexToRemove: number) => {
    const currentList = settings.bannerPhotos && settings.bannerPhotos.length > 0
      ? [...settings.bannerPhotos]
      : (settings.bannerImageUrl ? [settings.bannerImageUrl] : []);
    const updatedList = currentList.filter((_, idx) => idx !== indexToRemove);
    const updatedSettings: AppSettings = {
      ...settings,
      bannerPhotos: updatedList,
      bannerImageUrl: updatedList[0] || ''
    };
    setSettings(updatedSettings);
    saveSettingsToFirestore(updatedSettings).catch((err) => console.warn('Could not sync banner to Firestore:', err));
    setCurrentBannerIndex(0);
    showToast('Photo removed from banner');
  };

  const handleUpdateBannerFit = (fit: 'cover' | 'contain') => {
    const updated: AppSettings = { ...settings, bannerFit: fit };
    setSettings(updated);
    saveSettingsToFirestore(updated).catch((err) => console.warn('Could not sync banner fit to Firestore:', err));
    showToast(`Banner fit updated to ${fit === 'contain' ? 'Fit Entire Photo' : 'Fill Area'}`);
  };

  const handleUpdateBannerHeight = (height: 'compact' | 'medium' | 'tall' | 'auto') => {
    const updated: AppSettings = { ...settings, bannerHeight: height };
    setSettings(updated);
    saveSettingsToFirestore(updated).catch((err) => console.warn('Could not sync banner height to Firestore:', err));
    showToast(`Banner height set to ${height}`);
  };

  const handleUpdateContainerWidth = (widthChoice: ContainerWidthChoice) => {
    const updated: AppSettings = { ...settings, containerWidth: widthChoice };
    setSettings(updated);
    saveSettingsToFirestore(updated).catch((err) => console.warn('Could not sync container width to Firestore:', err));
    showToast(`Display sizing updated to ${widthChoice === 'auto' ? 'Auto-Fit Screen' : widthChoice}`);
  };

  // --- Event Reminder Modal State ---
  const [reminderModalOpen, setReminderModalOpen] = useState<boolean>(false);
  const [reminderEvent, setReminderEvent] = useState<ScheduleEvent | null>(null);
  const [reminderTab, setReminderTab] = useState<'calendar' | 'email' | 'sms' | 'browser'>('calendar');
  const [reminderUserTz, setReminderUserTz] = useState<string>('PHT');
  const [reminderTiming, setReminderTiming] = useState<number>(15);
  const [reminderEmail, setReminderEmail] = useState<string>('');
  const [reminderCountryCode, setReminderCountryCode] = useState<string>('+63');
  const [reminderPhone, setReminderPhone] = useState<string>('');
  const [reminderSuccess, setReminderSuccess] = useState<boolean>(false);
  const [reminderMilestone, setReminderMilestone] = useState<ReminderMilestone>('main');

  // Event Form State
  const [isSavingEvent, setIsSavingEvent] = useState<boolean>(false);
  const [isCompressingPoster, setIsCompressingPoster] = useState<boolean>(false);
  const [formTitle, setFormTitle] = useState<string>('');
  const [formDate, setFormDate] = useState<string>('2026-10-28');
  const [formEndDate, setFormEndDate] = useState<string>('');
  const [formIsMultiDay, setFormIsMultiDay] = useState<boolean>(false);
  const [formIsAllDay, setFormIsAllDay] = useState<boolean>(false);
  const [formIsRecurringYearly, setFormIsRecurringYearly] = useState<boolean>(false);
  const [formRecurrenceType, setFormRecurrenceType] = useState<RecurrenceType>('birthday');
  const [formOriginYear, setFormOriginYear] = useState<string>('');
  const [formGenerateWeeklySeries, setFormGenerateWeeklySeries] = useState<boolean>(false);
  const [formWeeklyStartEp, setFormWeeklyStartEp] = useState<number>(1);
  const [formWeeklyTotalEps, setFormWeeklyTotalEps] = useState<number>(10);
  const [formWeeklyIntervalDays, setFormWeeklyIntervalDays] = useState<number>(7);
  const [formTime, setFormTime] = useState<string>(() => (is12Hour ? '6:00 PM' : '18:00'));
  const [formEndTime, setFormEndTime] = useState<string>('');
  const [formTimezone, setFormTimezone] = useState<string>('BKK');
  const [customTimezone, setCustomTimezone] = useState<string>('');
  const [showTimeAdjuster, setShowTimeAdjuster] = useState<boolean>(true);
  const [timeAdjusterTarget, setTimeAdjusterTarget] = useState<'start' | 'end'>('start');

  // Currently focused time string for the scroll wheel & stepper
  const currentTimeForAdjuster = useMemo(() => {
    if (timeAdjusterTarget === 'start') {
      return formTime || (is12Hour ? '6:00 PM' : '18:00');
    }
    return formEndTime || formTime || (is12Hour ? '8:00 PM' : '20:00');
  }, [timeAdjusterTarget, formTime, formEndTime, is12Hour]);

  // Extract parsed hour & minute from active adjuster target
  const [adjHour24, adjMinute] = useMemo(() => {
    return parseHourAndMinute(currentTimeForAdjuster);
  }, [currentTimeForAdjuster]);

  const adjHour12 = useMemo(() => {
    const h = adjHour24 % 12;
    return h === 0 ? 12 : h;
  }, [adjHour24]);

  const adjPeriod = useMemo(() => {
    return adjHour24 >= 12 ? 'PM' : 'AM';
  }, [adjHour24]);

  // Set time value to the currently active target (start or end)
  const setTargetTimeValue = (val: string) => {
    if (timeAdjusterTarget === 'start') {
      setFormTime(val);
    } else {
      setFormEndTime(val);
    }
  };

  // Scroll wheel / button adjuster for Hour
  const handleAdjustHour = (delta: number) => {
    const nextH24 = (adjHour24 + delta + 24) % 24;
    const mStr = String(adjMinute).padStart(2, '0');
    if (is12Hour) {
      const p = nextH24 >= 12 ? 'PM' : 'AM';
      let h12 = nextH24 % 12;
      if (h12 === 0) h12 = 12;
      setTargetTimeValue(`${h12}:${mStr} ${p}`);
    } else {
      setTargetTimeValue(`${String(nextH24).padStart(2, '0')}:${mStr}`);
    }
  };

  // Scroll wheel / button adjuster for Minute (steps by delta, e.g. +/- 5)
  const handleAdjustMinute = (delta: number) => {
    let nextM = adjMinute + delta;
    let nextH24 = adjHour24;
    if (nextM >= 60) {
      nextM = nextM % 60;
      nextH24 = (nextH24 + 1) % 24;
    } else if (nextM < 0) {
      nextM = (nextM + 60) % 60;
      nextH24 = (nextH24 - 1 + 24) % 24;
    }
    const mStr = String(nextM).padStart(2, '0');
    if (is12Hour) {
      const p = nextH24 >= 12 ? 'PM' : 'AM';
      let h12 = nextH24 % 12;
      if (h12 === 0) h12 = 12;
      setTargetTimeValue(`${h12}:${mStr} ${p}`);
    } else {
      setTargetTimeValue(`${String(nextH24).padStart(2, '0')}:${mStr}`);
    }
  };

  // Toggle AM / PM in 12-Hour mode
  const handleSetAmPm = (target: 'AM' | 'PM') => {
    if (adjPeriod === target) return;
    const nextH24 = (adjHour24 + 12) % 24;
    let h12 = nextH24 % 12;
    if (h12 === 0) h12 = 12;
    const mStr = String(adjMinute).padStart(2, '0');
    setTargetTimeValue(`${h12}:${mStr} ${target}`);
  };

  // Quick preset helper to calculate end time by adding duration hours to start time
  const handleSetEndDuration = (hours: number) => {
    const [startH, startM] = parseHourAndMinute(formTime || (is12Hour ? '6:00 PM' : '18:00'));
    const totalMinutes = startH * 60 + startM + Math.round(hours * 60);
    const endH24 = Math.floor(totalMinutes / 60) % 24;
    const endM = totalMinutes % 60;
    const mStr = String(endM).padStart(2, '0');
    if (is12Hour) {
      const p = endH24 >= 12 ? 'PM' : 'AM';
      let h12 = endH24 % 12;
      if (h12 === 0) h12 = 12;
      setFormEndTime(`${h12}:${mStr} ${p}`);
    } else {
      setFormEndTime(`${String(endH24).padStart(2, '0')}:${mStr}`);
    }
    setTimeAdjusterTarget('end');
  };
  const [formLocation, setFormLocation] = useState<string>('');
  const [formLocationUrl, setFormLocationUrl] = useState<string>('');
  const [formPosterUrl, setFormPosterUrl] = useState<string>('');
  const [formPosterUrls, setFormPosterUrls] = useState<string[]>([]);
  const [formPosterFit, setFormPosterFit] = useState<'contain' | 'cover'>('contain');
  const [formNewPosterUrlInput, setFormNewPosterUrlInput] = useState<string>('');
  const [showBatchPosterUrlInput, setShowBatchPosterUrlInput] = useState<boolean>(false);
  const [draftBatchPosterUrls, setDraftBatchPosterUrls] = useState<string>('');
  const [formMembers, setFormMembers] = useState<string[]>(['jimmy']);
  const [formCategory, setFormCategory] = useState<string>('Event');
  const [formLink, setFormLink] = useState<string>('');
  const [formDescription, setFormDescription] = useState<string>('');
  const [isExtendedDescEditor, setIsExtendedDescEditor] = useState<boolean>(false);
  const [showFullDescEditorModal, setShowFullDescEditorModal] = useState<boolean>(false);
  const [fullEditorTab, setFullEditorTab] = useState<'editor' | 'preview'>('editor');
  const [formHashtags, setFormHashtags] = useState<string>('');
  const [formWatchPlatforms, setFormWatchPlatforms] = useState<WatchPlatform[]>([]);

  // Registration Period Form State
  const [formHasRegistration, setFormHasRegistration] = useState<boolean>(false);
  const [formRegStartDate, setFormRegStartDate] = useState<string>('');
  const [formRegStartTime, setFormRegStartTime] = useState<string>('');
  const [formRegEndDate, setFormRegEndDate] = useState<string>('');
  const [formRegEndTime, setFormRegEndTime] = useState<string>('');
  const [formRegTimezone, setFormRegTimezone] = useState<string>('BKK');
  const [formRegUrl, setFormRegUrl] = useState<string>('');
  const [formRegNotes, setFormRegNotes] = useState<string>('');
  const [formRegMedias, setFormRegMedias] = useState<string[]>([]);
  const [formNewRegMediaInput, setFormNewRegMediaInput] = useState<string>('');

  // Purchasing / Top Spender Period Form State
  const [formHasPurchasing, setFormHasPurchasing] = useState<boolean>(false);
  const [formPurchasingAvailability, setFormPurchasingAvailability] = useState<'available' | 'sold_out'>('available');
  const [formPurchasingStartDate, setFormPurchasingStartDate] = useState<string>('');
  const [formPurchasingStartTime, setFormPurchasingStartTime] = useState<string>('');
  const [formPurchasingEndDate, setFormPurchasingEndDate] = useState<string>('');
  const [formPurchasingEndTime, setFormPurchasingEndTime] = useState<string>('');
  const [formPurchasingTimezone, setFormPurchasingTimezone] = useState<string>('BKK');
  const [formPurchasingUrl, setFormPurchasingUrl] = useState<string>('');
  const [formPurchasingLinks, setFormPurchasingLinks] = useState<PurchasingLinkItem[]>([]);
  const [formNewPurchasingLinkLabel, setFormNewPurchasingLinkLabel] = useState<string>('');
  const [formNewPurchasingLinkInput, setFormNewPurchasingLinkInput] = useState<string>('');
  const [formPurchasingNotes, setFormPurchasingNotes] = useState<string>('');
  const [formPurchasingMedias, setFormPurchasingMedias] = useState<string[]>([]);
  const [formNewPurchasingMediaInput, setFormNewPurchasingMediaInput] = useState<string>('');

  // Winner Announcement Date Form State
  const [formHasWinnerAnnouncement, setFormHasWinnerAnnouncement] = useState<boolean>(false);
  const [formWinnerAnnouncementDate, setFormWinnerAnnouncementDate] = useState<string>('');
  const [formWinnerAnnouncementTime, setFormWinnerAnnouncementTime] = useState<string>('');
  const [formWinnerAnnouncementTimezone, setFormWinnerAnnouncementTimezone] = useState<string>('BKK');
  const [formWinnerAnnouncementUrl, setFormWinnerAnnouncementUrl] = useState<string>('');
  const [formWinnerAnnouncementNotes, setFormWinnerAnnouncementNotes] = useState<string>('');
  const [formWinnerAnnouncementMedias, setFormWinnerAnnouncementMedias] = useState<string[]>([]);
  const [formNewWinnerMediaInput, setFormNewWinnerMediaInput] = useState<string>('');

  const [newPlatformName, setNewPlatformName] = useState<string>('GMMTV');
  const [newPlatformType, setNewPlatformType] = useState<string>('YouTube');
  const [newPlatformUrl, setNewPlatformUrl] = useState<string>('https://youtube.com/@gmmtv');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const regFileInputRef = useRef<HTMLInputElement | null>(null);
  const purchasingFileInputRef = useRef<HTMLInputElement | null>(null);
  const winnerFileInputRef = useRef<HTMLInputElement | null>(null);
  const bannerFileInputRef = useRef<HTMLInputElement | null>(null);

  const [isCompressingRegMedia, setIsCompressingRegMedia] = useState<boolean>(false);
  const [isCompressingPurchasingMedia, setIsCompressingPurchasingMedia] = useState<boolean>(false);
  const [isCompressingWinnerMedia, setIsCompressingWinnerMedia] = useState<boolean>(false);

  // Settings Form State
  const [draftGreeting, setDraftGreeting] = useState<string>(settings.greeting);
  const [draftGreetingSize, setDraftGreetingSize] = useState<SubtitleSizeChoice>(settings.greetingSize || 'small');
  const [draftBannerTitle, setDraftBannerTitle] = useState<string>(settings.bannerTitle || 'JIMMY SEA AVOCEAN HUB');
  const [draftBannerTitleSize, setDraftBannerTitleSize] = useState<TitleSizeChoice>(settings.bannerTitleSize || 'medium');
  const [draftBannerSubtitle, setDraftBannerSubtitle] = useState<string>(settings.bannerSubtitle);
  const [draftBannerSubtitleSize, setDraftBannerSubtitleSize] = useState<SubtitleSizeChoice>(settings.bannerSubtitleSize || 'medium');
  const [draftHeaderAlignment, setDraftHeaderAlignment] = useState<HeaderAlignmentChoice>(settings.headerAlignment || 'left');
  const [draftContainerWidth, setDraftContainerWidth] = useState<ContainerWidthChoice>(settings.containerWidth || 'auto');
  const [draftBannerTag, setDraftBannerTag] = useState<string>(settings.bannerTag || '');
  const [draftBannerImageUrl, setDraftBannerImageUrl] = useState<string>(settings.bannerImageUrl);
  const [draftBannerPhotos, setDraftBannerPhotos] = useState<string[]>(() => {
    if (settings.bannerPhotos && settings.bannerPhotos.length > 0) return settings.bannerPhotos;
    if (settings.bannerImageUrl) return [settings.bannerImageUrl];
    return [];
  });
  const [draftNewBannerUrl, setDraftNewBannerUrl] = useState<string>('');
  const [showBatchUrlInput, setShowBatchUrlInput] = useState<boolean>(false);
  const [draftBatchBannerUrls, setDraftBatchBannerUrls] = useState<string>('');
  const [copiedBannerUrlIdx, setCopiedBannerUrlIdx] = useState<number | null>(null);
  const [draftBannerPreset, setDraftBannerPreset] = useState<string>(settings.bannerPreset);
  const [draftOwnerPin, setDraftOwnerPin] = useState<string>(settings.ownerPin || 'ErnestTheStan05!');
  const [draftAdminPin, setDraftAdminPin] = useState<string>(settings.adminPin || 'Avocean2026!');
  const [draftTimeFormat, setDraftTimeFormat] = useState<'12h' | '24h'>(settings.timeFormat || '12h');
  const [draftWebsiteIcon, setDraftWebsiteIcon] = useState<string>(settings.websiteIcon || 'trio');
  const [draftMembers, setDraftMembers] = useState<Member[]>(settings.members);
  const [importJsonText, setImportJsonText] = useState<string>('');

  // Sizing classes for editable Hub Title, Subtitle & Top Greeting
  const titleSizeClass = useMemo(() => {
    const sz = settings.bannerTitleSize || 'medium';
    if (sz === 'compact') return 'text-xl sm:text-2xl lg:text-[26px]';
    if (sz === 'large') return 'text-3xl sm:text-4xl lg:text-[42px]';
    if (sz === 'xlarge') return 'text-4xl sm:text-5xl lg:text-[54px]';
    return 'text-2xl sm:text-3xl lg:text-[32px]'; // medium
  }, [settings.bannerTitleSize]);

  const subtitleSizeClass = useMemo(() => {
    const sz = settings.bannerSubtitleSize || 'medium';
    if (sz === 'small') return 'text-[11px] sm:text-xs';
    if (sz === 'large') return 'text-sm sm:text-base';
    if (sz === 'xlarge') return 'text-base sm:text-lg';
    return 'text-xs sm:text-sm'; // medium
  }, [settings.bannerSubtitleSize]);

  const greetingSizeClass = useMemo(() => {
    const sz = settings.greetingSize || 'small';
    if (sz === 'medium') return 'text-xs sm:text-sm';
    if (sz === 'large') return 'text-sm sm:text-base';
    if (sz === 'xlarge') return 'text-base sm:text-lg';
    return 'text-[11px] sm:text-xs'; // small default
  }, [settings.greetingSize]);

  // Container Width Class - Dynamic Auto-Fit to match device screen size or user preference
  const containerWidthClass = useMemo(() => {
    const mode = settings.containerWidth || 'auto';
    if (mode === 'compact') {
      return 'w-full max-w-[1340px] px-3 sm:px-4 mx-auto';
    }
    if (mode === 'wide') {
      return 'w-full max-w-[1780px] 2xl:max-w-[1920px] px-3 sm:px-6 md:px-8 xl:px-10 mx-auto';
    }
    if (mode === 'ultra') {
      return 'w-full max-w-[2160px] px-3 sm:px-6 md:px-8 xl:px-12 mx-auto';
    }
    if (mode === 'full') {
      return 'w-full max-w-[98vw] px-2 sm:px-4 md:px-6 lg:px-8 mx-auto';
    }
    // 'auto' default: automatically adapts to screen width with comfortable gutters!
    // On 1080p, 1440p, 2K/4K displays, comfortably expands up to 1880px / 2100px so content is not squished.
    return 'w-full max-w-[1780px] 2xl:max-w-[1920px] 3xl:max-w-[2160px] px-2 sm:px-4 md:px-6 xl:px-6 2xl:px-8 mx-auto';
  }, [settings.containerWidth]);

  // Dynamically update the browser tab icon (favicon) when websiteIcon changes
  useEffect(() => {
    const faviconLink = document.getElementById('app-favicon') as HTMLLinkElement | null;
    if (!faviconLink) return;

    const icon = settings.websiteIcon || 'trio';
    if (icon === 'trio' || !icon) {
      faviconLink.href = '/favicon.svg';
    } else if (icon === 'jimmy') {
      faviconLink.href = `data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="%237C3AED" stroke="%23DDD6FE" stroke-width="3"/><text x="32" y="38" font-size="34" text-anchor="middle" dominant-baseline="middle">🥑</text></svg>`;
    } else if (icon === 'sea') {
      faviconLink.href = `data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="%230284C7" stroke="%23BAE6FD" stroke-width="3"/><text x="32" y="38" font-size="34" text-anchor="middle" dominant-baseline="middle">🌊</text></svg>`;
    } else if (icon === 'avocean') {
      faviconLink.href = `data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="%2316A34A" stroke="%23BBF7D0" stroke-width="3"/><text x="32" y="38" font-size="34" text-anchor="middle" dominant-baseline="middle">💚</text></svg>`;
    } else if (icon.startsWith('http://') || icon.startsWith('https://') || icon.startsWith('data:')) {
      faviconLink.href = icon;
    } else {
      const encoded = encodeURIComponent(icon);
      faviconLink.href = `data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="%230F172A" stroke="%2338BDF8" stroke-width="3"/><text x="32" y="38" font-size="28" text-anchor="middle" dominant-baseline="middle">${encoded}</text></svg>`;
    }
  }, [settings.websiteIcon]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  const toggleTimeFormat = () => {
    const nextFormat: '12h' | '24h' = is12Hour ? '24h' : '12h';
    const updated = { ...settings, timeFormat: nextFormat };
    setSettings(updated);
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(updated));
    } catch (e) {
      console.warn('Could not save time format', e);
    }
    saveSettingsToFirestore(updated).catch(() => {});
    showToast(`Time format switched to ${nextFormat === '12h' ? '12-Hour AM/PM' : '24-Hour'}`);
  };

  // Sync to local storage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch (e) {
      console.warn('Storage save failed', e);
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_EVENTS_KEY, JSON.stringify(events));
    } catch (e) {
      console.warn('Storage save failed', e);
    }
  }, [events]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ROLE_KEY, userRole);
      localStorage.setItem(STORAGE_ADMIN_KEY, userRole !== 'visitor' ? 'true' : 'false');
    } catch (e) {
      console.warn('Storage save failed', e);
    }
  }, [userRole]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_REMINDERS_KEY, JSON.stringify(userReminders));
    } catch (e) {
      console.warn('Storage save failed', e);
    }
  }, [userReminders]);

  // Open Login Modal with specific tab and mode
  const openLoginModal = (targetRole: 'admin' | 'owner' = 'owner', mode: 'signin' | 'register' = 'signin') => {
    setLoginMode(mode);
    setLoginRoleTab(targetRole);
    setLoginEmailInput('');
    setLoginPasswordInput('');
    setLoginError('');
    setShowLoginPassword(false);
    setRegError('');
    setRegEmailInput('');
    setRegDisplayNameInput('');
    setRegPasswordInput('');
    setRegConfirmPasswordInput('');
    setRegAdminPasscodeInput('');
    setRegCategory('general');
    setRegAssignedClubId('');
    setRegAssignedClubName('');
    setRegCustomClubName('');
    setShowRegPassword(false);
    setShowRegAuthCode(false);
    setLoginModalOpen(true);
  };

  // Submit Admin Account Registration (with own email, passcode, and selected category)
  const handleRegisterAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError('');

    if (regPasswordInput !== regConfirmPasswordInput) {
      setRegError('Password and confirmation do not match.');
      return;
    }
    if (regPasswordInput.length < 6) {
      setRegError('Password / passcode must be at least 6 characters.');
      return;
    }
    if (!regAdminPasscodeInput.trim()) {
      setRegError('Please enter the private Admin Authorization Code provided by the Hub Owner.');
      return;
    }

    const assignedName =
      regCategory === 'fanclub'
        ? (regCustomClubName.trim() || regAssignedClubName.trim())
        : '';

    if (regCategory === 'fanclub' && !assignedName) {
      setRegError('Please select or specify the fan club you are requesting admin access for.');
      return;
    }

    setRegLoading(true);
    try {
      const res = await registerAdminAccount(
        regEmailInput,
        regPasswordInput,
        regDisplayNameInput,
        regAdminPasscodeInput,
        regCategory,
        regAssignedClubId || undefined,
        assignedName || undefined
      );

      if (res.success && res.account) {
        setLoginModalOpen(false);
        setRegEmailInput('');
        setRegDisplayNameInput('');
        setRegPasswordInput('');
        setRegConfirmPasswordInput('');
        setRegAdminPasscodeInput('');
        setRegCategory('general');
        setRegAssignedClubId('');
        setRegAssignedClubName('');
        setRegCustomClubName('');
        setRegError('');

        const categoryLabel =
          regCategory === 'fanclub'
            ? `Fan Club Admin (${assignedName})`
            : 'General Admin';

        showToast(`🎉 Request submitted for ${res.account.displayName} (${categoryLabel})! Awaiting approval by Hub Owner (Ernest).`);
      } else {
        setRegError(res.error || 'Could not submit admin request. Please check your details.');
      }
    } catch (err: any) {
      setRegError(err?.message || 'Error submitting admin request. Please try again.');
    } finally {
      setRegLoading(false);
    }
  };

  // Approve Admin Account (Owner only) with optional category/scope
  const handleApproveAdmin = async (
    emailToApprove: string,
    overrides?: {
      adminCategory?: AdminCategory;
      assignedClubId?: string;
      assignedClubName?: string;
      assignedClubIds?: string[];
      assignedClubNames?: string[];
    }
  ) => {
    if (!isOwner) return;
    try {
      const res = await approveAdminAccount(emailToApprove, currentUserEmail, overrides);
      if (res.success) {
        showToast(`✅ Approved admin access for ${emailToApprove}! They can now log in.`);
      } else {
        showToast(res.error || 'Could not approve admin account.');
      }
    } catch (err: any) {
      showToast(err?.message || 'Error approving admin account.');
    }
  };

  // Update existing Admin Account Scope / Category (Owner only)
  const handleSaveAdminScope = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner || !editingAdminScope) return;

    // Collect all selected club IDs and names
    const finalClubIds = [...scopeSelectedClubIds];
    const finalClubNames = [...scopeSelectedClubNames];

    // If custom club name is entered, add it
    if (scopeCustomClubName.trim() && !finalClubNames.includes(scopeCustomClubName.trim())) {
      finalClubNames.push(scopeCustomClubName.trim());
    }

    // Fallback if legacy single fields were set
    if (scopeClubIdEdit && !finalClubIds.includes(scopeClubIdEdit)) {
      finalClubIds.push(scopeClubIdEdit);
    }
    if (scopeClubNameEdit.trim() && !finalClubNames.includes(scopeClubNameEdit.trim())) {
      finalClubNames.push(scopeClubNameEdit.trim());
    }

    if (scopeCategoryEdit === 'fanclub' && finalClubNames.length === 0) {
      showToast('Please select or add at least one fan club for this admin.');
      return;
    }

    const assignedDisplay = finalClubNames.join(', ');

    try {
      const res = await updateAdminAccountScope(editingAdminScope.email, currentUserEmail, {
        adminCategory: scopeCategoryEdit,
        assignedClubId: scopeCategoryEdit === 'fanclub' ? (finalClubIds[0] || '') : '',
        assignedClubName: scopeCategoryEdit === 'fanclub' ? assignedDisplay : '',
        assignedClubIds: scopeCategoryEdit === 'fanclub' ? finalClubIds : [],
        assignedClubNames: scopeCategoryEdit === 'fanclub' ? finalClubNames : []
      });

      if (res.success) {
        showToast(`✅ Updated scope for ${editingAdminScope.email}: ${scopeCategoryEdit === 'fanclub' ? `Fan Club Admin (${assignedDisplay})` : 'General Admin'}`);
        setEditingAdminScope(null);
      } else {
        showToast(res.error || 'Could not update admin scope.');
      }
    } catch (err: any) {
      showToast(err?.message || 'Error updating admin scope.');
    }
  };

  // Create Admin Account Directly (Owner only, pre-approved without needing auth code)
  const handleDirectCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner) return;
    setDirectError('');

    if (!directEmail.trim() || !directEmail.includes('@')) {
      setDirectError('Please enter a valid email address.');
      return;
    }
    if (directPassword.length < 6) {
      setDirectError('Password must be at least 6 characters.');
      return;
    }

    const finalClubIds = [...directSelectedClubIds];
    const finalClubNames = [...directSelectedClubNames];
    if (directCustomClubName.trim() && !finalClubNames.includes(directCustomClubName.trim())) {
      finalClubNames.push(directCustomClubName.trim());
    }
    if (directClubId && !finalClubIds.includes(directClubId)) {
      finalClubIds.push(directClubId);
    }
    if (directClubName.trim() && !finalClubNames.includes(directClubName.trim())) {
      finalClubNames.push(directClubName.trim());
    }

    if (directCategory === 'fanclub' && finalClubNames.length === 0) {
      setDirectError('Please select or enter at least one assigned fan club.');
      return;
    }

    const assignedDisplay = finalClubNames.join(', ');

    setDirectLoading(true);
    try {
      const res = await createAdminAccountDirectly(
        {
          email: directEmail,
          password: directPassword,
          displayName: directDisplayName.trim() || directEmail.split('@')[0],
          adminCategory: directCategory,
          assignedClubId: directCategory === 'fanclub' ? (finalClubIds[0] || undefined) : undefined,
          assignedClubName: directCategory === 'fanclub' ? (assignedDisplay || undefined) : undefined,
          assignedClubIds: directCategory === 'fanclub' ? finalClubIds : undefined,
          assignedClubNames: directCategory === 'fanclub' ? finalClubNames : undefined
        },
        currentUserEmail
      );

      if (res.success && res.account) {
        showToast(`🎉 Created approved ${directCategory === 'fanclub' ? `Fan Club Admin (${assignedDisplay})` : 'General Admin'} for ${res.account.displayName}!`);
        setIsDirectCreateOpen(false);
        setDirectEmail('');
        setDirectPassword('');
        setDirectDisplayName('');
        setDirectCategory('general');
        setDirectClubId('');
        setDirectClubName('');
        setDirectCustomClubName('');
        setDirectSelectedClubIds([]);
        setDirectSelectedClubNames([]);
        setDirectError('');
      } else {
        setDirectError(res.error || 'Could not create admin account.');
      }
    } catch (err: any) {
      setDirectError(err?.message || 'Error creating admin account.');
    } finally {
      setDirectLoading(false);
    }
  };

  // Decline / Reject Admin Request (Owner only)
  const handleRejectAdmin = async (emailToReject: string) => {
    if (!isOwner) return;
    if (!window.confirm(`Decline admin request for "${emailToReject}"?`)) {
      return;
    }
    try {
      const res = await rejectAdminAccount(emailToReject, currentUserEmail);
      if (res.success) {
        showToast(`Declined admin request for "${emailToReject}".`);
      } else {
        showToast(res.error || 'Could not decline admin request.');
      }
    } catch (err: any) {
      showToast(err?.message || 'Error declining admin request.');
    }
  };

  // Revoke / Delete Admin Account (Owner only)
  const handleDeleteAdmin = async (emailToDelete: string) => {
    if (!isOwner) return;
    if (!window.confirm(`Revoke and remove admin account "${emailToDelete}"? They will no longer be able to log in.`)) {
      return;
    }
    try {
      const res = await deleteAdminAccount(emailToDelete, currentUserEmail);
      if (res.success) {
        showToast(`Admin account "${emailToDelete}" removed.`);
      } else {
        showToast(res.error || 'Could not remove admin account.');
      }
    } catch (err: any) {
      showToast(err?.message || 'Error removing admin account.');
    }
  };

  // Verify Login with Email and Password
  const handleVerifyLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginLoading(true);

    try {
      const email = loginEmailInput.trim();
      const pass = loginPasswordInput.trim();
      const res = await authenticateUserAccount(email, pass);

      if (res.success && res.account) {
        setUserRole(res.account.role);
        setCurrentAccount(res.account);
        setIsEditMode(true);
        setLoginModalOpen(false);
        setLoginPasswordInput('');
        setLoginError('');

        try {
          localStorage.setItem('avocean_current_account', JSON.stringify(res.account));
          localStorage.setItem(STORAGE_ROLE_KEY, res.account.role);
        } catch {}

        // Audit Log
        recordAuditLog({
          userEmail: res.account.email,
          role: res.account.role,
          actionType: 'login',
          details: `Logged in as ${res.account.role === 'owner' ? 'Owner' : 'Admin'} (${res.account.displayName})`
        }).catch(() => {});

        showToast(
          res.account.role === 'owner'
            ? '👑 Owner Mode unlocked! Full access granted.'
            : '🛡️ Admin Mode unlocked! You can now add and edit calendar events.'
        );
      } else {
        const errorMsg = res.error || 'Invalid email or password.';
        setLoginError(errorMsg);

        // Audit Log for failed login
        recordAuditLog({
          userEmail: email || 'unknown@avocean',
          role: 'admin',
          actionType: 'login_failed',
          details: `Failed login attempt with email "${email}": ${errorMsg}`
        }).catch(() => {});
      }
    } catch (err: any) {
      setLoginError(err?.message || 'Authentication error. Please try again.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = () => {
    const prevEmail = currentUserEmail;
    const prevRole = userRole;

    recordAuditLog({
      userEmail: prevEmail,
      role: prevRole === 'owner' ? 'owner' : 'admin',
      actionType: 'logout',
      details: `User ${prevEmail} logged out from ${prevRole} session`
    }).catch(() => {});

    setUserRole('visitor');
    setCurrentAccount(null);
    setIsEditMode(false);
    setScheduleScannerModalOpen(false);
    try {
      localStorage.removeItem('avocean_current_account');
      localStorage.setItem(STORAGE_ROLE_KEY, 'visitor');
    } catch {}
    showToast('Logged out. Switched to Visitor View.');
  };

  // Open Change Password Modal
  const openChangePasswordModal = (targetEmail?: string) => {
    const email = targetEmail || currentAccount?.email || '';
    setChangePassEmail(email);
    setCurrentPasswordInput('');
    setNewPasswordInput('');
    setConfirmPasswordInput('');
    setPasswordError('');
    setShowPasswordField(false);
    setChangePasswordModalOpen(true);
  };

  // Submit Password Change
  const handleSubmitChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError('');

    if (newPasswordInput !== confirmPasswordInput) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }
    if (newPasswordInput.length < 6) {
      setPasswordError('Password must be at least 6 characters long.');
      return;
    }

    setIsUpdatingPassword(true);
    try {
      const res = await updateAdminAccountPassword(changePassEmail, currentPasswordInput, newPasswordInput);
      if (res.success) {
        if (currentAccount && currentAccount.email.toLowerCase() === changePassEmail.trim().toLowerCase()) {
          const updatedSession = { ...currentAccount, password: newPasswordInput.trim() };
          setCurrentAccount(updatedSession);
          try {
            localStorage.setItem('avocean_current_account', JSON.stringify(updatedSession));
          } catch {}
        }
        setChangePasswordModalOpen(false);
        setCurrentPasswordInput('');
        setNewPasswordInput('');
        setConfirmPasswordInput('');
        showToast(`Password successfully updated for ${changePassEmail}!`);
      } else {
        setPasswordError(res.error || 'Could not update password. Please verify current password.');
      }
    } catch (err: any) {
      setPasswordError(err?.message || 'Error updating password.');
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  // Toggle Member Filter Pill
  const toggleMemberFilter = (memberId: string) => {
    setActiveMemberIds((prev) => {
      if (prev.includes(memberId)) {
        if (prev.length === 1) return settings.members.map((m) => m.id);
        return prev.filter((id) => id !== memberId);
      }
      return [...prev, memberId];
    });
  };

  // Calendar Navigation
  const handlePrevMonth = () => {
    setCurrentMonthDate((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentMonthDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const handleJumpToToday = () => {
    const now = new Date();
    const currentTodayStr = toDateKey(now.getFullYear(), now.getMonth(), now.getDate());
    setTodayDateStr(currentTodayStr);
    setCurrentMonthDate(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedDateStr(currentTodayStr);
    setSelectedDayActiveEventId(null);
    setMonthPickerOpen(false);
    showToast(`Jumped to Today: ${formatDetailFullDate(currentTodayStr)} (${userLocalTimezone})`);
  };

  // Close calendar month/year dropdown on outside click or Escape
  useEffect(() => {
    if (!monthPickerOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (monthPickerRef.current && !monthPickerRef.current.contains(event.target as Node)) {
        setMonthPickerOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMonthPickerOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [monthPickerOpen]);

  // Build Calendar Grid for Current Month
  const calendarDays = useMemo(() => {
    const year = currentMonthDate.getFullYear();
    const month = currentMonthDate.getMonth();
    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: ({ day: number; dateStr: string } | null)[] = [];
    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push(null);
    }
    for (let day = 1; day <= daysInMonth; day++) {
      cells.push({
        day,
        dateStr: toDateKey(year, month, day)
      });
    }
    while (cells.length % 7 !== 0) {
      cells.push(null);
    }

    const weeks: ({ day: number; dateStr: string } | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) {
      weeks.push(cells.slice(i, i + 7));
    }
    return weeks;
  }, [currentMonthDate]);

  const displayedWeeks = useMemo(() => {
    if (!showWeekOnly) return calendarDays;
    const matchingWeek = calendarDays.find((week) =>
      week.some((cell) => cell && cell.dateStr === selectedDateStr)
    );
    return matchingWeek ? [matchingWeek] : [calendarDays[0]];
  }, [calendarDays, showWeekOnly, selectedDateStr]);

  const allCalendarEvents = useMemo(() => {
    return mergeAutoSeriesEpisodes(events, settings.dismissedAutoEventIds);
  }, [events, settings.dismissedAutoEventIds]);

  const filteredEvents = useMemo(() => {
    return allCalendarEvents.filter((ev) =>
      (ev.members || []).some((mId) => activeMemberIds.includes(mId))
    );
  }, [allCalendarEvents, activeMemberIds]);

  // Fast per-month event counts for the open Month/Year dropdown picker
  const monthPickerEventCounts = useMemo(() => {
    const counts = Array<number>(12).fill(0);
    if (!monthPickerOpen) return counts;
    const yearPrefix = `${monthPickerYear}-`;
    filteredEvents.forEach((ev) => {
      if (isEffectiveRecurringYearly(ev)) {
        const m = parseDateKey(ev.date).getMonth();
        if (m >= 0 && m < 12) counts[m] += 1;
        return;
      }
      const start = ev.date || '';
      const end = ev.endDate || start;
      if (!start) return;
      if (start.startsWith(yearPrefix) || end.startsWith(yearPrefix)) {
        const seenMonths = new Set<number>();
        getDateRangeKeys(start, end).forEach((dKey) => {
          if (dKey.startsWith(yearPrefix)) {
            const m = Number(dKey.slice(5, 7)) - 1;
            if (m >= 0 && m < 12) seenMonths.add(m);
          }
        });
        seenMonths.forEach((m) => {
          counts[m] += 1;
        });
      }
    });
    return counts;
  }, [filteredEvents, monthPickerOpen, monthPickerYear]);

  const eventsByDate = useMemo(() => {
    const map: Record<string, ScheduleEvent[]> = {};
    const displayYear = currentMonthDate.getFullYear();
    const selectedYear = parseDateKey(selectedDateStr).getFullYear();
    const todayYear = parseDateKey(todayDateStr).getFullYear();
    const yearsToProject = Array.from(
      new Set([displayYear - 1, displayYear, displayYear + 1, selectedYear, todayYear])
    );

    filteredEvents.forEach((ev) => {
      const dates = isEffectiveRecurringYearly(ev)
        ? yearsToProject.flatMap((yr) => getRecurringDateRangeForYear(ev, yr))
        : getDateRangeKeys(ev.date, ev.endDate);
      dates.forEach((dateKey) => {
        if (!map[dateKey]) map[dateKey] = [];
        if (!map[dateKey].some((existing) => existing.id === ev.id)) {
          map[dateKey].push(ev);
        }
      });
    });
    Object.keys(map).forEach((k) => {
      map[k].sort((a, b) => {
        const aRec = isEffectiveRecurringYearly(a);
        const bRec = isEffectiveRecurringYearly(b);
        if (aRec && !bRec) return -1;
        if (!aRec && bRec) return 1;
        if (a.isAllDay && !b.isAllDay) return -1;
        if (!a.isAllDay && b.isAllDay) return 1;
        return (a.time || '').localeCompare(b.time || '');
      });
    });
    return map;
  }, [filteredEvents, currentMonthDate, selectedDateStr, todayDateStr]);

  const selectedDayEvents = eventsByDate[selectedDateStr] || [];

  // Map purchasing periods across calendar dates (for Option 2 milestones & Option 3 monthly strip)
  const purchasingByDate = useMemo(() => {
    const map: Record<
      string,
      { starts: ScheduleEvent[]; ends: ScheduleEvent[]; active: ScheduleEvent[] }
    > = {};
    filteredEvents.forEach((ev) => {
      if (!ev.hasPurchasingPeriod && !ev.purchasingStartDate && !ev.purchasingEndDate) return;
      const start = ev.purchasingStartDate || ev.purchasingEndDate || '';
      const end = ev.purchasingEndDate || start;
      if (!start) return;
      const range = getDateRangeKeys(start, end);
      range.forEach((dateKey) => {
        if (!map[dateKey]) {
          map[dateKey] = { starts: [], ends: [], active: [] };
        }
        if (!map[dateKey].active.some((e) => e.id === ev.id)) {
          map[dateKey].active.push(ev);
        }
        if (dateKey === start && !map[dateKey].starts.some((e) => e.id === ev.id)) {
          map[dateKey].starts.push(ev);
        }
        if (dateKey === end && !map[dateKey].ends.some((e) => e.id === ev.id)) {
          map[dateKey].ends.push(ev);
        }
      });
    });
    return map;
  }, [filteredEvents]);

  // Purchasing timeline phase for dot color-coding:
  // 'active' (green) | 'upcoming' (yellow) | 'ending_soon' (orange) | 'sold_out' (red) | 'closed' (past/ended slate)
  const getPurchasingTimelinePhase = (
    ev: ScheduleEvent
  ): 'active' | 'upcoming' | 'ending_soon' | 'sold_out' | 'closed' => {
    const pInfo = getPurchasingStatusInfo(ev, todayDateStr, nowMs);
    if (pInfo.status === 'sold_out') return 'sold_out';
    if (pInfo.status === 'closed' || pInfo.status === 'none') return 'closed';
    if (pInfo.status === 'upcoming') return 'upcoming';

    const startDate = ev.purchasingStartDate || '';
    const endDate = ev.purchasingEndDate || startDate;
    const tz = ev.purchasingTimezone || ev.timezone || 'BKK';
    const startUtcMs = getPeriodBoundaryUtcMs(startDate, ev.purchasingStartTime, tz, 'start');
    let endUtcMs = getPeriodBoundaryUtcMs(endDate, ev.purchasingEndTime, tz, 'end');
    if (
      startUtcMs !== null &&
      endUtcMs !== null &&
      startDate === endDate &&
      ev.purchasingStartTime &&
      ev.purchasingEndTime &&
      endUtcMs <= startUtcMs
    ) {
      endUtcMs += 24 * 60 * 60 * 1000;
    }
    if (endUtcMs !== null) {
      const remainingMs = endUtcMs - nowMs;
      const totalMs = startUtcMs !== null ? Math.max(0, endUtcMs - startUtcMs) : 0;
      const almostDoneThresholdMs =
        totalMs >= 3 * 24 * 60 * 60 * 1000
          ? 48 * 60 * 60 * 1000 // Final 48 hours for multi-day campaigns
          : Math.min(6 * 60 * 60 * 1000, totalMs * 0.25); // Final 25% (up to 6h) for short campaigns
      if (remainingMs <= almostDoneThresholdMs) {
        return 'ending_soon';
      }
    }
    return 'active';
  };

  // Purchasing periods overlapping the currently displayed calendar month (Option 3 banner strip)
  // Keeps past & sold-out timelines visible per month so historical months stay browsable too
  const monthPurchasingPeriods = useMemo(() => {
    const year = currentMonthDate.getFullYear();
    const month = currentMonthDate.getMonth();
    const monthStartKey = toDateKey(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const monthEndKey = toDateKey(year, month, daysInMonth);

    const list = filteredEvents.filter((ev) => {
      if (!ev.hasPurchasingPeriod && !ev.purchasingStartDate && !ev.purchasingEndDate) return false;
      const start = ev.purchasingStartDate || ev.purchasingEndDate || '';
      const end = ev.purchasingEndDate || start;
      if (!start) return false;
      return start <= monthEndKey && end >= monthStartKey;
    });

    const phaseRank = (ev: ScheduleEvent) => {
      const ph = getPurchasingTimelinePhase(ev);
      if (ph === 'ending_soon') return 0;
      if (ph === 'active') return 1;
      if (ph === 'upcoming') return 2;
      if (ph === 'sold_out') return 3;
      return 4;
    };

    return list.sort((a, b) => {
      const rankDiff = phaseRank(a) - phaseRank(b);
      if (rankDiff !== 0) return rankDiff;
      return (a.purchasingStartDate || '').localeCompare(b.purchasingStartDate || '');
    });
  }, [filteredEvents, currentMonthDate, todayDateStr, nowMs]);

  // Map winner announcement dates across the calendar (e.g., Dec 25 reveal for a Jan 9 event)
  const winnerAnnouncementsByDate = useMemo(() => {
    const map: Record<string, ScheduleEvent[]> = {};
    filteredEvents.forEach((ev) => {
      if (!ev.hasWinnerAnnouncement && !ev.winnerAnnouncementDate) return;
      const announceDate = ev.winnerAnnouncementDate || '';
      if (!announceDate) return;
      if (!map[announceDate]) {
        map[announceDate] = [];
      }
      if (!map[announceDate].some((e) => e.id === ev.id)) {
        map[announceDate].push(ev);
      }
    });
    return map;
  }, [filteredEvents]);

  // Winner announcements occurring in the currently displayed calendar month
  const monthWinnerAnnouncements = useMemo(() => {
    const year = currentMonthDate.getFullYear();
    const month = currentMonthDate.getMonth();
    const monthStartKey = toDateKey(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const monthEndKey = toDateKey(year, month, daysInMonth);

    return filteredEvents
      .filter((ev) => {
        if (!ev.hasWinnerAnnouncement && !ev.winnerAnnouncementDate) return false;
        const d = ev.winnerAnnouncementDate || '';
        return Boolean(d && d >= monthStartKey && d <= monthEndKey);
      })
      .sort((a, b) =>
        (a.winnerAnnouncementDate || '').localeCompare(b.winnerAnnouncementDate || '') ||
        a.title.localeCompare(b.title)
      );
  }, [filteredEvents, currentMonthDate]);

  const hasPurchasingPhaseFilter = purchasingPhaseFilters.length > 0;
  const isWinnerFilterSelected = purchasingPhaseFilters.includes('winner');
  const showWinnerIndicators = !hasPurchasingPhaseFilter || isWinnerFilterSelected;

  const matchesPurchasingPhaseFilter = (ev: ScheduleEvent): boolean => {
    if (!hasPurchasingPhaseFilter) return true;
    const ph = getPurchasingTimelinePhase(ev);
    if (ph === 'closed') return false;
    return purchasingPhaseFilters.includes(ph);
  };

  const filteredPurchasingByDate = useMemo(() => {
    if (!hasPurchasingPhaseFilter) return purchasingByDate;
    const map: Record<
      string,
      { starts: ScheduleEvent[]; ends: ScheduleEvent[]; active: ScheduleEvent[] }
    > = {};
    Object.entries(purchasingByDate).forEach(([dateKey, entry]) => {
      const starts = entry.starts.filter(matchesPurchasingPhaseFilter);
      const ends = entry.ends.filter(matchesPurchasingPhaseFilter);
      const active = entry.active.filter(matchesPurchasingPhaseFilter);
      if (starts.length > 0 || ends.length > 0 || active.length > 0) {
        map[dateKey] = { starts, ends, active };
      }
    });
    return map;
  }, [purchasingByDate, purchasingPhaseFilters, todayDateStr, nowMs]);

  const filteredMonthPurchasingPeriods = useMemo(() => {
    if (!hasPurchasingPhaseFilter) return monthPurchasingPeriods;
    return monthPurchasingPeriods.filter(matchesPurchasingPhaseFilter);
  }, [monthPurchasingPeriods, purchasingPhaseFilters, todayDateStr, nowMs]);

  const purchasingFilterCounts = useMemo(() => {
    const counts = {
      active: 0,
      upcoming: 0,
      ending_soon: 0,
      sold_out: 0,
      winner: monthWinnerAnnouncements.length
    };
    monthPurchasingPeriods.forEach((ev) => {
      const ph = getPurchasingTimelinePhase(ev);
      if (ph === 'active') counts.active += 1;
      else if (ph === 'upcoming') counts.upcoming += 1;
      else if (ph === 'ending_soon') counts.ending_soon += 1;
      else if (ph === 'sold_out') counts.sold_out += 1;
    });
    return counts;
  }, [monthPurchasingPeriods, monthWinnerAnnouncements, todayDateStr, nowMs]);

  const selectedDayPurchasingEvents = filteredPurchasingByDate[selectedDateStr]?.active || [];

  const selectedDayWinnerEvents = showWinnerIndicators
    ? (winnerAnnouncementsByDate[selectedDateStr] || []).filter(
        (ev) => ev.date !== selectedDateStr || isWinnerFilterSelected
      )
    : [];

  const jumpToEventOnCalendar = (ev: ScheduleEvent) => {
    const targetDateStr = isEffectiveRecurringYearly(ev)
      ? getNextRecurringDateKey(ev.date, todayDateStr)
      : ev.date;
    const dt = parseDateKey(targetDateStr);
    setShowCalendarEvents(true);
    setCurrentMonthDate(new Date(dt.getFullYear(), dt.getMonth(), 1));
    setSelectedDateStr(targetDateStr);
    setSelectedDayActiveEventId(ev.id);
  };

  const formattedSelectedDate = useMemo(() => {
    const dt = parseDateKey(selectedDateStr);
    const dayName = SHORT_DAYS[dt.getDay()];
    const dayNum = dt.getDate();
    const monthName = SHORT_MONTHS[dt.getMonth()];
    return `${dayName} ${dayNum} ${monthName}`;
  }, [selectedDateStr]);

  const formatDetailFullDate = (dateStr: string) => {
    const dt = parseDateKey(dateStr);
    const dayName = FULL_DAYS[dt.getDay()];
    const dayNum = dt.getDate();
    const monthName = MONTHS[dt.getMonth()];
    const year = dt.getFullYear();
    return `${dayName}, ${dayNum} ${monthName} ${year}`;
  };

  // Open Add Event Modal
  const openAddEventModal = (defaultDate = selectedDateStr) => {
    if (!canEditEvents) {
      openLoginModal('admin');
      return;
    }
    setEditingEvent(null);
    setFormTitle('');
    setFormDate(defaultDate);
    setFormEndDate('');
    setFormIsMultiDay(false);
    setFormIsAllDay(false);
    setFormIsRecurringYearly(false);
    setFormRecurrenceType('birthday');
    setFormOriginYear('');
    setFormGenerateWeeklySeries(false);
    setFormWeeklyStartEp(1);
    setFormWeeklyTotalEps(10);
    setFormWeeklyIntervalDays(7);
    setFormTime(is12Hour ? '6:00 PM' : '18:00');
    setFormEndTime('');
    setTimeAdjusterTarget('start');
    setFormTimezone('BKK');
    setCustomTimezone('');
    setFormLocation('');
    setFormLocationUrl('');
    setFormPosterUrl('');
    setFormPosterUrls([]);
    setFormPosterFit('contain');
    setFormNewPosterUrlInput('');
    setShowBatchPosterUrlInput(false);
    setDraftBatchPosterUrls('');
    setFormMembers(['jimmy', 'sea']);
    setFormCategory('Event');
    setFormLink('');
    setFormDescription('');
    setIsExtendedDescEditor(false);
    setShowFullDescEditorModal(false);
    setFullEditorTab('editor');
    setFormHashtags('#JimmySea #AVOCEAN');
    setFormWatchPlatforms([]);
    setNewPlatformUrl('');
    setNewPlatformName('');
    setNewPlatformType('');
    setFormHasRegistration(false);
    setFormRegStartDate('');
    setFormRegStartTime(is12Hour ? '10:00 AM' : '10:00');
    setFormRegEndDate('');
    setFormRegEndTime(is12Hour ? '6:00 PM' : '18:00');
    setFormRegTimezone('BKK');
    setFormRegUrl('');
    setFormRegNotes('');
    setFormRegMedias([]);
    setFormNewRegMediaInput('');
    setFormHasPurchasing(false);
    setFormPurchasingAvailability('available');
    setFormPurchasingStartDate('');
    setFormPurchasingStartTime(is12Hour ? '10:00 AM' : '10:00');
    setFormPurchasingEndDate('');
    setFormPurchasingEndTime(is12Hour ? '11:59 PM' : '23:59');
    setFormPurchasingTimezone('BKK');
    setFormPurchasingUrl('');
    setFormPurchasingLinks([]);
    setFormNewPurchasingLinkLabel('');
    setFormNewPurchasingLinkInput('');
    setFormPurchasingNotes('');
    setFormPurchasingMedias([]);
    setFormNewPurchasingMediaInput('');
    setFormHasWinnerAnnouncement(false);
    setFormWinnerAnnouncementDate('');
    setFormWinnerAnnouncementTime(is12Hour ? '6:00 PM' : '18:00');
    setFormWinnerAnnouncementTimezone('BKK');
    setFormWinnerAnnouncementUrl('');
    setFormWinnerAnnouncementNotes('');
    setFormWinnerAnnouncementMedias([]);
    setFormNewWinnerMediaInput('');
    setShowTimeAdjuster(true);
    setEventModalOpen(true);
  };

  // Owner-Only: Open Add Event Modal pre-filled from a scanned web schedule candidate
  const openAddEventModalWithDraft = (candidate: ScannedScheduleCandidate) => {
    if (!isOwner) return;
    setScheduleScannerModalOpen(false);
    openAddEventModal(candidate.date || selectedDateStr);
    setFormTitle(candidate.title || '');
    setFormDate(candidate.date || selectedDateStr);
    const hasEnd = Boolean(candidate.endDate && candidate.endDate > candidate.date);
    setFormIsMultiDay(hasEnd);
    setFormEndDate(hasEnd && candidate.endDate ? candidate.endDate : '');
    const isAllDay = Boolean(candidate.isAllDay || !candidate.time);
    setFormIsAllDay(isAllDay);
    if (!isAllDay && candidate.time) {
      setFormTime(is12Hour ? formatTime12h(candidate.time) : candidate.time);
      setFormEndTime(candidate.endTime ? (is12Hour ? formatTime12h(candidate.endTime) : candidate.endTime) : '');
    } else {
      setFormTime(is12Hour ? '6:00 PM' : '18:00');
      setFormEndTime('');
    }
    const tz = candidate.timezone || 'BKK';
    const matchedTz = ALL_TIMEZONES.find((t) => t.code === tz);
    if (matchedTz) {
      setFormTimezone(matchedTz.code);
      setCustomTimezone('');
    } else {
      setFormTimezone('CUSTOM');
      setCustomTimezone(tz);
    }
    setShowTimeAdjuster(!isAllDay);
    setFormLocation(candidate.location || '');
    setFormLocationUrl(candidate.locationUrl ? normalizeExternalUrl(candidate.locationUrl) : '');
    setFormMembers(candidate.members && candidate.members.length > 0 ? candidate.members : ['jimmy', 'sea']);
    setFormCategory(candidate.category || 'Event');

    const primaryLink = candidate.link ? normalizeExternalUrl(candidate.link) : '';
    setFormLink(primaryLink);

    // Pre-fill all multi-photo posters extracted from the post / thread / carousel
    const cleanPosters = (candidate.posterUrls || [])
      .map((u) => normalizeExternalUrl(u))
      .filter(Boolean);
    setFormPosterUrls(cleanPosters);
    setFormPosterUrl(cleanPosters[0] || '');
    setFormPosterFit('contain');

    // Combine description with any additional thread continuation links
    const extraThreadLinks = (candidate.threadLinks || [])
      .map((u) => normalizeExternalUrl(u))
      .filter((u) => Boolean(u) && u !== primaryLink);
    let combinedDesc = (candidate.description || '').trim();
    if (extraThreadLinks.length > 0) {
      const threadBlock = `Thread / Continuation Links:\n${extraThreadLinks.join('\n')}`;
      combinedDesc = combinedDesc ? `${combinedDesc}\n\n${threadBlock}` : threadBlock;
    }
    setFormDescription(combinedDesc);
    setIsExtendedDescEditor(combinedDesc.length > 200 || combinedDesc.split('\n').length > 5);
    setFormHashtags(candidate.hashtags || '#JimmySea #AVOCEAN');

    // Pre-fill extracted live / social media watch pages (TikTok Live, Facebook Live, YouTube, etc.)
    const cleanWatchPlatforms: WatchPlatform[] = (candidate.watchPlatforms || [])
      .map((wp, idx) => {
        const cleanUrl = normalizeExternalUrl(wp.url);
        if (!cleanUrl) return null;
        return {
          id: wp.id || `wp-${Date.now()}-${idx}`,
          name: (wp.name || wp.platform || 'Live').trim(),
          platform: (wp.platform || 'Live Stream').trim(),
          url: cleanUrl,
        };
      })
      .filter((wp): wp is WatchPlatform => Boolean(wp));
    setFormWatchPlatforms(cleanWatchPlatforms);

    // Pre-fill optional Registration Period extracted from thread/carousel
    if (candidate.registration) {
      setFormHasRegistration(true);
      setFormRegStartDate(candidate.registration.startDate || '');
      setFormRegStartTime(candidate.registration.startTime || (is12Hour ? '10:00 AM' : '10:00'));
      setFormRegEndDate(candidate.registration.endDate || '');
      setFormRegEndTime(candidate.registration.endTime || (is12Hour ? '6:00 PM' : '18:00'));
      setFormRegTimezone(tz);
      setFormRegUrl(candidate.registration.url ? normalizeExternalUrl(candidate.registration.url) : '');
      setFormRegNotes(candidate.registration.notes || '');
    }

    // Pre-fill optional Purchasing / Top Spender Period extracted from thread/carousel
    if (candidate.purchasing) {
      const isFanMeeting =
        /fan\s*meeting/i.test(candidate.category || '') || /fan\s*meeting/i.test(candidate.title || '');
      const fanMeetingDeadline = candidate.endDate || candidate.date || '';
      setFormHasPurchasing(true);
      setFormPurchasingAvailability('available');
      setFormPurchasingStartDate(candidate.purchasing.startDate || '');
      setFormPurchasingStartTime(candidate.purchasing.startTime || (is12Hour ? '10:00 AM' : '10:00'));
      setFormPurchasingEndDate(
        isFanMeeting ? (fanMeetingDeadline || candidate.purchasing.endDate || '') : (candidate.purchasing.endDate || '')
      );
      setFormPurchasingEndTime(candidate.purchasing.endTime || (is12Hour ? '11:59 PM' : '23:59'));
      setFormPurchasingTimezone(tz);
      const purchUrl = candidate.purchasing.url ? normalizeExternalUrl(candidate.purchasing.url) : '';
      setFormPurchasingUrl(purchUrl);
      setFormPurchasingLinks(
        purchUrl
          ? [{ label: inferPurchasingStoreLabel(purchUrl), url: purchUrl }]
          : []
      );
      setFormPurchasingNotes(candidate.purchasing.notes || '');
    }

    // Pre-fill optional Winner Announcement extracted from thread/carousel
    if (candidate.winnerAnnouncement) {
      setFormHasWinnerAnnouncement(true);
      setFormWinnerAnnouncementDate(candidate.winnerAnnouncement.date || '');
      setFormWinnerAnnouncementTime(candidate.winnerAnnouncement.time || (is12Hour ? '6:00 PM' : '18:00'));
      setFormWinnerAnnouncementTimezone(tz);
      setFormWinnerAnnouncementUrl(
        candidate.winnerAnnouncement.url ? normalizeExternalUrl(candidate.winnerAnnouncement.url) : ''
      );
      setFormWinnerAnnouncementNotes(candidate.winnerAnnouncement.notes || '');
    }
  };

  // Owner-Only: Directly approve and save a scanned schedule candidate to Cloud Firestore
  const handleApproveScannedEvent = async (candidate: ScannedScheduleCandidate): Promise<boolean> => {
    if (!isOwner) return false;
    try {
      const isAllDay = Boolean(candidate.isAllDay || !candidate.time);
      const tz = candidate.timezone || 'BKK';
      const safeLink = candidate.link ? normalizeExternalUrl(candidate.link) : '';
      const cleanPosters = (candidate.posterUrls || [])
        .map((u) => normalizeExternalUrl(u))
        .filter(Boolean);

      const extraThreadLinks = (candidate.threadLinks || [])
        .map((u) => normalizeExternalUrl(u))
        .filter((u) => Boolean(u) && u !== safeLink);
      let combinedDesc = (candidate.description || '').trim();
      if (extraThreadLinks.length > 0) {
        const threadBlock = `Thread / Continuation Links:\n${extraThreadLinks.join('\n')}`;
        combinedDesc = combinedDesc ? `${combinedDesc}\n\n${threadBlock}` : threadBlock;
      }

      const purchUrl = candidate.purchasing?.url ? normalizeExternalUrl(candidate.purchasing.url) : '';
      const cleanWatchPlatforms: WatchPlatform[] = (candidate.watchPlatforms || [])
        .map((wp, idx) => {
          const cleanUrl = normalizeExternalUrl(wp.url);
          if (!cleanUrl) return null;
          return {
            id: wp.id || `wp-${Date.now()}-${idx}`,
            name: (wp.name || wp.platform || 'Live').trim(),
            platform: (wp.platform || 'Live Stream').trim(),
            url: cleanUrl,
          };
        })
        .filter((wp): wp is WatchPlatform => Boolean(wp));

      const newEvent: ScheduleEvent = {
        id: `ev-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        title: candidate.title.trim(),
        date: candidate.date,
        endDate: candidate.endDate && candidate.endDate > candidate.date ? candidate.endDate : undefined,
        isAllDay,
        isRecurringYearly: false,
        time: isAllDay ? 'All Day' : (candidate.time || '').trim(),
        endTime: isAllDay ? undefined : (candidate.endTime?.trim() || undefined),
        timezone: isAllDay ? undefined : tz,
        location: (candidate.location || '').trim(),
        locationUrl: candidate.locationUrl ? normalizeExternalUrl(candidate.locationUrl) : '',
        posterUrl: cleanPosters[0] || '',
        posterUrls: cleanPosters.length > 0 ? cleanPosters : undefined,
        posterFit: 'contain',
        members: candidate.members && candidate.members.length > 0 ? candidate.members : ['jimmy', 'sea'],
        category: candidate.category || 'Event',
        link: safeLink,
        description: combinedDesc,
        hashtags: (candidate.hashtags || '#JimmySea #AVOCEAN').trim(),
        watchPlatforms: cleanWatchPlatforms,
        // Registration Period from thread/carousel
        ...(candidate.registration
          ? {
              hasRegistration: true,
              registrationStartDate: candidate.registration.startDate || undefined,
              registrationStartTime: candidate.registration.startTime || undefined,
              registrationEndDate: candidate.registration.endDate || undefined,
              registrationEndTime: candidate.registration.endTime || undefined,
              registrationTimezone:
                candidate.registration.startDate || candidate.registration.endDate ? tz : undefined,
              registrationUrl: candidate.registration.url ? normalizeExternalUrl(candidate.registration.url) : undefined,
              registrationNotes: candidate.registration.notes || undefined,
            }
          : {}),
        // Purchasing / Top Spender Period from thread/carousel
        ...(candidate.purchasing
          ? {
              hasPurchasingPeriod: true,
              purchasingAvailability: 'available' as const,
              purchasingStartDate: candidate.purchasing.startDate || undefined,
              purchasingStartTime: candidate.purchasing.startTime || undefined,
              purchasingEndDate:
                (/fan\s*meeting/i.test(candidate.category || '') || /fan\s*meeting/i.test(candidate.title || ''))
                  ? (candidate.endDate || candidate.date || candidate.purchasing.endDate || undefined)
                  : (candidate.purchasing.endDate || undefined),
              purchasingEndTime: candidate.purchasing.endTime || undefined,
              purchasingTimezone:
                candidate.purchasing.startDate || candidate.purchasing.endDate ? tz : undefined,
              purchasingUrl: purchUrl,
              purchasingLinks: purchUrl
                ? [{ label: inferPurchasingStoreLabel(purchUrl), url: purchUrl }]
                : [],
              purchasingNotes: candidate.purchasing.notes || undefined,
            }
          : {}),
        // Winner Announcement from thread/carousel
        ...(candidate.winnerAnnouncement
          ? {
              hasWinnerAnnouncement: true,
              winnerAnnouncementDate: candidate.winnerAnnouncement.date || undefined,
              winnerAnnouncementTime: candidate.winnerAnnouncement.time || undefined,
              winnerAnnouncementTimezone: candidate.winnerAnnouncement.date ? tz : undefined,
              winnerAnnouncementUrl: candidate.winnerAnnouncement.url
                ? normalizeExternalUrl(candidate.winnerAnnouncement.url)
                : undefined,
              winnerAnnouncementNotes: candidate.winnerAnnouncement.notes || undefined,
            }
          : {}),
      };

      await saveEventToFirestore(newEvent);

      setEvents((prev) => [...prev, newEvent]);

      recordAuditLog({
        userEmail: currentUserEmail,
        role: 'owner',
        actionType: 'create_event',
        details: `Approved scanned schedule "${newEvent.title}" (${newEvent.date}${newEvent.time ? ` at ${newEvent.time}` : ''}${cleanPosters.length > 0 ? `, ${cleanPosters.length} photo${cleanPosters.length === 1 ? '' : 's'}` : ''})`
      }).catch(() => {});

      setSelectedDateStr(newEvent.date);
      setSelectedDayActiveEventId(null);
      const dt = parseDateKey(newEvent.date);
      setCurrentMonthDate(new Date(dt.getFullYear(), dt.getMonth(), 1));
      showToast(
        `Added "${newEvent.title}"${cleanPosters.length > 0 ? ` with ${cleanPosters.length} photo${cleanPosters.length === 1 ? '' : 's'}` : ''} and synced to Cloud Firestore!`
      );
      return true;
    } catch (err: any) {
      console.error('Could not save approved scanned event:', err);
      showToast(`Could not add event: ${err?.message || 'Please check your connection and try again.'}`);
      return false;
    }
  };

  // Owner-Only: Directly approve and save a scanned Project to Cloud Firestore
  const handleApproveScannedProject = async (candidate: ScannedProjectCandidate): Promise<boolean> => {
    if (!isOwner) return false;
    try {
      const cleanPhotos = (candidate.posterUrls || [])
        .map((u) => normalizeExternalUrl(u))
        .filter(Boolean);
      const cleanWatchLinks = (candidate.watchLinks || [])
        .map((wl, idx) => {
          const url = normalizeExternalUrl(wl.url);
          if (!url) return null;
          return {
            id: `wl-${Date.now()}-${idx}`,
            label: (wl.label || wl.platform || 'Watch').trim(),
            platform: wl.platform?.trim() || undefined,
            url,
          };
        })
        .filter((wl): wl is { id: string; label: string; platform: string | undefined; url: string } => Boolean(wl));

      const isBrandProject =
        candidate.category === 'owned_brands' || candidate.category === 'partner_brands';
      const cleanAvatarUrl = candidate.avatarUrl ? normalizeExternalUrl(candidate.avatarUrl) : '';
      const cleanBannerUrl = candidate.bannerUrl ? normalizeExternalUrl(candidate.bannerUrl) : '';

      const newProject: CareerProject = {
        id: `proj-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        title: candidate.title.trim(),
        englishTitle: candidate.englishTitle?.trim() || undefined,
        thaiTitle: candidate.thaiTitle?.trim() || undefined,
        category: candidate.category || 'shows',
        artist: candidate.artist || 'jimmysea',
        status: candidate.status || 'upcoming',
        year: candidate.year?.trim() || undefined,
        releaseDate: candidate.releaseDate?.trim() || undefined,
        role: candidate.role?.trim() || undefined,
        jimmyRole: candidate.jimmyRole?.trim() || undefined,
        seaRole: candidate.seaRole?.trim() || undefined,
        director: candidate.director?.trim() || undefined,
        episodeCount: candidate.episodeCount?.trim() || undefined,
        platform: candidate.platform?.trim() || undefined,
        description: (candidate.description || '').trim(),
        avatarUrl: cleanAvatarUrl || undefined,
        bannerUrl: cleanBannerUrl || undefined,
        imageUrl: isBrandProject ? (cleanBannerUrl || cleanPhotos[0] || '') : (cleanPhotos[0] || ''),
        mediaPhotos: cleanPhotos.length > 0 ? cleanPhotos : undefined,
        mediaFit: 'contain',
        primaryLink: candidate.primaryLink ? normalizeExternalUrl(candidate.primaryLink) : undefined,
        watchLinks: cleanWatchLinks.length > 0 ? cleanWatchLinks : undefined,
        twitterUrl: candidate.twitterUrl ? normalizeExternalUrl(candidate.twitterUrl) : undefined,
        instagramUrl: candidate.instagramUrl ? normalizeExternalUrl(candidate.instagramUrl) : undefined,
        officialWebsiteUrl: candidate.officialWebsiteUrl ? normalizeExternalUrl(candidate.officialWebsiteUrl) : undefined,
        tags: candidate.tags && candidate.tags.length > 0 ? candidate.tags : undefined,
        updatedAt: new Date().toISOString(),
      };

      await saveCareerProjectToFirestore(newProject);
      setCareerProjects((prev) => [newProject, ...prev]);
      recordAuditLog({
        userEmail: currentUserEmail,
        role: 'owner',
        actionType: 'edit_career_project',
        details: `Approved scanned project "${newProject.title}" (${newProject.category})`
      }).catch(() => {});
      showToast(`Added "${newProject.title}" to Projects Hub!`);
      return true;
    } catch (err: any) {
      console.error('Could not save approved scanned project:', err);
      showToast(`Could not add project: ${err?.message || 'Please try again.'}`);
      return false;
    }
  };

  // Owner-Only: Directly approve and save a scanned Fan Club OR attach a Fan Club Event to a Fan Club
  const handleApproveScannedFanClub = async (
    candidate: ScannedFanClubCandidate,
    targetClubId?: string
  ): Promise<boolean> => {
    if (!isOwner) return false;
    try {
      const cleanPhotos = (candidate.posterUrls || [])
        .map((u) => normalizeExternalUrl(u))
        .filter(Boolean);

      if (candidate.entryType === 'club_event' && candidate.clubEvent) {
        const ev = candidate.clubEvent;
        const newClubEvent: FanClubEvent = {
          id: `fcev-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          title: ev.title.trim(),
          category: ev.category || 'other',
          date: ev.date,
          endDate: ev.endDate && ev.endDate > ev.date ? ev.endDate : undefined,
          time: ev.time?.trim() || undefined,
          location: ev.location?.trim() || undefined,
          locationUrl: ev.locationUrl ? normalizeExternalUrl(ev.locationUrl) : undefined,
          description: (ev.description || '').trim() || undefined,
          link: ev.link ? normalizeExternalUrl(ev.link) : undefined,
          donationUrl: ev.donationUrl ? normalizeExternalUrl(ev.donationUrl) : undefined,
          hasFundraisingGoal: Boolean(ev.hasFundraisingGoal),
          targetAmount: ev.hasFundraisingGoal ? ev.targetAmount : undefined,
          currentAmount: ev.hasFundraisingGoal ? ev.currentAmount : undefined,
          currency: ev.hasFundraisingGoal ? ev.currency || 'THB' : undefined,
          posterUrl: cleanPhotos[0] || undefined,
          photos: cleanPhotos.length > 0 ? cleanPhotos : undefined,
          photoAspect: 'auto',
        };

        const existingClub = targetClubId ? fanClubs.find((c) => c.id === targetClubId) : undefined;
        if (existingClub) {
          const updatedClub: FanClub = {
            ...existingClub,
            events: [newClubEvent, ...(existingClub.events || [])],
            updatedAt: new Date().toISOString(),
          };
          await saveFanClubToFirestore(updatedClub);
          setFanClubs((prev) => prev.map((c) => (c.id === updatedClub.id ? updatedClub : c)));
          recordAuditLog({
            userEmail: currentUserEmail,
            role: 'owner',
            actionType: 'edit_fan_club',
            details: `Approved scanned fan club event "${newClubEvent.title}" under "${updatedClub.name}"`
          }).catch(() => {});
          showToast(`Added "${newClubEvent.title}" to ${updatedClub.name}!`);
          return true;
        }

        // Create a new Fan Club with this event attached
        const clubInfo = candidate.club;
        const newClub: FanClub = {
          id: `fc-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          name: (ev.clubName || clubInfo.name || 'New Fan Club').trim(),
          actor: clubInfo.actor || 'everyone',
          countryCode: (clubInfo.countryCode || 'GLOBAL').toUpperCase(),
          countryName: clubInfo.countryName || 'Global / International',
          city: clubInfo.city?.trim() || undefined,
          flagEmoji: clubInfo.flagEmoji || '🌐',
          description: (clubInfo.description || '').trim(),
          handle: (ev.clubHandle || clubInfo.handle || '').trim() || undefined,
          bannerUrl: cleanPhotos[0] || undefined,
          bannerFit: 'contain',
          socials: (clubInfo.socials || [])
            .map((s) => ({ ...s, url: normalizeExternalUrl(s.url) }))
            .filter((s) => Boolean(s.url)),
          hashtags: clubInfo.hashtags?.trim() || undefined,
          tags: clubInfo.tags && clubInfo.tags.length > 0 ? clubInfo.tags : undefined,
          events: [newClubEvent],
          updatedAt: new Date().toISOString(),
        };
        await saveFanClubToFirestore(newClub);
        setFanClubs((prev) => [newClub, ...prev]);
        recordAuditLog({
          userEmail: currentUserEmail,
          role: 'owner',
          actionType: 'edit_fan_club',
          details: `Created fan club "${newClub.name}" with scanned event "${newClubEvent.title}"`
        }).catch(() => {});
        showToast(`Created "${newClub.name}" with event "${newClubEvent.title}"!`);
        return true;
      }

      // Standard Fan Club Directory entry
      const clubInfo = candidate.club;
      const newClub: FanClub = {
        id: `fc-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        name: clubInfo.name.trim(),
        actor: clubInfo.actor || 'everyone',
        countryCode: (clubInfo.countryCode || 'GLOBAL').toUpperCase(),
        countryName: clubInfo.countryName || 'Global / International',
        city: clubInfo.city?.trim() || undefined,
        flagEmoji: clubInfo.flagEmoji || '🌐',
        description: (clubInfo.description || '').trim(),
        handle: clubInfo.handle?.trim() || undefined,
        bannerUrl: cleanPhotos[0] || undefined,
        bannerFit: 'contain',
        socials: (clubInfo.socials || [])
          .map((s) => ({ ...s, url: normalizeExternalUrl(s.url) }))
          .filter((s) => Boolean(s.url)),
        hashtags: clubInfo.hashtags?.trim() || undefined,
        tags: clubInfo.tags && clubInfo.tags.length > 0 ? clubInfo.tags : undefined,
        events: [],
        updatedAt: new Date().toISOString(),
      };
      await saveFanClubToFirestore(newClub);
      setFanClubs((prev) => [newClub, ...prev]);
      recordAuditLog({
        userEmail: currentUserEmail,
        role: 'owner',
        actionType: 'edit_fan_club',
        details: `Approved scanned fan club "${newClub.name}" (${newClub.countryName})`
      }).catch(() => {});
      showToast(`Added "${newClub.name}" to Fan Clubs Directory!`);
      return true;
    } catch (err: any) {
      console.error('Could not save approved scanned fan club:', err);
      showToast(`Could not save fan club: ${err?.message || 'Please try again.'}`);
      return false;
    }
  };

  // Owner-Only: Directly approve and save a scanned Food Support project to Cloud Firestore
  const handleApproveScannedFoodSupport = async (
    candidate: ScannedFoodSupportCandidate
  ): Promise<boolean> => {
    if (!isOwner) return false;
    try {
      const cleanPhotos = (candidate.proofPhotos || [])
        .map((u) => normalizeExternalUrl(u))
        .filter(Boolean);
      const proofMedia: ProofMedia[] = cleanPhotos.map((url, idx) => ({
        id: `pm-${Date.now()}-${idx}`,
        type: 'image',
        url,
      }));

      const newFoodProject: FoodSupportProject = {
        id: `food-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        title: candidate.title.trim(),
        actor: candidate.actor || 'everyone',
        supportType: candidate.supportType || 'food_truck',
        customSupportType:
          candidate.supportType === 'other' ? candidate.customSupportType?.trim() || undefined : undefined,
        status: candidate.status || 'open',
        eventName: candidate.eventName?.trim() || undefined,
        eventDate: candidate.eventDate?.trim() || undefined,
        location: candidate.location?.trim() || undefined,
        countryCode: (candidate.countryCode || 'TH').toUpperCase(),
        countryName: candidate.countryName || 'Thailand',
        flagEmoji: candidate.flagEmoji || '🇹🇭',
        organizerName: (candidate.organizerName || 'Fan Support Team').trim(),
        organizerContactUrl: candidate.organizerContactUrl
          ? normalizeExternalUrl(candidate.organizerContactUrl)
          : undefined,
        description: (candidate.description || '').trim(),
        targetAmount: Number.isFinite(candidate.targetAmount) ? candidate.targetAmount : 0,
        currentAmount: Number.isFinite(candidate.currentAmount) ? candidate.currentAmount : 0,
        currency: (candidate.currency || 'THB').trim(),
        donationUrl: candidate.donationUrl ? normalizeExternalUrl(candidate.donationUrl) : undefined,
        announcementUrl: candidate.announcementUrl ? normalizeExternalUrl(candidate.announcementUrl) : undefined,
        deadline: candidate.deadline?.trim() || undefined,
        proofMedia,
        deliveryNotes: candidate.deliveryNotes?.trim() || undefined,
        hashtags: candidate.hashtags?.trim() || undefined,
        tags: candidate.tags && candidate.tags.length > 0 ? candidate.tags : undefined,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      await saveFoodProjectToFirestore(newFoodProject);
      setFoodProjects((prev) => [newFoodProject, ...prev]);
      recordAuditLog({
        userEmail: currentUserEmail,
        role: 'owner',
        actionType: 'edit_food_project',
        details: `Approved scanned food support project "${newFoodProject.title}" by ${newFoodProject.organizerName}`
      }).catch(() => {});
      showToast(`Added "${newFoodProject.title}" to Food Support!`);
      return true;
    } catch (err: any) {
      console.error('Could not save approved scanned food support project:', err);
      showToast(`Could not add food support project: ${err?.message || 'Please try again.'}`);
      return false;
    }
  };

  // Open Edit Event Modal
  const openEditEventModal = (ev: ScheduleEvent) => {
    if (!canEditEvents) {
      openLoginModal('admin');
      return;
    }
    setEditingEvent(ev);
    setFormTitle(ev.title || '');
    setFormDate(ev.date || selectedDateStr);
    const isMulti = Boolean(ev.endDate && ev.endDate > ev.date);
    setFormIsMultiDay(isMulti);
    setFormEndDate(ev.endDate || '');

    const isAllDay = Boolean(ev.isAllDay || ev.time?.toLowerCase() === 'all day');
    setFormIsAllDay(isAllDay);
    setFormIsRecurringYearly(isEffectiveRecurringYearly(ev));
    setFormRecurrenceType(getEffectiveRecurrenceType(ev));
    const inferredOrigin = inferRecurringOriginYear(ev);
    setFormOriginYear(inferredOrigin ? String(inferredOrigin) : '');
    setFormGenerateWeeklySeries(false);
    setFormWeeklyStartEp(1);
    setFormWeeklyTotalEps(10);
    setFormWeeklyIntervalDays(7);

    let parsedTime = ev.time || '';
    let parsedTz = ev.timezone || '';

    if (!parsedTz && parsedTime) {
      const parts = parsedTime.trim().split(/\s+/);
      if (parts.length >= 2) {
        parsedTime = parts[0];
        parsedTz = parts.slice(1).join(' ');
      } else {
        parsedTz = 'BKK';
      }
    }
    if (!parsedTz) parsedTz = 'BKK';

    if (parsedTime && !isAllDay) {
      if (is12Hour) {
        parsedTime = formatTime12h(parsedTime);
      }
    } else if (!isAllDay) {
      parsedTime = is12Hour ? '6:00 PM' : '18:00';
    }

    let parsedEndTime = ev.endTime || '';
    if (parsedEndTime && !isAllDay) {
      if (is12Hour) {
        parsedEndTime = formatTime12h(parsedEndTime);
      }
    }

    setFormTime(parsedTime);
    setFormEndTime(parsedEndTime);
    setTimeAdjusterTarget('start');

    const matched = ALL_TIMEZONES.find((t) => t.code === parsedTz);
    if (matched) {
      setFormTimezone(matched.code);
      setCustomTimezone('');
    } else {
      setFormTimezone('CUSTOM');
      setCustomTimezone(parsedTz);
    }
    setShowTimeAdjuster(!isAllDay);

    setFormLocation(ev.location || '');
    setFormLocationUrl(ev.locationUrl || '');
    const evPosters = getEventPosters(ev);
    setFormPosterUrls(evPosters);
    setFormPosterUrl(evPosters[0] || '');
    setFormPosterFit(ev.posterFit || 'contain');
    setFormNewPosterUrlInput('');
    setShowBatchPosterUrlInput(false);
    setDraftBatchPosterUrls('');
    setFormMembers(ev.members && ev.members.length ? ev.members : ['jimmy']);
    setFormCategory(ev.category || 'Event');
    setFormLink(ev.link || '');
    const currentDesc = ev.description || ev.notes || '';
    setFormDescription(currentDesc);
    setIsExtendedDescEditor(currentDesc.length > 200 || currentDesc.split('\n').length > 5);
    setShowFullDescEditorModal(false);
    setFullEditorTab('editor');
    setFormHashtags(ev.hashtags || '');
    setFormWatchPlatforms(ev.watchPlatforms ? [...ev.watchPlatforms] : []);
    setNewPlatformUrl('');
    setNewPlatformName('');
    setNewPlatformType('');
    // Populate registration period fields
    setFormHasRegistration(Boolean(ev.hasRegistration || ev.registrationStartDate));
    setFormRegStartDate(ev.registrationStartDate || '');
    setFormRegStartTime(ev.registrationStartTime || '');
    setFormRegEndDate(ev.registrationEndDate || '');
    setFormRegEndTime(ev.registrationEndTime || '');
    setFormRegTimezone(ev.registrationTimezone || ev.timezone || 'BKK');
    setFormRegUrl(ev.registrationUrl || '');
    setFormRegNotes(ev.registrationNotes || '');
    setFormRegMedias(ev.registrationMedias ? [...ev.registrationMedias] : []);
    setFormNewRegMediaInput('');
    // Populate purchasing period fields
    setFormHasPurchasing(Boolean(ev.hasPurchasingPeriod || ev.purchasingStartDate));
    setFormPurchasingAvailability(ev.purchasingAvailability === 'sold_out' ? 'sold_out' : 'available');
    setFormPurchasingStartDate(ev.purchasingStartDate || '');
    setFormPurchasingStartTime(ev.purchasingStartTime || '');
    setFormPurchasingEndDate(ev.purchasingEndDate || '');
    setFormPurchasingEndTime(ev.purchasingEndTime || '');
    setFormPurchasingTimezone(ev.purchasingTimezone || ev.timezone || 'BKK');
    setFormPurchasingUrl(ev.purchasingUrl || '');
    setFormPurchasingLinks(getEventPurchasingLinks(ev));
    setFormNewPurchasingLinkLabel('');
    setFormNewPurchasingLinkInput('');
    setFormPurchasingNotes(ev.purchasingNotes || '');
    setFormPurchasingMedias(ev.purchasingMedias ? [...ev.purchasingMedias] : []);
    setFormNewPurchasingMediaInput('');
    // Populate winner announcement fields
    setFormHasWinnerAnnouncement(Boolean(ev.hasWinnerAnnouncement || ev.winnerAnnouncementDate));
    setFormWinnerAnnouncementDate(ev.winnerAnnouncementDate || '');
    setFormWinnerAnnouncementTime(ev.winnerAnnouncementTime || '');
    setFormWinnerAnnouncementTimezone(ev.winnerAnnouncementTimezone || ev.timezone || 'BKK');
    setFormWinnerAnnouncementUrl(ev.winnerAnnouncementUrl || '');
    setFormWinnerAnnouncementNotes(ev.winnerAnnouncementNotes || '');
    setFormWinnerAnnouncementMedias(ev.winnerAnnouncementMedias ? [...ev.winnerAnnouncementMedias] : []);
    setFormNewWinnerMediaInput('');
    setEventModalOpen(true);
  };

  // Submit Add/Edit Event Form
  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      showToast('Please enter an event title.');
      return;
    }

    setIsSavingEvent(true);

    try {
      const resolvedTimezone =
        formTimezone === 'CUSTOM'
          ? customTimezone.trim() || 'UTC'
          : formTimezone;

      const resolvedEndDate =
        formIsMultiDay && formEndDate && formEndDate > formDate
          ? formEndDate
          : undefined;

      // Shared compression helper so identical base64 photos stay identical across posters & winner media (no duplicates)
      const compressedDataUrlCache = new Map<string, string>();
      const compressMediaIfNeeded = async (raw: string): Promise<string> => {
        if (!raw.startsWith('data:image/') || raw.length <= 70 * 1024) return raw;
        const cached = compressedDataUrlCache.get(raw);
        if (cached) return cached;
        let result = raw;
        try {
          result = await compressDataUrl(raw, 900, 0.72);
        } catch (compErr) {
          console.warn('Poster auto-compression fallback:', compErr);
        }
        compressedDataUrlCache.set(raw, result);
        return result;
      };

      // Prepare registration, purchasing, and winner media lists including any pending inputs
      let finalRegMediasList = [...formRegMedias];
      if (formNewRegMediaInput.trim() && !finalRegMediasList.includes(formNewRegMediaInput.trim())) {
        finalRegMediasList.push(formNewRegMediaInput.trim());
      }
      finalRegMediasList = finalRegMediasList.filter(Boolean);

      let finalPurchasingMediasList = [...formPurchasingMedias];
      if (formNewPurchasingMediaInput.trim() && !finalPurchasingMediasList.includes(formNewPurchasingMediaInput.trim())) {
        finalPurchasingMediasList.push(formNewPurchasingMediaInput.trim());
      }
      finalPurchasingMediasList = finalPurchasingMediasList.filter(Boolean);

      let rawWinnerMediasList = [...formWinnerAnnouncementMedias];
      const pendingWinnerMedia = formNewWinnerMediaInput.trim();
      if (pendingWinnerMedia && !rawWinnerMediasList.includes(pendingWinnerMedia)) {
        rawWinnerMediasList.push(pendingWinnerMedia);
      }
      rawWinnerMediasList = rawWinnerMediasList.filter(Boolean);

      const finalWinnerMediasList: string[] = [];
      for (const w of rawWinnerMediasList) {
        const comp = await compressMediaIfNeeded(w);
        if (!finalWinnerMediasList.includes(comp)) {
          finalWinnerMediasList.push(comp);
        }
      }

      // Prepare posters list: combine formPosterUrls, any unsaved poster input, and all winner media photos
      let finalPostersList = [...formPosterUrls];
      if (formNewPosterUrlInput.trim() && !finalPostersList.includes(formNewPosterUrlInput.trim())) {
        finalPostersList.push(formNewPosterUrlInput.trim());
      }
      if (finalPostersList.length === 0 && formPosterUrl.trim()) {
        finalPostersList.push(formPosterUrl.trim());
      }
      if (formHasWinnerAnnouncement && rawWinnerMediasList.length > 0) {
        for (const w of rawWinnerMediasList) {
          if (!finalPostersList.includes(w)) {
            finalPostersList.push(w);
          }
        }
      }
      finalPostersList = finalPostersList.filter(Boolean);

      // Auto-compress any base64 data URLs in the posters list (reusing exact compressed strings for winner media)
      const compressedPostersList: string[] = [];
      for (const p of finalPostersList) {
        const comp = await compressMediaIfNeeded(p);
        if (!compressedPostersList.includes(comp)) {
          compressedPostersList.push(comp);
        }
      }

      const primaryPoster = compressedPostersList[0] || '';

      const parsedOriginYearNum = Number(formOriginYear.trim());
      const resolvedOriginYear =
        formIsRecurringYearly &&
        formOriginYear.trim() !== '' &&
        Number.isInteger(parsedOriginYearNum) &&
        parsedOriginYearNum >= 1900 &&
        parsedOriginYearNum <= 2100
          ? parsedOriginYearNum
          : undefined;

      const newEvent: ScheduleEvent = {
        id: editingEvent ? editingEvent.id : `ev-${Date.now()}`,
        title: formTitle.trim(),
        date: formDate,
        endDate: resolvedEndDate || undefined,
        isAllDay: formIsAllDay,
        isRecurringYearly: formIsRecurringYearly,
        recurrenceType: formIsRecurringYearly ? formRecurrenceType : undefined,
        originYear: resolvedOriginYear,
        time: formIsAllDay ? 'All Day' : formTime.trim(),
        endTime: formIsAllDay ? undefined : (formEndTime.trim() ? formEndTime.trim() : undefined),
        timezone: formIsAllDay ? undefined : resolvedTimezone,
        location: formLocation.trim(),
        locationUrl: formLocationUrl.trim(),
        posterUrl: primaryPoster,
        posterUrls: compressedPostersList.length > 0 ? compressedPostersList : undefined,
        posterFit: formPosterFit,
        members: formMembers.length > 0 ? formMembers : [settings.members[0].id],
        category: formCategory,
        link: formLink.trim(),
        description: formDescription.trim(),
        hashtags: formHashtags.trim(),
        watchPlatforms: formWatchPlatforms,
        // Registration Period Fields
        hasRegistration: formHasRegistration,
        registrationStartDate: formHasRegistration && formRegStartDate ? formRegStartDate : undefined,
        registrationStartTime: formHasRegistration && formRegStartTime.trim() ? formRegStartTime.trim() : undefined,
        registrationEndDate: formHasRegistration && formRegEndDate ? formRegEndDate : undefined,
        registrationEndTime: formHasRegistration && formRegEndTime.trim() ? formRegEndTime.trim() : undefined,
        registrationTimezone: formHasRegistration && formRegStartDate ? formRegTimezone : undefined,
        registrationUrl: formHasRegistration && formRegUrl.trim() ? normalizeExternalUrl(formRegUrl) : undefined,
        registrationNotes: formHasRegistration && formRegNotes.trim() ? formRegNotes.trim() : undefined,
        registrationMedias: formHasRegistration && finalRegMediasList.length > 0 ? finalRegMediasList : undefined,
        // Purchasing / Top Spender Period Fields
        hasPurchasingPeriod: formHasPurchasing,
        purchasingAvailability: formHasPurchasing ? formPurchasingAvailability : 'available',
        purchasingStartDate: formHasPurchasing && formPurchasingStartDate ? formPurchasingStartDate : undefined,
        purchasingStartTime: formHasPurchasing && formPurchasingStartTime.trim() ? formPurchasingStartTime.trim() : undefined,
        purchasingEndDate: formHasPurchasing
          ? (formPurchasingEndDate ||
              ((/fan\s*meeting/i.test(formCategory) || /fan\s*meeting/i.test(formTitle))
                ? (formEndDate || formDate || undefined)
                : undefined))
          : undefined,
        purchasingEndTime: formHasPurchasing && formPurchasingEndTime.trim() ? formPurchasingEndTime.trim() : undefined,
        purchasingTimezone: formHasPurchasing && formPurchasingStartDate ? formPurchasingTimezone : undefined,
        ...(() => {
          if (!formHasPurchasing) {
            return { purchasingUrl: '', purchasingLinks: [] };
          }
          const combined: PurchasingLinkItem[] = [];
          const seenKeys = new Set<string>();
          const pushItem = (rawItem: PurchasingLinkItem) => {
            const normalizedUrl = normalizeExternalUrl(rawItem.url);
            const cleanedLabel = (rawItem.label || '').trim() || (normalizedUrl ? inferPurchasingStoreLabel(normalizedUrl) : '');
            if (!normalizedUrl && !cleanedLabel) return;
            const dedupeKey = normalizedUrl
              ? `url:${normalizedUrl.toLowerCase()}`
              : `store:${cleanedLabel.toLowerCase()}`;
            if (seenKeys.has(dedupeKey)) return;
            seenKeys.add(dedupeKey);
            combined.push({
              label: cleanedLabel,
              url: normalizedUrl,
              ...(rawItem.note && rawItem.note.trim() ? { note: rawItem.note.trim() } : {})
            });
          };

          for (const existing of formPurchasingLinks) {
            pushItem(existing);
          }
          const rawPendingInput = formNewPurchasingLinkInput.trim();
          const rawPendingLabel = formNewPurchasingLinkLabel.trim();
          if (rawPendingInput || rawPendingLabel) {
            const pendingExtracted = rawPendingInput
              ? extractPurchasingLinksFromInput(rawPendingInput, rawPendingLabel)
              : [];
            if (pendingExtracted.length > 0) {
              for (const item of pendingExtracted) {
                pushItem(item);
              }
            } else if (rawPendingLabel) {
              pushItem({
                label: rawPendingLabel,
                url: '',
                ...(rawPendingInput ? { note: rawPendingInput } : {})
              });
            }
          }
          return {
            purchasingUrl: combined.find((item) => Boolean(item.url))?.url || '',
            purchasingLinks: combined
          };
        })(),
        purchasingNotes: formHasPurchasing && formPurchasingNotes.trim() ? formPurchasingNotes.trim() : undefined,
        purchasingMedias: formHasPurchasing && finalPurchasingMediasList.length > 0 ? finalPurchasingMediasList : undefined,
        // Winner Announcement Date & Details
        hasWinnerAnnouncement: formHasWinnerAnnouncement,
        winnerAnnouncementDate: formHasWinnerAnnouncement && formWinnerAnnouncementDate ? formWinnerAnnouncementDate : undefined,
        winnerAnnouncementTime: formHasWinnerAnnouncement && formWinnerAnnouncementTime.trim() ? formWinnerAnnouncementTime.trim() : undefined,
        winnerAnnouncementTimezone: formHasWinnerAnnouncement && formWinnerAnnouncementDate ? formWinnerAnnouncementTimezone : undefined,
        winnerAnnouncementUrl: formHasWinnerAnnouncement && formWinnerAnnouncementUrl.trim() ? normalizeExternalUrl(formWinnerAnnouncementUrl) : undefined,
        winnerAnnouncementNotes: formHasWinnerAnnouncement && formWinnerAnnouncementNotes.trim() ? formWinnerAnnouncementNotes.trim() : undefined,
        winnerAnnouncementMedias: formHasWinnerAnnouncement && finalWinnerMediasList.length > 0 ? finalWinnerMediasList : undefined
      };

      const shouldGenerateSeries =
        !editingEvent &&
        !formIsRecurringYearly &&
        formGenerateWeeklySeries &&
        formWeeklyTotalEps > 1;

      const eventsToSave: ScheduleEvent[] = [];
      if (shouldGenerateSeries) {
        const count = Math.min(24, Math.max(2, Math.trunc(formWeeklyTotalEps)));
        const startEp = Math.max(1, Math.trunc(formWeeklyStartEp));
        const stepDays = Math.min(31, Math.max(1, Math.trunc(formWeeklyIntervalDays)));
        const baseTimestamp = Date.now();
        for (let idx = 0; idx < count; idx++) {
          const epNum = startEp + idx;
          const isFinalEp = idx === count - 1;
          const epDate = addDaysToDateKey(formDate, idx * stepDays);
          const epEndDate = resolvedEndDate
            ? addDaysToDateKey(resolvedEndDate, idx * stepDays)
            : undefined;
          const epTitle =
            idx === 0
              ? newEvent.title
              : replaceEpisodeNumberInText(newEvent.title, startEp, epNum, {
                  isFinal: isFinalEp,
                  appendIfMissing: true
                });
          const epHashtags =
            idx === 0
              ? newEvent.hashtags
              : newEvent.hashtags
                ? replaceEpisodeNumberInText(newEvent.hashtags, startEp, epNum)
                : '';
          const epDescription =
            idx === 0
              ? newEvent.description
              : newEvent.description
                ? replaceEpisodeNumberInText(newEvent.description, startEp, epNum)
                : '';

          eventsToSave.push(
            idx === 0
              ? newEvent
              : {
                  ...newEvent,
                  id: `ev-${baseTimestamp}-ep-${epNum}`,
                  title: epTitle,
                  date: epDate,
                  endDate: epEndDate,
                  hashtags: epHashtags,
                  description: epDescription,
                  hasRegistration: false,
                  registrationStartDate: undefined,
                  registrationStartTime: undefined,
                  registrationEndDate: undefined,
                  registrationEndTime: undefined,
                  registrationTimezone: undefined,
                  registrationUrl: undefined,
                  registrationNotes: undefined,
                  registrationMedias: undefined,
                  hasPurchasingPeriod: false,
                  purchasingStartDate: undefined,
                  purchasingStartTime: undefined,
                  purchasingEndDate: undefined,
                  purchasingEndTime: undefined,
                  purchasingTimezone: undefined,
                  purchasingUrl: '',
                  purchasingLinks: [],
                  purchasingNotes: undefined,
                  purchasingMedias: undefined,
                  hasWinnerAnnouncement: false,
                  winnerAnnouncementDate: undefined,
                  winnerAnnouncementTime: undefined,
                  winnerAnnouncementTimezone: undefined,
                  winnerAnnouncementUrl: undefined,
                  winnerAnnouncementNotes: undefined,
                  winnerAnnouncementMedias: undefined
                }
          );
        }
      } else {
        eventsToSave.push(newEvent);
      }

      // 1. Await Firestore save(s) to guarantee they are safely committed to cloud
      for (const evToSave of eventsToSave) {
        await saveEventToFirestore(evToSave);
      }

      // 2. Invalidate translation cache for saved event(s) so updated links and descriptions are never stale
      setTranslationsCache((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const evSaved of eventsToSave) {
          if (next[evSaved.id]) {
            delete next[evSaved.id];
            changed = true;
          }
        }
        if (!changed) return prev;
        try {
          localStorage.setItem('avocean_translations_cache_v3', JSON.stringify(next));
        } catch {}
        return next;
      });
      setActiveTranslationViews((prev) => {
        const next = { ...prev };
        for (const evSaved of eventsToSave) {
          next[evSaved.id] = false;
        }
        return next;
      });

      // 3. Update React state
      setEvents((prev) => {
        let next = [...prev];
        for (const evSaved of eventsToSave) {
          const exists = next.some((item) => item.id === evSaved.id);
          next = exists
            ? next.map((item) => (item.id === evSaved.id ? evSaved : item))
            : [...next, evSaved];
        }
        return next;
      });

      if (detailEvent && detailEvent.id === newEvent.id) {
        setDetailEvent(newEvent);
      }

      // Record Audit Log
      recordAuditLog({
        userEmail: currentUserEmail,
        role: userRole === 'owner' ? 'owner' : 'admin',
        actionType: editingEvent ? 'edit_event' : 'create_event',
        details:
          eventsToSave.length > 1
            ? `Added ${eventsToSave.length} weekly episodes starting "${newEvent.title}" (${eventsToSave[0].date} – ${eventsToSave[eventsToSave.length - 1].date})`
            : `${editingEvent ? 'Updated' : 'Added'} event "${newEvent.title}" (${newEvent.date}${newEvent.time ? ` at ${newEvent.time}` : ''})`
      }).catch(() => {});

      const landingDateStr = isEffectiveRecurringYearly(newEvent)
        ? projectDateKeyToYear(formDate, currentMonthDate.getFullYear())
        : formDate;
      setSelectedDateStr(landingDateStr);
      setSelectedDayActiveEventId(null);
      const dt = parseDateKey(landingDateStr);
      setCurrentMonthDate(new Date(dt.getFullYear(), dt.getMonth(), 1));
      setEventModalOpen(false);
      showToast(
        eventsToSave.length > 1
          ? `Added ${eventsToSave.length} weekly episodes (${eventsToSave[0].date} to ${eventsToSave[eventsToSave.length - 1].date}) to Cloud Firestore!`
          : editingEvent
            ? 'Event updated and synced to Cloud Firestore across all devices!'
            : 'Event added to Cloud Firestore and synced across all devices!'
      );
    } catch (err: any) {
      console.error('Could not save event to Firestore:', err);
      showToast(`Could not save event: ${err?.message || 'Please check your connection and try again.'}`);
    } finally {
      setIsSavingEvent(false);
    }
  };

  // Delete Event (Owner Only)
  const handleDeleteEvent = async (eventId: string) => {
    if (!isOwner) {
      if (isAdmin) {
        showToast('Admins can only add and edit events. Only the Owner can delete events.');
      } else {
        openLoginModal('owner');
      }
      return;
    }
    const targetEv =
      events.find((ev) => ev.id === eventId) ||
      allCalendarEvents.find((ev) => ev.id === eventId);
    const updated = events.filter((ev) => ev.id !== eventId);
    setEvents(updated);

    // If Owner deletes an auto-scheduled series episode, persist its ID in settings so it stays removed
    if (eventId.startsWith(IWASY_AUTO_ID_PREFIX)) {
      const currentDismissed = settings.dismissedAutoEventIds || [];
      if (!currentDismissed.includes(eventId)) {
        const nextSettings: AppSettings = {
          ...settings,
          dismissedAutoEventIds: [...currentDismissed, eventId]
        };
        setSettings(nextSettings);
        saveSettingsToFirestore(nextSettings).catch((err) => {
          console.warn('Could not save dismissed auto-event ID to Firestore:', err);
        });
      }
    }

    // Record Audit Log
    recordAuditLog({
      userEmail: currentUserEmail,
      role: 'owner',
      actionType: 'delete_event',
      details: `Deleted event "${targetEv ? targetEv.title : eventId}" (${targetEv ? targetEv.date : ''})`
    }).catch(() => {});

    // Purge translation cache for deleted event
    setTranslationsCache((prev) => {
      if (!prev[eventId]) return prev;
      const next = { ...prev };
      delete next[eventId];
      try {
        localStorage.setItem('avocean_translations_cache_v3', JSON.stringify(next));
      } catch {}
      return next;
    });
    setActiveTranslationViews((prev) => {
      const next = { ...prev };
      delete next[eventId];
      return next;
    });

    // Sync deletion to Firestore Cloud Database
    try {
      await deleteEventFromFirestore(eventId);
    } catch (err) {
      console.warn('Could not delete event from Firestore:', err);
    }

    if (detailEvent && detailEvent.id === eventId) {
      setDetailEvent(updated.length > 0 ? updated[0] : null);
    }
    showToast('Event removed from schedule');
  };

  // Quick Auto-generate Google Maps Search Link
  const handleAutoGenerateMapsLink = () => {
    if (!formLocation.trim()) return;
    const query = encodeURIComponent(formLocation.trim());
    const generatedUrl = `https://www.google.com/maps/search/?api=1&query=${query}`;
    setFormLocationUrl(generatedUrl);
    showToast('Google Maps search link generated!');
  };

  // Handle Poster Photo(s) Upload with automatic compression for fast cloud sync
  const handlePosterFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsCompressingPoster(true);
    showToast(`Optimizing ${files.length} photo${files.length > 1 ? 's' : ''} for cloud sync...`);

    try {
      const newCompressedUrls: string[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (file.size > 15 * 1024 * 1024) {
          showToast(`"${file.name}" is larger than 15MB. Skipped.`);
          continue;
        }
        try {
          const compressedUrl = await compressImageFile(file, 1100, 0.78);
          newCompressedUrls.push(compressedUrl);
        } catch (err) {
          console.warn('Poster compression error for', file.name, err);
        }
      }

      if (newCompressedUrls.length > 0) {
        setFormPosterUrls((prev) => {
          const updated = [...prev, ...newCompressedUrls];
          setFormPosterUrl(updated[0] || '');
          return updated;
        });
        showToast(`Added ${newCompressedUrls.length} photo${newCompressedUrls.length > 1 ? 's' : ''}!`);
      }
    } finally {
      setIsCompressingPoster(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleAddPosterUrl = () => {
    const trimmed = formNewPosterUrlInput.trim();
    if (!trimmed) return;
    setFormPosterUrls((prev) => {
      const updated = [...prev, trimmed];
      setFormPosterUrl(updated[0] || '');
      return updated;
    });
    setFormNewPosterUrlInput('');
    showToast('Photo added!');
  };

  const handleApplyBatchPosterUrls = () => {
    if (!draftBatchPosterUrls.trim()) return;
    const lines = draftBatchPosterUrls
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.startsWith('http://') || l.startsWith('https://') || l.startsWith('data:image/'));

    if (lines.length === 0) {
      showToast('No valid photo URLs found.');
      return;
    }

    setFormPosterUrls((prev) => {
      const updated = [...prev, ...lines];
      setFormPosterUrl(updated[0] || '');
      return updated;
    });
    setDraftBatchPosterUrls('');
    setShowBatchPosterUrlInput(false);
    showToast(`Added ${lines.length} photos!`);
  };

  const handleRemovePoster = (indexToRemove: number) => {
    setFormPosterUrls((prev) => {
      const updated = prev.filter((_, idx) => idx !== indexToRemove);
      setFormPosterUrl(updated[0] || '');
      return updated;
    });
    showToast('Photo removed.');
  };

  const handleSetCoverPoster = (indexToCover: number) => {
    if (indexToCover === 0) return;
    setFormPosterUrls((prev) => {
      const item = prev[indexToCover];
      const rest = prev.filter((_, idx) => idx !== indexToCover);
      const updated = [item, ...rest];
      setFormPosterUrl(updated[0] || '');
      return updated;
    });
    showToast('Cover poster set!');
  };

  const handleMovePoster = (fromIdx: number, toIdx: number) => {
    setFormPosterUrls((prev) => {
      if (toIdx < 0 || toIdx >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, moved);
      setFormPosterUrl(copy[0] || '');
      return copy;
    });
  };

  // Registration Media Helpers
  const handleAddRegMediaUrl = () => {
    const trimmed = formNewRegMediaInput.trim();
    if (!trimmed) return;
    setFormRegMedias((prev) => (prev.includes(trimmed) ? prev : [...prev, trimmed]));
    setFormNewRegMediaInput('');
    showToast('Registration media photo added!');
  };

  const handleRegMediaFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setIsCompressingRegMedia(true);
    showToast(`Optimizing ${files.length} registration photo${files.length > 1 ? 's' : ''}...`);
    try {
      const newUrls: string[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (file.size > 15 * 1024 * 1024) continue;
        try {
          const comp = await compressImageFile(file, 1100, 0.78);
          newUrls.push(comp);
        } catch (err) {
          console.warn('Compression error:', err);
        }
      }
      if (newUrls.length > 0) {
        setFormRegMedias((prev) => [...prev, ...newUrls]);
        showToast(`Added ${newUrls.length} registration photo${newUrls.length > 1 ? 's' : ''}!`);
      }
    } finally {
      setIsCompressingRegMedia(false);
      if (regFileInputRef.current) regFileInputRef.current.value = '';
    }
  };

  const handleRemoveRegMedia = (idxToRemove: number) => {
    setFormRegMedias((prev) => prev.filter((_, idx) => idx !== idxToRemove));
    showToast('Registration photo removed.');
  };

  // Purchasing / Online Store & In-Store Counter Links Helpers
  const addPurchasingItemsDeduped = (items: PurchasingLinkItem[], toastMessage?: string) => {
    if (items.length === 0) return;
    let addedCount = 0;
    setFormPurchasingLinks((prev) => {
      const seen = new Set(
        prev.map((item) =>
          item.url.trim()
            ? `url:${item.url.trim().toLowerCase()}`
            : `store:${item.label.trim().toLowerCase()}`
        )
      );
      const next = [...prev];
      for (const item of items) {
        const key = item.url.trim()
          ? `url:${item.url.trim().toLowerCase()}`
          : `store:${item.label.trim().toLowerCase()}`;
        if (!seen.has(key)) {
          seen.add(key);
          next.push(item);
          addedCount++;
        }
      }
      return next;
    });
    if (toastMessage) {
      showToast(toastMessage);
    } else if (addedCount > 0) {
      showToast(addedCount > 1 ? `Added ${addedCount} purchasing channels!` : 'Purchasing store added!');
    }
  };

  const handleAddPurchasingLinks = () => {
    const raw = formNewPurchasingLinkInput.trim();
    const rawLabel = formNewPurchasingLinkLabel.trim();
    if (!raw && !rawLabel) return;
    const extracted = raw ? extractPurchasingLinksFromInput(raw, rawLabel) : [];
    if (extracted.length > 0) {
      addPurchasingItemsDeduped(
        extracted,
        extracted.length > 1 ? `Added ${extracted.length} purchasing links!` : 'Online store link added!'
      );
      setFormNewPurchasingLinkLabel('');
      setFormNewPurchasingLinkInput('');
      return;
    }
    // Physical / in-store channel without a URL (e.g. 7-Eleven Counter Service Thailand)
    const fallbackLabel = rawLabel || raw;
    const fallbackNote = rawLabel && raw ? raw : undefined;
    addPurchasingItemsDeduped(
      [{ label: fallbackLabel, url: '', ...(fallbackNote ? { note: fallbackNote } : {}) }],
      `Added in-store option: ${fallbackLabel}`
    );
    setFormNewPurchasingLinkLabel('');
    setFormNewPurchasingLinkInput('');
  };

  const handleUpdatePurchasingLink = (
    idxToUpdate: number,
    patch: Partial<PurchasingLinkItem>
  ) => {
    setFormPurchasingLinks((prev) =>
      prev.map((item, idx) => (idx === idxToUpdate ? { ...item, ...patch } : item))
    );
  };

  const handleRemovePurchasingLink = (idxToRemove: number) => {
    setFormPurchasingLinks((prev) => prev.filter((_, idx) => idx !== idxToRemove));
  };

  // Purchasing & Top Spender Media Helpers
  const handleAddPurchasingMediaUrl = () => {
    const trimmed = formNewPurchasingMediaInput.trim();
    if (!trimmed) return;
    setFormPurchasingMedias((prev) => (prev.includes(trimmed) ? prev : [...prev, trimmed]));
    setFormNewPurchasingMediaInput('');
    showToast('Purchasing promo photo added!');
  };

  const handlePurchasingMediaFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setIsCompressingPurchasingMedia(true);
    showToast(`Optimizing ${files.length} purchasing promo photo${files.length > 1 ? 's' : ''}...`);
    try {
      const newUrls: string[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (file.size > 15 * 1024 * 1024) continue;
        try {
          const comp = await compressImageFile(file, 1100, 0.78);
          newUrls.push(comp);
        } catch (err) {
          console.warn('Compression error:', err);
        }
      }
      if (newUrls.length > 0) {
        setFormPurchasingMedias((prev) => [...prev, ...newUrls]);
        showToast(`Added ${newUrls.length} purchasing promo photo${newUrls.length > 1 ? 's' : ''}!`);
      }
    } finally {
      setIsCompressingPurchasingMedia(false);
      if (purchasingFileInputRef.current) purchasingFileInputRef.current.value = '';
    }
  };

  const handleRemovePurchasingMedia = (idxToRemove: number) => {
    setFormPurchasingMedias((prev) => prev.filter((_, idx) => idx !== idxToRemove));
    showToast('Purchasing photo removed.');
  };

  // Winner Announcement Media Helpers (automatically synced to Event Posters & Photo Media)
  const syncWinnerPhotosToEventPosters = (urlsToAdd: string[]) => {
    const cleaned = urlsToAdd.map((u) => u.trim()).filter(Boolean);
    if (cleaned.length === 0) return;
    setFormPosterUrls((prev) => {
      const next = [...prev];
      cleaned.forEach((url) => {
        if (!next.includes(url)) next.push(url);
      });
      return next;
    });
    setFormPosterUrl((prev) => (prev.trim() ? prev : cleaned[0]));
  };

  const handleAddWinnerMediaUrl = () => {
    const trimmed = formNewWinnerMediaInput.trim();
    if (!trimmed) return;
    setFormWinnerAnnouncementMedias((prev) => (prev.includes(trimmed) ? prev : [...prev, trimmed]));
    syncWinnerPhotosToEventPosters([trimmed]);
    setFormNewWinnerMediaInput('');
    showToast('Winner photo added & synced to Event Posters & Photo Media!');
  };

  const handleWinnerMediaFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setIsCompressingWinnerMedia(true);
    showToast(`Optimizing ${files.length} winner photo${files.length > 1 ? 's' : ''}...`);
    try {
      const newUrls: string[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (file.size > 15 * 1024 * 1024) continue;
        try {
          const comp = await compressImageFile(file, 1000, 0.76);
          newUrls.push(comp);
        } catch (err) {
          console.warn('Compression error:', err);
        }
      }
      if (newUrls.length > 0) {
        setFormWinnerAnnouncementMedias((prev) => {
          const next = [...prev];
          newUrls.forEach((u) => {
            if (!next.includes(u)) next.push(u);
          });
          return next;
        });
        syncWinnerPhotosToEventPosters(newUrls);
        showToast(
          `Added ${newUrls.length} winner photo${newUrls.length > 1 ? 's' : ''} & synced to Event Posters!`
        );
      }
    } finally {
      setIsCompressingWinnerMedia(false);
      if (winnerFileInputRef.current) winnerFileInputRef.current.value = '';
    }
  };

  const handleRemoveWinnerMedia = (idxToRemove: number) => {
    setFormWinnerAnnouncementMedias((prev) => prev.filter((_, idx) => idx !== idxToRemove));
    showToast('Winner announcement photo removed.');
  };

  // Handle Banner Photo Upload from device with compression and Firestore real-time sync
  const handleBannerFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    showToast(fileList.length === 1 ? 'Optimizing & uploading banner photo...' : `Optimizing & uploading ${fileList.length} banner photos...`);

    try {
      const compressedUrls: string[] = [];
      for (let i = 0; i < fileList.length; i++) {
        const file = fileList[i];
        if (file.size > 20 * 1024 * 1024) {
          showToast(`File ${file.name} is too large (>20MB). Skipping.`);
          continue;
        }
        try {
          // Compress with 1280 max dimension and 0.78 quality to keep Firestore document compact & fast
          const compressed = await compressImageFile(file, 1280, 0.78);
          compressedUrls.push(compressed);
        } catch (err) {
          console.warn('Banner compression error:', err);
          const rawUrl = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = (ev) => resolve((ev.target?.result as string) || '');
            reader.readAsDataURL(file);
          });
          if (rawUrl) compressedUrls.push(rawUrl);
        }
      }

      if (compressedUrls.length === 0) return;

      const currentList = settings.bannerPhotos && settings.bannerPhotos.length > 0
        ? [...settings.bannerPhotos]
        : (settings.bannerImageUrl ? [settings.bannerImageUrl] : []);

      const updatedList = [...currentList, ...compressedUrls];

      // Update local state and drafts
      setDraftBannerImageUrl(compressedUrls[0]);
      setDraftBannerPhotos((prev) => [...prev, ...compressedUrls]);
      const updatedSettings: AppSettings = {
        ...settings,
        bannerPhotos: updatedList,
        bannerImageUrl: updatedList[0] || ''
      };
      setSettings(updatedSettings);

      // Persist to Firestore so everyone (admins, fans, visitors worldwide) sees it in real time
      await saveSettingsToFirestore(updatedSettings);
      showToast(
        compressedUrls.length === 1
          ? 'Banner photo uploaded & synced live to Firestore! Everyone can now see it.'
          : `${compressedUrls.length} banner photos uploaded & synced live to Firestore! Everyone can now see them.`
      );
    } catch (err) {
      console.error('Failed to upload/sync banner photo:', err);
      showToast('Could not save banner photo to Firestore. Please try again.');
    } finally {
      if (bannerFileInputRef.current) {
        bannerFileInputRef.current.value = '';
      }
    }
  };

  // Helper for checking if hashtag is currently present
  const hasHashtag = (currentText: string, tag: string): boolean => {
    if (!currentText || !tag) return false;
    const cleanTag = tag.trim().toLowerCase();
    const words = currentText.split(/\s+/).map((w) => w.toLowerCase());
    return words.includes(cleanTag);
  };

  // Helper for toggling a hashtag in the input
  const handleToggleHashtag = (tag: string) => {
    setFormHashtags((prev) => {
      const cleanTag = tag.trim();
      const words = (prev || '').trim().split(/\s+/).filter(Boolean);
      if (words.some((w) => w.toLowerCase() === cleanTag.toLowerCase())) {
        return words.filter((w) => w.toLowerCase() !== cleanTag.toLowerCase()).join(' ');
      } else {
        return [...words, cleanTag].join(' ');
      }
    });
  };

  const handleAddAllRequestedTags = () => {
    const requested = ['#jimmyyjp', '#Tiny', '#Sea_tawinan', '#ChaoTalay', '#ชาวทะเล', '#AVOCEAN'];
    setFormHashtags((prev) => {
      const words = (prev || '').trim().split(/\s+/).filter(Boolean);
      requested.forEach((tag) => {
        if (!words.some((w) => w.toLowerCase() === tag.toLowerCase())) {
          words.push(tag);
        }
      });
      return words.join(' ');
    });
    showToast('Added popular JimmySea hashtags!');
  };

  // Auto-detect streaming website and channel when user pastes or types a link
  const handleWatchUrlChange = (url: string) => {
    setNewPlatformUrl(url);
    if (url.trim()) {
      const detected = detectPlatformFromUrl(url);
      setNewPlatformName(detected.name);
      setNewPlatformType(detected.platform);
    }
  };

  const handleAddWatchPlatform = (overrideUrl?: string, overrideName?: string, overrideType?: string) => {
    const rawUrl = (overrideUrl || newPlatformUrl).trim();
    if (!rawUrl) {
      showToast('Please enter or paste a streaming URL');
      return;
    }
    const detected = detectPlatformFromUrl(rawUrl);
    const resolvedName = (overrideName || newPlatformName).trim() || detected.name || 'GMMTV';
    const resolvedType = (overrideType || newPlatformType).trim() || detected.platform || 'YouTube';
    const resolvedUrl = rawUrl.startsWith('http://') || rawUrl.startsWith('https://') ? rawUrl : `https://${rawUrl}`;

    const item: WatchPlatform = {
      id: `wp-${Date.now()}`,
      name: resolvedName,
      platform: resolvedType,
      url: resolvedUrl
    };
    setFormWatchPlatforms((prev) => [...prev, item]);
    setNewPlatformUrl('');
    setNewPlatformName('');
    setNewPlatformType('');
    showToast(`Added ${resolvedName} (${resolvedType})!`);
  };

  const handleRemoveWatchPlatform = (id: string) => {
    setFormWatchPlatforms((prev) => prev.filter((p) => p.id !== id));
  };

  // Share Event Link / Summary
  const handleShareEvent = async (ev: ScheduleEvent) => {
    const shareText = `${ev.title}\n📅 ${formatDetailFullDate(ev.date)}\n⏰ Starts ${formatEventTime(ev, is12Hour) || 'TBA'}${ev.location ? `\n📍 ${ev.location}` : ''}${ev.hashtags ? `\n${ev.hashtags}` : ''}`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: ev.title,
          text: shareText,
          url: window.location.href
        });
        return;
      } catch {
        // Fallback to clipboard
      }
    }

    navigator.clipboard.writeText(shareText);
    showToast('Event summary & link copied to clipboard! Ready to share!');
  };

  const handleCopyHashtags = (hashtags: string) => {
    if (!hashtags) return;
    navigator.clipboard.writeText(hashtags);
    setCopiedHashtags(true);
    showToast('Hashtags copied! Ready to paste into your post!');
    setTimeout(() => setCopiedHashtags(false), 2500);
  };

  // --- Translation Handlers for Event Descriptions ---
  const handleSelectTranslationLang = (langCode: string) => {
    setPreferredTranslationLang(langCode);
    try {
      localStorage.setItem('avocean_preferred_trans_lang', langCode);
    } catch {}
    const langObj = TRANSLATION_LANGUAGES.find((l) => l.code === langCode);
    showToast(`Translation language: ${langObj?.flag || ''} ${langObj?.name || langCode}`);
  };

  const computeEventTranslationChecksum = (ev: {
    description?: string;
    registrationNotes?: string;
    purchasingNotes?: string;
    winnerAnnouncementNotes?: string;
  }) => {
    const combined = [
      (ev.description || '').trim(),
      (ev.registrationNotes || '').trim(),
      (ev.purchasingNotes || '').trim(),
      (ev.winnerAnnouncementNotes || '').trim()
    ].join('\n===AVOCEAN_FIELD_SEP===\n');
    return computeTextChecksum(combined);
  };

  const isValidCachedTranslationText = (val?: string) =>
    Boolean(
      val &&
      !val.includes('QUERY LENGTH LIMIT') &&
      !val.startsWith('MYMEMORY WARNING')
    );

  const handleTranslateEventDescription = async (
    eventId: string,
    text: string,
    targetLangCode?: string,
    forceRefresh: boolean = false,
    eventOverride?: ScheduleEvent
  ) => {
    const lang = targetLangCode || preferredTranslationLang;
    const targetEv =
      eventOverride ||
      events.find((e) => e.id === eventId) ||
      (descriptionModalEvent?.id === eventId ? descriptionModalEvent : undefined);

    const descText = (text || targetEv?.description || '').trim();
    const regNotesText = (targetEv?.registrationNotes || '').trim();
    const purchasingNotesText = (targetEv?.purchasingNotes || '').trim();
    const winnerNotesText = (targetEv?.winnerAnnouncementNotes || '').trim();

    if (!descText && !regNotesText && !purchasingNotesText && !winnerNotesText) return;

    const currentChecksum = computeEventTranslationChecksum({
      description: descText,
      registrationNotes: regNotesText,
      purchasingNotes: purchasingNotesText,
      winnerAnnouncementNotes: winnerNotesText
    });
    const eventCache = translationsCache[eventId];
    const isChecksumValid = eventCache && eventCache._sourceChecksum === currentChecksum;

    // If already in cache for every present field in this target language and checksum matches:
    if (!forceRefresh && isChecksumValid) {
      const hasDesc = !descText || isValidCachedTranslationText(eventCache[lang]);
      const hasReg = !regNotesText || isValidCachedTranslationText(eventCache[`${lang}__registration`]);
      const hasPurchasing = !purchasingNotesText || isValidCachedTranslationText(eventCache[`${lang}__purchasing`]);
      const hasWinner = !winnerNotesText || isValidCachedTranslationText(eventCache[`${lang}__winner`]);
      if (hasDesc && hasReg && hasPurchasing && hasWinner) {
        setActiveTranslationViews((prev) => ({ ...prev, [eventId]: true }));
        return;
      }
    }

    setTranslatingEventId(eventId);
    try {
      const [
        translatedDesc,
        translatedReg,
        translatedPurchasing,
        translatedWinner
      ] = await Promise.all([
        descText ? translateText(descText, lang) : Promise.resolve(''),
        regNotesText ? translateText(regNotesText, lang) : Promise.resolve(''),
        purchasingNotesText ? translateText(purchasingNotesText, lang) : Promise.resolve(''),
        winnerNotesText ? translateText(winnerNotesText, lang) : Promise.resolve('')
      ]);

      setTranslationsCache((prev) => {
        const prevEvent = prev[eventId];
        // If checksum changed, clear previous stale language versions so we don't mix old & new translations
        const base = prevEvent?._sourceChecksum === currentChecksum ? prevEvent : {};
        const updatedFields: Record<string, string> = {
          ...base,
          _sourceChecksum: currentChecksum
        };
        if (translatedDesc) updatedFields[lang] = translatedDesc;
        if (translatedReg) updatedFields[`${lang}__registration`] = translatedReg;
        if (translatedPurchasing) updatedFields[`${lang}__purchasing`] = translatedPurchasing;
        if (translatedWinner) updatedFields[`${lang}__winner`] = translatedWinner;

        const next = {
          ...prev,
          [eventId]: updatedFields
        };
        try {
          localStorage.setItem('avocean_translations_cache_v3', JSON.stringify(next));
        } catch {}
        return next;
      });
      setActiveTranslationViews((prev) => ({ ...prev, [eventId]: true }));
      const langObj = TRANSLATION_LANGUAGES.find((l) => l.code === lang);
      showToast(forceRefresh ? `Refreshed ${langObj?.name || lang} translation!` : `Translated to ${langObj?.flag || ''} ${langObj?.name || lang}!`);
    } catch (err: any) {
      console.error('Translation error:', err);
      showToast('Could not complete translation. Please try again.');
    } finally {
      setTranslatingEventId(null);
    }
  };

  const handleToggleTranslationView = (eventId: string) => {
    setActiveTranslationViews((prev) => ({
      ...prev,
      [eventId]: !prev[eventId]
    }));
  };

  const handleCopyTranslatedDescription = (eventId: string, text: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedTranslationId(eventId);
    showToast('Description copied to clipboard!');
    setTimeout(() => {
      setCopiedTranslationId((prev) => (prev === eventId ? null : prev));
    }, 2500);
  };

  // --- Open Reminder Modal ---
  const openReminderModal = (ev: ScheduleEvent, milestone: ReminderMilestone = 'main') => {
    setReminderEvent(ev);
    setReminderMilestone(milestone);
    setReminderSuccess(false);

    const userOffsetHours = -new Date().getTimezoneOffset() / 60;
    const matched = ALL_TIMEZONES.find((t) => t.numericOffset === userOffsetHours);
    if (matched) {
      setReminderUserTz(matched.code);
    } else {
      setReminderUserTz('PHT');
    }

    setReminderTiming(15);
    setReminderModalOpen(true);
  };

  // Save Reminder to list
  const handleSaveReminder = (type: 'calendar' | 'email' | 'sms' | 'whatsapp' | 'browser', target?: string) => {
    if (!reminderEvent) return;

    const timingOption = REMINDER_TIMING_OPTIONS.find((t) => t.minutes === reminderTiming) || REMINDER_TIMING_OPTIONS[0];
    const milestoneData = getEventMilestone(reminderEvent, reminderMilestone);
    const converted = convertEventTimeAndDate(
      milestoneData.time || '18:00',
      milestoneData.timezone || 'BKK',
      reminderUserTz,
      milestoneData.date,
      is12Hour
    );

    const newReminder: UserReminder = {
      id: `rem-${Date.now()}`,
      eventId: reminderEvent.id,
      eventTitle: reminderEvent.title,
      eventDate: milestoneData.date,
      milestoneType: reminderMilestone,
      milestoneLabel: milestoneData.label,
      userTimezone: reminderUserTz,
      convertedTimeStr: `${converted.time} ${reminderUserTz}`,
      timingMinutes: reminderTiming,
      timingLabel: timingOption.label,
      type,
      targetContact: target || '',
      createdAt: new Date().toISOString()
    };

    setUserReminders((prev) => [
      newReminder,
      ...prev.filter((r) => !(r.eventId === reminderEvent.id && (r.milestoneType || 'main') === reminderMilestone))
    ]);
    setReminderSuccess(true);
    showToast(`Reminder set for ${milestoneData.label}! Converted to ${converted.time} ${reminderUserTz}`);
  };

  const handleDeleteReminder = (id: string) => {
    setUserReminders((prev) => prev.filter((r) => r.id !== id));
    showToast('Reminder removed');
  };

  const isReminderSetForEvent = (eventId: string, milestone?: ReminderMilestone) => {
    if (!milestone) {
      return userReminders.some((r) => r.eventId === eventId);
    }
    return userReminders.some((r) => r.eventId === eventId && (r.milestoneType || 'main') === milestone);
  };

  const handleEnableBrowserNotification = async () => {
    if (!('Notification' in window)) {
      showToast('Browser notifications are not supported in this browser.');
      return;
    }

    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      const milestoneData = reminderEvent ? getEventMilestone(reminderEvent, reminderMilestone) : null;
      handleSaveReminder('browser', 'Web Browser Notification');
      new Notification('JIMMY SEA AVOCEAN HUB', {
        body: `You will be alerted when "${reminderEvent?.title}" (${milestoneData?.label || 'Event'}) is starting!`,
        icon: '/favicon.ico'
      });
      showToast('Browser notifications enabled!');
    } else {
      showToast('Permission not granted for browser notifications.');
    }
  };

  const getWhatsAppReminderUrl = () => {
    if (!reminderEvent) return '';
    const milestoneData = getEventMilestone(reminderEvent, reminderMilestone);
    const converted = convertEventTimeAndDate(
      milestoneData.time || '18:00',
      milestoneData.timezone || 'BKK',
      reminderUserTz,
      milestoneData.date,
      is12Hour
    );
    const prefix = reminderMilestone === 'main' ? '' : `[${milestoneData.badgeLabel}] `;
    const text = encodeURIComponent(
      `🥑🌊 *Event Reminder: ${prefix}${reminderEvent.title}*\n\n📌 Milestone: ${milestoneData.label}\n📅 Date: ${converted.fullDateLabel}\n⏰ Your Time: ${converted.time} ${reminderUserTz} ${converted.dayShift}\n📍 Location: ${reminderEvent.location || 'Online'}\n${milestoneData.url ? `🔗 Link: ${milestoneData.url}\n` : ''}${reminderEvent.hashtags || ''}\n\nDon't miss it!`
    );
    return `https://api.whatsapp.com/send?text=${text}`;
  };

  // Settings Modal Handlers (Owner Only)
  const openSettingsModal = () => {
    if (!isOwner) {
      if (isAdmin) {
        showToast('Admins can only add and edit calendar events. Banner and site settings are Owner-only.');
      } else {
        openLoginModal('owner');
      }
      return;
    }
    const initialPhotos = settings.bannerPhotos && settings.bannerPhotos.length > 0
      ? [...settings.bannerPhotos]
      : (settings.bannerImageUrl ? [settings.bannerImageUrl] : []);
    setDraftBannerPhotos(initialPhotos);
    setDraftBannerImageUrl(initialPhotos[0] || settings.bannerImageUrl || '');
    setDraftNewBannerUrl('');
    setDraftBatchBannerUrls('');
    setShowBatchUrlInput(false);
    setCopiedBannerUrlIdx(null);
    setDraftGreeting(settings.greeting || DEFAULT_SETTINGS.greeting);
    setDraftGreetingSize(settings.greetingSize || 'small');
    setDraftBannerTitle(settings.bannerTitle || 'JIMMY SEA AVOCEAN HUB');
    setDraftBannerTitleSize(settings.bannerTitleSize || 'medium');
    setDraftBannerSubtitle(settings.bannerSubtitle ?? DEFAULT_SETTINGS.bannerSubtitle);
    setDraftBannerSubtitleSize(settings.bannerSubtitleSize || 'medium');
    setDraftHeaderAlignment(settings.headerAlignment || 'left');
    setDraftContainerWidth(settings.containerWidth || 'auto');
    setDraftBannerTag(settings.bannerTag ?? '');
    setDraftBannerPreset(settings.bannerPreset || 'avocean-dream');
    setDraftOwnerPin(settings.ownerPin || 'ErnestTheStan05!');
    setDraftAdminPin(settings.adminPin || 'Avocean2026!');
    setDraftTimeFormat(settings.timeFormat || '12h');
    setDraftWebsiteIcon(settings.websiteIcon || 'trio');
    setDraftMembers(settings.members.map((m) => ({ ...m })));
    setSettingsModalOpen(true);
  };

  const handleDraftAddPhoto = (urlInput: string) => {
    if (!urlInput.trim()) return;
    const tokens = urlInput
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    const newAdditions: string[] = [];
    tokens.forEach((url) => {
      if (!draftBannerPhotos.includes(url) && !newAdditions.includes(url)) {
        newAdditions.push(url);
      }
    });

    if (newAdditions.length === 0) {
      showToast('Photo URL is already in your banner list');
      return;
    }

    setDraftBannerPhotos((prev) => [...prev, ...newAdditions]);
    setDraftNewBannerUrl('');
    setDraftBatchBannerUrls('');
    setShowBatchUrlInput(false);
    showToast(newAdditions.length === 1 ? 'Banner photo added!' : `${newAdditions.length} banner photos added!`);
  };

  const handleDraftRemovePhoto = (idxToRemove: number) => {
    setDraftBannerPhotos((prev) => prev.filter((_, idx) => idx !== idxToRemove));
    showToast('Photo removed from list');
  };

  const handleDraftMovePhoto = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= draftBannerPhotos.length) return;
    setDraftBannerPhotos((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, item);
      return copy;
    });
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanBannerPhotos = draftBannerPhotos
      .map((p) => p.trim())
      .filter((p) => p.length > 0);
    const primaryBannerImage = cleanBannerPhotos[0] || '';

    const updatedSettings: AppSettings = {
      ...settings,
      greeting: draftGreeting.trim() || 'Hey ErnestTheStan!',
      greetingSize: draftGreetingSize,
      bannerTitle: draftBannerTitle.trim() || 'JIMMY SEA AVOCEAN HUB',
      bannerTitleSize: draftBannerTitleSize,
      bannerSubtitle:
        draftBannerSubtitle.trim() ||
        'Official Fan Schedule, Appearances & Trending Projects 🥑🌊💚',
      bannerSubtitleSize: draftBannerSubtitleSize,
      headerAlignment: draftHeaderAlignment,
      containerWidth: draftContainerWidth,
      bannerTag: draftBannerTag.trim() || '',
      bannerImageUrl: primaryBannerImage,
      bannerPhotos: cleanBannerPhotos,
      bannerPreset: draftBannerPreset || 'avocean-dream',
      ownerPin: draftOwnerPin.trim() || settings.ownerPin || 'ErnestTheStan05!',
      adminPin: draftAdminPin.trim() || settings.adminPin || 'Avocean2026!',
      timeFormat: draftTimeFormat,
      websiteIcon: draftWebsiteIcon || 'trio',
      members: draftMembers.map((m) => ({
        ...m,
        name: m.name.trim() || 'Member',
        emoji: m.emoji.trim() || '⭐'
      }))
    };
    setSettings(updatedSettings);
    saveSettingsToFirestore(updatedSettings).catch((err) => console.warn('Could not sync settings to Firestore:', err));
    recordAuditLog({
      userEmail: currentUserEmail,
      role: 'owner',
      actionType: 'update_settings',
      details: `Updated hub settings: title="${updatedSettings.bannerTitle}", subtitle="${updatedSettings.bannerSubtitle}", icon="${updatedSettings.websiteIcon}"`
    }).catch(() => {});
    setSettingsModalOpen(false);
    showToast('Banner, Website Icon & Settings updated in cloud!');
  };

  const handleResetToDefaults = () => {
    if (window.confirm('Reset all schedule events and settings back to original sample data?')) {
      setSettings(DEFAULT_SETTINGS);
      setEvents(SAMPLE_EVENTS);
      setActiveMemberIds(['jimmy', 'sea', 'avocean']);
      saveSettingsToFirestore(DEFAULT_SETTINGS).catch(() => {});
      SAMPLE_EVENTS.forEach((ev) => {
        saveEventToFirestore(ev).catch(() => {});
      });
      setBackupModalOpen(false);
      showToast('Reset to default schedule!');
    }
  };

  const handleDownloadBackup = () => {
    const payload = JSON.stringify({ settings, events, userReminders }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jimmy-sea-avocean-schedule-${selectedDateStr}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Schedule exported as JSON!');
  };

  const handleImportBackup = () => {
    try {
      const parsed = JSON.parse(importJsonText);
      if (parsed.settings) {
        const updated = { ...DEFAULT_SETTINGS, ...parsed.settings, bannerTitle: 'JIMMY SEA AVOCEAN HUB' };
        setSettings(updated);
        saveSettingsToFirestore(updated).catch(() => {});
      }
      if (Array.isArray(parsed.events)) {
        setEvents(parsed.events);
        parsed.events.forEach((ev: ScheduleEvent) => {
          saveEventToFirestore(ev).catch(() => {});
        });
      }
      if (Array.isArray(parsed.userReminders)) {
        setUserReminders(parsed.userReminders);
      }
      setImportJsonText('');
      setBackupModalOpen(false);
      showToast('Schedule restored from JSON!');
    } catch {
      showToast('Invalid JSON format. Please verify your backup data.');
    }
  };

  const getMemberById = (id: string): Member =>
    settings.members.find((m) => m.id === id) || settings.members[0];

  // Counts for List View Filters (Upcoming vs Past Concluded)
  const { upcomingCount, pastCount, allCount } = useMemo(() => {
    let upcoming = 0;
    let past = 0;
    filteredEvents.forEach((ev) => {
      const isPast = !isEffectiveRecurringYearly(ev) && (ev.endDate || ev.date) < todayDateStr;
      if (isPast) past++;
      else upcoming++;
    });
    return {
      upcomingCount: upcoming,
      pastCount: past,
      allCount: filteredEvents.length
    };
  }, [filteredEvents, todayDateStr]);

  const listViewEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const getSortDate = (ev: ScheduleEvent) =>
      isEffectiveRecurringYearly(ev) ? getNextRecurringDateKey(ev.date, todayDateStr) : ev.date;

    return [...filteredEvents]
      .filter((ev) => {
        const recurring = isEffectiveRecurringYearly(ev);
        const recType = getEffectiveRecurrenceType(ev);
        const isPast = !recurring && (ev.endDate || ev.date) < todayDateStr;
        if (listViewFilter === 'upcoming' && isPast) return false;
        if (listViewFilter === 'past' && !isPast) return false;

        if (!q) return true;
        return (
          ev.title.toLowerCase().includes(q) ||
          (ev.location && ev.location.toLowerCase().includes(q)) ||
          (ev.timezone && ev.timezone.toLowerCase().includes(q)) ||
          (ev.description && ev.description.toLowerCase().includes(q)) ||
          (ev.hashtags && ev.hashtags.toLowerCase().includes(q)) ||
          (ev.category && ev.category.toLowerCase().includes(q)) ||
          (recurring &&
            ('recurring yearly annual'.includes(q) ||
              recType.toLowerCase().includes(q))) ||
          ev.date.includes(q)
        );
      })
      .sort((a, b) => {
        const aDate = getSortDate(a);
        const bDate = getSortDate(b);
        if (listViewFilter === 'past') {
          // Show most recently concluded events first
          if (aDate !== bDate) return bDate.localeCompare(aDate);
          if (a.isAllDay && !b.isAllDay) return -1;
          if (!a.isAllDay && b.isAllDay) return 1;
          return (b.time || '').localeCompare(a.time || '');
        }
        if (aDate !== bDate) return aDate.localeCompare(bDate);
        if (a.isAllDay && !b.isAllDay) return -1;
        if (!a.isAllDay && b.isAllDay) return 1;
        return (a.time || '').localeCompare(b.time || '');
      });
  }, [filteredEvents, searchQuery, listViewFilter, todayDateStr]);

  const selectedTzObj = ALL_TIMEZONES.find((t) => t.code === formTimezone);

  const reminderConversion = useMemo(() => {
    if (!reminderEvent) return null;
    const milestoneData = getEventMilestone(reminderEvent, reminderMilestone);
    const startConv = convertEventTimeAndDate(
      milestoneData.time || '18:00',
      milestoneData.timezone || 'BKK',
      reminderUserTz,
      milestoneData.date,
      is12Hour
    );
    const endConv =
      reminderMilestone === 'main' && reminderEvent.endTime
        ? convertEventTimeAndDate(
            reminderEvent.endTime,
            reminderEvent.timezone || 'BKK',
            reminderUserTz,
            reminderEvent.endDate || reminderEvent.date,
            is12Hour
          )
        : null;
    return {
      start: startConv,
      end: endConv,
      milestone: milestoneData
    };
  }, [reminderEvent, reminderMilestone, reminderUserTz, is12Hour]);

  // Render Full Event View (Matching Screenshot 2 - shows all details immediately!)
  const renderFullEventCard = (ev: ScheduleEvent, contextYear?: number) => {
    const hasReminder = isReminderSetForEvent(ev.id);
    const regInfo = getRegistrationStatusInfo(ev, todayDateStr, nowMs);
    const purchasingInfo = getPurchasingStatusInfo(ev, todayDateStr, nowMs);
    const winnerInfo = getWinnerAnnouncementStatusInfo(ev, todayDateStr, nowMs);
    const allPosters = getEventPosters(ev);
    const effectiveRange = getEffectiveEventDateRange(ev, todayDateStr, contextYear);
    const effectiveYear = parseDateKey(effectiveRange.date).getFullYear();
    const dynamicRec = resolveDynamicRecurringDisplay(ev, effectiveYear);
    const isBirthdayCard = Boolean(dynamicRec.isRecurring && dynamicRec.recurrenceType === 'birthday');
    const isAnniversaryCard = Boolean(dynamicRec.isRecurring && dynamicRec.recurrenceType === 'anniversary');

    return (
      <div
        key={ev.id}
        className={`bg-white/95 dark:bg-slate-900/95 rounded-[24px] sm:rounded-[32px] p-3.5 sm:p-7 shadow-xs flex flex-col justify-between gap-4 sm:gap-5 flex-1 h-full min-h-full animate-in fade-in duration-200 ${
          isBirthdayCard
            ? 'border-2 border-amber-400/95 dark:border-amber-500/80 ring-1 ring-amber-300/30'
            : isAnniversaryCard
              ? 'border-2 border-red-400/95 dark:border-rose-500/80 ring-1 ring-red-300/30'
              : 'border border-slate-200/80 dark:border-slate-800'
        }`}
      >
        {/* Top Action Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 sm:pb-4 border-b border-slate-200/80 dark:border-slate-800">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`text-xs font-bold px-3 py-1 rounded-full border ${
              isBirthdayCard
                ? 'text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/70 border-amber-300 dark:border-amber-700'
                : isAnniversaryCard
                  ? 'text-red-800 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/70 border-red-300 dark:border-rose-700'
                  : 'text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/70 border-purple-200 dark:border-purple-800'
            }`}>
              {formatEventFullDateRange(effectiveRange.date, effectiveRange.endDate)}
            </span>
            {dynamicRec.isRecurring && (
              <span
                className={`text-xs font-extrabold inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border shadow-2xs ${
                  isBirthdayCard
                    ? 'bg-gradient-to-r from-amber-50 to-yellow-50 dark:from-amber-950/80 dark:to-yellow-950/70 text-amber-900 dark:text-amber-200 border-amber-400/90 dark:border-amber-600'
                    : isAnniversaryCard
                      ? 'bg-gradient-to-r from-rose-50 to-red-50 dark:from-rose-950/80 dark:to-red-950/70 text-red-800 dark:text-rose-200 border-red-400/90 dark:border-rose-600'
                      : 'bg-indigo-50 dark:bg-indigo-950/70 text-indigo-800 dark:text-indigo-200 border-indigo-200 dark:border-indigo-700'
                }`}
              >
                {isBirthdayCard ? (
                  <>
                    <span className="leading-none">🎂</span>
                    <span>
                      {dynamicRec.milestoneBadge
                        ? `Birthday · ${dynamicRec.milestoneBadge}`
                        : 'Birthday · Yearly'}
                    </span>
                  </>
                ) : isAnniversaryCard ? (
                  <>
                    <Heart className="w-3.5 h-3.5 text-red-500 fill-red-500 dark:text-rose-400 dark:fill-rose-400 shrink-0" />
                    <span>
                      {dynamicRec.milestoneBadge
                        ? `${dynamicRec.milestoneBadge} · Yearly`
                        : 'Anniversary · Yearly'}
                    </span>
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-3 h-3 text-indigo-600 dark:text-indigo-400 shrink-0" />
                    <span>
                      {dynamicRec.milestoneBadge
                        ? `${dynamicRec.milestoneBadge} · Repeats Yearly`
                        : 'Repeats Yearly'}
                    </span>
                  </>
                )}
              </span>
            )}
            {getEventDaysCount(ev.date, ev.endDate) > 1 && (
              <span className="text-xs font-extrabold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/70 px-2.5 py-1 rounded-full border border-amber-200 dark:border-amber-800">
                🗓️ {getEventDaysCount(ev.date, ev.endDate)}-Day Event
              </span>
            )}
            {regInfo.hasReg && (
              <span className={`text-xs font-extrabold flex items-center gap-1.5 px-3 py-1 rounded-full border shadow-2xs ${regInfo.badgeBg} ${regInfo.badgeText} ${regInfo.badgeBorder}`}>
                <span className={`w-2 h-2 rounded-full ${
                  regInfo.status === 'open'
                    ? 'bg-emerald-500 animate-pulse'
                    : regInfo.status === 'upcoming'
                    ? 'bg-amber-500'
                    : 'bg-slate-400'
                }`} />
                <span>{regInfo.statusLabel}</span>
              </span>
            )}
            {purchasingInfo.hasPurchasing && (
              <span className={`text-xs font-extrabold flex items-center gap-1.5 px-3 py-1 rounded-full border shadow-2xs ${purchasingInfo.badgeBg} ${purchasingInfo.badgeText} ${purchasingInfo.badgeBorder}`}>
                <span className={`w-2 h-2 rounded-full ${
                  purchasingInfo.status === 'open'
                    ? 'bg-emerald-500 animate-pulse'
                    : purchasingInfo.status === 'sold_out'
                    ? 'bg-red-500'
                    : purchasingInfo.status === 'upcoming'
                    ? 'bg-sky-500'
                    : 'bg-slate-400'
                }`} />
                <span>{purchasingInfo.statusLabel}</span>
              </span>
            )}
            {winnerInfo.hasWinner && (
              <span className={`text-xs font-extrabold flex items-center gap-1.5 px-3 py-1 rounded-full border shadow-2xs ${winnerInfo.badgeBg} ${winnerInfo.badgeText} ${winnerInfo.badgeBorder}`}>
                <span className={`w-2 h-2 rounded-full ${
                  winnerInfo.status === 'today'
                    ? 'bg-yellow-500 animate-pulse'
                    : winnerInfo.status === 'upcoming'
                    ? 'bg-amber-400'
                    : 'bg-slate-400'
                }`} />
                <span>{winnerInfo.statusLabel}</span>
              </span>
            )}
            {ev.updatedAt && (
              <span
                className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-200/80 dark:border-emerald-800 inline-flex items-center gap-1 shadow-2xs"
                title={`Live from Cloud Firestore: ${ev.updatedAt}`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span>Cloud Synced</span>
              </span>
            )}
            {(ev.isAllDay || ev.time || ev.endTime) && (
              <span className={`text-xs font-bold flex items-center gap-1.5 flex-wrap ${
                ev.isAllDay ? 'text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/70 px-2.5 py-1 rounded-full border border-amber-200 dark:border-amber-800' : 'text-[#334155] dark:text-slate-300'
              }`}>
                {ev.isAllDay ? (
                  <span>☀️ All Day</span>
                ) : (
                  <>
                    <Clock className="w-3.5 h-3.5 text-purple-500" />
                    <span>{formatEventTime(ev, is12Hour)}</span>
                    {getEventTimeDurationLabel(ev.time, ev.endTime) && (
                      <span className="text-[10px] font-bold text-purple-600 dark:text-purple-300 bg-purple-100/70 dark:bg-purple-950/70 px-2 py-0.5 rounded-full">
                        {getEventTimeDurationLabel(ev.time, ev.endTime)}
                      </span>
                    )}
                    {/* Visitor Local Time Conversion (Calculated automatically for the person visiting) */}
                    {getVisitorLocalTimeLabel(ev, is12Hour) && (
                      <span
                        className="text-[10.5px] font-bold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/70 px-2 py-0.5 rounded-full border border-sky-200/80 dark:border-sky-800"
                        title={`Converted to your device local time (${userLocalTimezone})`}
                      >
                        🕒 {getVisitorLocalTimeLabel(ev, is12Hour)} (Your Time)
                      </span>
                    )}
                  </>
                )}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap self-end sm:self-auto">
            {/* Set Reminder Button */}
            <button
              onClick={() => openReminderModal(ev)}
              className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-full text-xs font-bold shadow-xs transition-all cursor-pointer bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-[#1A3668] dark:text-white border border-slate-200/80 dark:border-slate-700"
            >
              <Bell className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
              <span>{hasReminder ? 'Reminder Active' : 'Set Reminder'}</span>
            </button>

            {/* Share Button */}
            <button
              onClick={() => handleShareEvent(ev)}
              className="p-2.5 rounded-full bg-white dark:bg-slate-800 text-[#1A3668] dark:text-white hover:bg-slate-100 dark:hover:bg-slate-700 shadow-xs border border-slate-200/80 dark:border-slate-700 transition-all cursor-pointer"
              title="Share Event"
            >
              <Share2 className="w-4 h-4" />
            </button>

            {/* Quick Actions for Event Editors & Owner */}
            {canEditEvents && (
              <>
                <button
                  onClick={() => openEditEventModal(ev)}
                  className="p-2.5 rounded-full bg-white dark:bg-slate-800 text-slate-400 hover:text-purple-600 shadow-xs border border-slate-200/80 dark:border-slate-700 transition-all cursor-pointer"
                  title="Edit Event"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                {isOwner && (
                  <button
                    onClick={() => {
                      if (window.confirm(`Delete "${ev.title}"?`)) {
                        handleDeleteEvent(ev.id);
                      }
                    }}
                    className="p-2.5 rounded-full bg-white dark:bg-slate-800 text-slate-400 hover:text-rose-600 shadow-xs border border-slate-200/80 dark:border-slate-700 transition-all cursor-pointer"
                    title="Delete Event (Owner Only)"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Main 2-Column Content Grid */}
        <div className="grid grid-cols-1 md:grid-cols-12 landscape:grid-cols-12 xl:grid-cols-12 gap-4 sm:gap-5 flex-1 items-stretch">
          {/* Left Sub-Column: Media Poster, Venue & Google Maps, Streaming */}
          <div className="md:col-span-5 landscape:col-span-5 xl:col-span-4 2xl:col-span-5 flex flex-col justify-between gap-4 h-full">
            <div className="flex flex-col gap-4">
              {/* Poster Media (Single or Multiple Photos with gallery carousel and thumbnail strip) */}
              {allPosters.length > 0 && (() => {
                const currentIdx = (activePhotoIndexByEvent[ev.id] ?? 0) % allPosters.length;
                const activePhotoUrl = allPosters[currentIdx] || allPosters[0];
                const isFit = (eventPhotoFitOverrides[ev.id] ?? ev.posterFit ?? settings.calendarMediaFit ?? eventMediaFitPreference) === 'contain';

                return (
                  <div className="flex flex-col gap-2.5">
                    <div
                      onClick={() => setEnlargedPhoto({
                        url: activePhotoUrl,
                        title: `${ev.title}${allPosters.length > 1 ? ` (${currentIdx + 1}/${allPosters.length})` : ''}`,
                        photos: allPosters,
                        currentIndex: currentIdx
                      })}
                      className={`w-full rounded-2xl overflow-hidden shadow-xs border border-slate-200/80 dark:border-slate-800 cursor-pointer group relative transition-all hover:shadow-md select-none bg-slate-950 flex items-center justify-center ${
                        isFit
                          ? 'min-h-[260px] sm:min-h-[340px] md:min-h-[380px] max-h-[520px] sm:max-h-[600px] md:max-h-[660px]'
                          : 'h-[280px] sm:h-[380px] md:h-[430px]'
                      }`}
                      title="Click to view full photo"
                    >
                      {/* Ambient Blur Backdrop: Generates a soft matching colorful aura behind the poster so letterboxing looks intentional and beautiful */}
                      <div
                        className="absolute inset-0 bg-cover bg-center filter blur-2xl opacity-45 scale-125 saturate-150 pointer-events-none"
                        style={{ backgroundImage: `url(${activePhotoUrl})` }}
                      />

                      <img
                        src={activePhotoUrl}
                        alt={`${ev.title} - Photo ${currentIdx + 1}`}
                        className={`transition-transform duration-300 ${
                          isFit
                            ? 'w-auto max-w-full h-auto max-h-[500px] sm:max-h-[580px] md:max-h-[640px] object-contain relative z-10 mx-auto group-hover:scale-[1.01]'
                            : 'w-full h-full object-cover group-hover:scale-[1.02]'
                        }`}
                      />

                      {/* Multi-photo badge & counter at top-left */}
                      {allPosters.length > 1 && (
                        <div className="absolute top-2.5 left-2.5 z-20 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/70 hover:bg-black/85 text-white text-xs font-bold shadow-sm">
                          <ImageIcon className="w-3.5 h-3.5 text-purple-300" />
                          <span>{currentIdx + 1} / {allPosters.length}</span>
                        </div>
                      )}

                      {/* Previous / Next Arrows on Hover / Mobile */}
                      {allPosters.length > 1 && (
                        <>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActivePhotoIndexByEvent((prev) => ({
                                ...prev,
                                [ev.id]: (currentIdx - 1 + allPosters.length) % allPosters.length
                              }));
                            }}
                            className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/60 hover:bg-black/90 text-white flex items-center justify-center transition-all opacity-85 group-hover:opacity-100 shadow-md z-20 cursor-pointer active:scale-95"
                            title="Previous photo"
                          >
                            <ChevronLeft className="w-4 h-4 stroke-[2.5]" />
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActivePhotoIndexByEvent((prev) => ({
                                ...prev,
                                [ev.id]: (currentIdx + 1) % allPosters.length
                              }));
                            }}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/60 hover:bg-black/90 text-white flex items-center justify-center transition-all opacity-85 group-hover:opacity-100 shadow-md z-20 cursor-pointer active:scale-95"
                            title="Next photo"
                          >
                            <ChevronRight className="w-4 h-4 stroke-[2.5]" />
                          </button>
                        </>
                      )}

                      {/* Hover Overlay with Enlarge Badge */}
                      <div className="absolute inset-0 bg-black/35 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none z-10">
                        <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-black/80 text-white text-xs font-bold shadow-lg transform translate-y-1 group-hover:translate-y-0 transition-transform">
                          <Maximize2 className="w-3.5 h-3.5" />
                          <span>Click to view full photo</span>
                        </span>
                      </div>

                      {/* Top-Right Control Group: Quick Fit / Fill Toggle + Expand Badge */}
                      <div className="absolute top-2.5 right-2.5 z-20 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={async (e) => {
                            e.stopPropagation();
                            const nextFit: 'contain' | 'cover' = isFit ? 'cover' : 'contain';
                            setEventPhotoFitOverrides((prev) => ({ ...prev, [ev.id]: nextFit }));

                            // Persist to Cloud Firestore for Admins and Owner so all devices see the change
                            if (canEditEvents) {
                              try {
                                await updateEventPosterFitInFirestore(ev.id, nextFit);
                                setEvents((prev) =>
                                  prev.map((item) => (item.id === ev.id ? { ...item, posterFit: nextFit } : item))
                                );
                                showToast(
                                  nextFit === 'contain'
                                    ? 'Poster set to Auto Fit (saved to Cloud for all devices)'
                                    : 'Poster set to Fill Card (saved to Cloud for all devices)'
                                );
                              } catch (saveErr) {
                                console.warn('Could not persist fit to cloud:', saveErr);
                                showToast(nextFit === 'contain' ? 'Poster set to Auto Fit' : 'Poster set to Fill Card');
                              }
                            } else {
                              showToast(nextFit === 'contain' ? 'Viewing in Auto Fit mode' : 'Viewing in Fill Card mode');
                            }
                          }}
                          className="px-2.5 py-1 rounded-full bg-black/70 hover:bg-black/90 text-white flex items-center gap-1 text-[11px] font-bold shadow-md transition-all hover:scale-105 active:scale-95 cursor-pointer"
                          title={isFit ? 'Switch to Fill Card' : 'Switch to Auto Fit (full uncropped poster)'}
                        >
                          {isFit ? (
                            <>
                              <Minimize2 className="w-3 h-3 text-cyan-300" />
                              <span>Auto Fit</span>
                            </>
                          ) : (
                            <>
                              <Maximize2 className="w-3 h-3 text-purple-300" />
                              <span>Fill Card</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEnlargedPhoto({
                              url: activePhotoUrl,
                              title: `${ev.title}${allPosters.length > 1 ? ` (${currentIdx + 1}/${allPosters.length})` : ''}`,
                              photos: allPosters,
                              currentIndex: currentIdx
                            });
                          }}
                          className="p-1.5 rounded-full bg-black/60 hover:bg-black/85 text-white shadow-md transition-all hover:scale-105 active:scale-95 cursor-pointer"
                          title="Click to view full photo"
                        >
                          <Maximize2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Interactive Thumbnail Strip for Multi-Photo Events */}
                    {allPosters.length > 1 && (
                      <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-0.5 px-0.5">
                        {allPosters.map((pUrl, pIdx) => (
                          <button
                            key={pIdx}
                            type="button"
                            onClick={() => setActivePhotoIndexByEvent((prev) => ({ ...prev, [ev.id]: pIdx }))}
                            className={`relative w-14 h-14 rounded-xl overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                              pIdx === currentIdx
                                ? 'border-purple-600 ring-2 ring-purple-300 dark:ring-purple-900 scale-105 shadow-sm'
                                : 'border-slate-200 dark:border-slate-700 opacity-60 hover:opacity-100'
                            }`}
                            title={`View Photo #${pIdx + 1}`}
                          >
                            <img src={pUrl} alt={`Thumbnail ${pIdx + 1}`} className="w-full h-full object-cover" />
                            {pIdx === 0 && (
                              <span className="absolute bottom-0 inset-x-0 bg-purple-700/85 text-[8px] text-white font-bold text-center leading-tight py-0.5">
                                Cover
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>

            <div className="flex flex-col gap-4 mt-auto">
              {/* Venue Section with Google Maps Button */}
              {ev.location && (
                <div className="flex flex-col gap-2">
                  <span className="block text-xs font-bold text-[#475569] dark:text-slate-400 px-1">
                    Venue
                  </span>
                  <div className="bg-slate-50/90 dark:bg-slate-800/90 rounded-[22px] p-4 shadow-2xs border border-slate-200/80 dark:border-slate-700/80 flex items-center gap-3">
                    <MapPin className="w-4 h-4 text-[#1A3668] dark:text-purple-400 shrink-0" />
                    <span className="text-sm font-bold text-[#1A3668] dark:text-white tracking-tight">
                      {ev.location}
                    </span>
                  </div>

                  <a
                    href={ev.locationUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ev.location)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ backgroundColor: currentAccent.colorHex }}
                    className="w-full py-3.5 px-4 rounded-[20px] text-white font-bold text-sm shadow-md flex items-center justify-center gap-2 transition-all cursor-pointer hover:opacity-90"
                  >
                    <SocialPlatformIcon platform="google_maps" className="w-4 h-4 shrink-0 rounded-[4px] shadow-2xs" />
                    <span>Directions in Google Maps</span>
                  </a>
                </div>
              )}

              {/* Where to Watch */}
              {ev.watchPlatforms && ev.watchPlatforms.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <span className="block text-xs font-bold text-[#475569] dark:text-slate-400 px-1">
                    Where to watch
                  </span>
                  <div className="bg-slate-50/90 dark:bg-slate-800/90 rounded-[24px] shadow-2xs border border-slate-200/80 dark:border-slate-700/80 divide-y divide-slate-200/80 dark:divide-slate-700/80 overflow-hidden">
                    {ev.watchPlatforms.map((wp) => {
                      const isTrailer = (wp.platform || '').toLowerCase().includes('trailer') ||
                        (wp.name || '').toLowerCase().includes('trailer') ||
                        (wp.platform || '').toLowerCase().includes('teaser') ||
                        (wp.name || '').toLowerCase().includes('teaser');
                      return (
                        <a
                          key={wp.id}
                          href={wp.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-3.5 flex items-center justify-between hover:bg-slate-100/80 dark:hover:bg-slate-700/50 transition-colors cursor-pointer group"
                        >
                          <div className="flex items-center gap-3">
                            <SocialPlatformIcon
                              platform={wp.platform || wp.name}
                              url={wp.url}
                              className="w-8 h-8 shrink-0 rounded-xl shadow-2xs"
                            />
                            <div className="flex flex-col">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-sm font-bold text-[#1A3668] dark:text-white leading-tight">
                                  {wp.name}
                                </span>
                                {isTrailer && (
                                  <span className="text-[10px] font-black px-1.5 py-0.2 rounded-md bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 uppercase tracking-wider">
                                    Trailer
                                  </span>
                                )}
                              </div>
                              <span className="text-xs font-medium text-[#475569] dark:text-slate-400">
                                {wp.platform}
                              </span>
                            </div>
                          </div>
                          <ExternalLink className="w-4 h-4 text-slate-400 group-hover:text-purple-600 transition-colors" />
                        </a>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Sub-Column: Header Info, Timing, Description, Hashtags */}
          <div className="md:col-span-7 landscape:col-span-7 xl:col-span-8 2xl:col-span-7 flex flex-col justify-between gap-4 h-full">
            <div className="flex flex-col gap-4">
              {/* Title & Members Card */}
              <div className="bg-slate-50/90 dark:bg-slate-800/90 rounded-[26px] p-5 shadow-2xs border border-slate-200/80 dark:border-slate-700/80">
                {ev.category && (
                  <div className="mb-2.5">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-[#475569] dark:text-slate-300 uppercase tracking-wider bg-white dark:bg-slate-800/80">
                      <MapPin className="w-3 h-3 text-purple-600 dark:text-purple-400" />
                      <span>{ev.category}</span>
                    </span>
                  </div>
                )}

                <h1 className="text-xl sm:text-2xl font-extrabold text-[#1A3668] dark:text-white leading-snug tracking-tight mb-3">
                  {dynamicRec.displayTitle}
                </h1>

                <div className="flex flex-wrap items-center gap-2">
                  {(ev.members || []).map((mId) => {
                    const m = getMemberById(mId);
                    return (
                      <span
                        key={mId}
                        style={{
                          backgroundColor: isDarkMode ? '#1E293B' : m.pillBg,
                          borderColor: m.pillBorder
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-bold text-[#1A3668] dark:text-white"
                      >
                        <span className="text-sm">{m.emoji}</span>
                        <span>{m.name}</span>
                      </span>
                    );
                  })}
                </div>
              </div>

              {/* Date & Time Card - Fully visible without truncation on desktop and laptops */}
              <div className="bg-slate-50/90 dark:bg-slate-800/90 rounded-[24px] p-3.5 sm:p-4 shadow-2xs border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 sm:gap-3.5 min-w-0 flex-1">
                  <div className="w-10 h-10 rounded-2xl bg-purple-100 dark:bg-purple-950/70 text-purple-700 dark:text-purple-400 flex items-center justify-center shrink-0">
                    <CalendarIcon className="w-5 h-5 stroke-[2.2]" />
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="text-sm sm:text-base font-bold text-[#1A3668] dark:text-white leading-snug whitespace-normal">
                      {formatEventFullDateRange(effectiveRange.date, effectiveRange.endDate)}
                    </span>
                    <div className="text-xs font-semibold text-[#475569] dark:text-slate-400 mt-0.5 flex items-center gap-1.5 flex-wrap">
                      {getEventDaysCount(ev.date, ev.endDate) > 1 && (
                        <span className="text-amber-700 dark:text-amber-300 font-bold bg-amber-100 dark:bg-amber-950/80 px-2 py-0.5 rounded-md text-[11px] shrink-0">
                          {getEventDaysCount(ev.date, ev.endDate)}-Day Event
                        </span>
                      )}
                      {ev.isAllDay ? (
                        <span className="text-amber-800 dark:text-amber-300 font-bold bg-amber-50 dark:bg-amber-950/70 px-2 py-0.5 rounded-md text-[11px] shrink-0">
                          ☀️ All-Day Event Schedule
                        </span>
                      ) : (
                        <span className="whitespace-nowrap shrink-0">{ev.endTime ? 'Time: ' : 'Starts '}{formatEventTime(ev, is12Hour) || 'TBA'}</span>
                      )}
                      {!ev.isAllDay && getEventTimeDurationLabel(ev.time, ev.endTime) && (
                        <span className="text-[11px] font-bold text-purple-600 dark:text-purple-300 whitespace-nowrap shrink-0">
                          ({getEventTimeDurationLabel(ev.time, ev.endTime)})
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => openReminderModal(ev)}
                  className={`inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-full text-xs font-bold shadow-xs transition-all cursor-pointer shrink-0 ${
                    hasReminder
                      ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/40'
                      : 'bg-[#7C3AED] hover:bg-[#6D28D9] text-white border border-purple-500/30'
                  }`}
                >
                  <Bell className="w-3.5 h-3.5 text-white" />
                  <span>{hasReminder ? 'Reminder Active' : 'Remind Me'}</span>
                </button>
              </div>

              {/* About Event Description FIRST, followed by Registration, Purchasing / Top Spender & Winner Cards (all sharing translation state) */}
              {(() => {
                const isTranslating = translatingEventId === ev.id;
                const currentChecksum = computeEventTranslationChecksum(ev);
                const eventCache = translationsCache[ev.id];
                const isCacheValid = Boolean(eventCache && eventCache._sourceChecksum === currentChecksum);

                const rawCachedDesc = isCacheValid ? eventCache?.[preferredTranslationLang] : undefined;
                const cachedDescription = isValidCachedTranslationText(rawCachedDesc) ? rawCachedDesc : undefined;

                const rawCachedReg = isCacheValid ? eventCache?.[`${preferredTranslationLang}__registration`] : undefined;
                const cachedRegNotes = isValidCachedTranslationText(rawCachedReg) ? rawCachedReg : undefined;

                const rawCachedPurchasing = isCacheValid ? eventCache?.[`${preferredTranslationLang}__purchasing`] : undefined;
                const cachedPurchasingNotes = isValidCachedTranslationText(rawCachedPurchasing) ? rawCachedPurchasing : undefined;

                const rawCachedWinner = isCacheValid ? eventCache?.[`${preferredTranslationLang}__winner`] : undefined;
                const cachedWinnerNotes = isValidCachedTranslationText(rawCachedWinner) ? rawCachedWinner : undefined;

                const hasAllRequiredTranslations = Boolean(
                  isCacheValid &&
                  (!(ev.description || '').trim() || cachedDescription) &&
                  (!(ev.registrationNotes || '').trim() || cachedRegNotes) &&
                  (!(ev.purchasingNotes || '').trim() || cachedPurchasingNotes) &&
                  (!(ev.winnerAnnouncementNotes || '').trim() || cachedWinnerNotes)
                );
                const hasAnyCachedTranslation = Boolean(cachedDescription || cachedRegNotes || cachedPurchasingNotes || cachedWinnerNotes);
                const hasAnyTranslatableText = Boolean(
                  (ev.description || '').trim() ||
                  (ev.registrationNotes || '').trim() ||
                  (ev.purchasingNotes || '').trim() ||
                  (ev.winnerAnnouncementNotes || '').trim()
                );

                const isShowingTranslated = Boolean(activeTranslationViews[ev.id] && hasAnyCachedTranslation);
                const currentDisplayDescription = isShowingTranslated && cachedDescription ? cachedDescription : ev.description;
                const currentDisplayRegNotes = isShowingTranslated && cachedRegNotes ? cachedRegNotes : ev.registrationNotes;
                const currentDisplayPurchasingNotes = isShowingTranslated && cachedPurchasingNotes ? cachedPurchasingNotes : ev.purchasingNotes;
                const currentDisplayWinnerNotes = isShowingTranslated && cachedWinnerNotes ? cachedWinnerNotes : ev.winnerAnnouncementNotes;
                const currentLangObj = TRANSLATION_LANGUAGES.find((l) => l.code === preferredTranslationLang);

                const isLongDescription = (currentDisplayDescription || '').length > 280 || (currentDisplayDescription || '').split('\n').length > 5;
                const isExpanded = Boolean(expandedDescriptions[ev.id]);

                const regNoteKey = `${ev.id}__reg`;
                const isLongRegNotes = (currentDisplayRegNotes || '').length > 220 || (currentDisplayRegNotes || '').split('\n').length > 4;
                const isRegNotesExpanded = Boolean(expandedPeriodNotes[regNoteKey]);

                const purchasingNoteKey = `${ev.id}__purchasing`;
                const isLongPurchasingNotes = (currentDisplayPurchasingNotes || '').length > 220 || (currentDisplayPurchasingNotes || '').split('\n').length > 4;
                const isPurchasingNotesExpanded = Boolean(expandedPeriodNotes[purchasingNoteKey]);

                const winnerNoteKey = `${ev.id}__winner`;
                const isLongWinnerNotes = (currentDisplayWinnerNotes || '').length > 220 || (currentDisplayWinnerNotes || '').split('\n').length > 4;
                const isWinnerNotesExpanded = Boolean(expandedPeriodNotes[winnerNoteKey]);

                const openExtendedReader = (section: 'description' | 'registration' | 'purchasing' | 'winner' = 'description') => {
                  setDescriptionModalSection(section);
                  setDescriptionModalEvent(ev);
                };

                const translationToolbar = (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {/* Copy Description Button */}
                    {ev.description && (
                      <button
                        onClick={() => handleCopyTranslatedDescription(ev.id, ev.description || '')}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-white/95 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                        title="Copy text"
                      >
                        {copiedTranslationId === ev.id ? (
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    )}

                    {/* Extended View Button */}
                    <button
                      type="button"
                      onClick={() => openExtendedReader('description')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white/95 dark:bg-slate-800 hover:bg-purple-50 dark:hover:bg-slate-700 text-purple-700 dark:text-purple-300 border border-purple-200/80 dark:border-slate-700 shadow-2xs transition-colors cursor-pointer"
                      title="Open full extended reader view"
                    >
                      <Maximize2 className="w-3 h-3 text-purple-600 dark:text-purple-400" />
                      <span>Extended View</span>
                    </button>
                  </div>
                );

                return (
                  <>
                    {/* 1. About Event (Description) */}
                    {ev.description ? (
                      <div className="flex flex-col gap-1.5 flex-1">
                        <div className="flex items-center justify-between gap-2 px-1 flex-wrap">
                          <div className="flex items-center gap-1.5">
                            <span className="block text-xs font-bold text-[#475569] dark:text-slate-400">
                              About Event
                            </span>
                            {isShowingTranslated && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 dark:bg-purple-950/70 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                                <span>{currentLangObj?.flag}</span>
                                <span>{currentLangObj?.name}</span>
                              </span>
                            )}
                          </div>
                          {translationToolbar}
                        </div>

                        <div className="bg-slate-50/90 dark:bg-slate-800/90 rounded-[24px] p-5 shadow-2xs border border-slate-200/80 dark:border-slate-700/80 text-xs sm:text-[13.5px] font-medium text-[#334155] dark:text-slate-200 leading-relaxed whitespace-pre-wrap flex-1 flex flex-col justify-between">
                          {isLongDescription && !isExpanded ? (
                            <div className="relative">
                              <div className="max-h-48 overflow-hidden">
                                {renderDescriptionTextWithLinks(currentDisplayDescription)}
                              </div>
                              <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-slate-50 via-slate-50/90 to-transparent dark:from-slate-800 dark:via-slate-800/90 flex items-end justify-between pt-6 px-1">
                                <button
                                  type="button"
                                  onClick={() => setExpandedDescriptions((prev) => ({ ...prev, [ev.id]: true }))}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold text-purple-700 dark:text-purple-300 bg-white dark:bg-slate-700 border border-purple-200 dark:border-purple-800 shadow-xs hover:bg-purple-50 dark:hover:bg-purple-950/60 cursor-pointer transition-all"
                                >
                                  <ChevronDown className="w-3.5 h-3.5" />
                                  <span>Show Full Description</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openExtendedReader('description')}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 shadow-xs cursor-pointer transition-all"
                                  title="Open full distraction-free announcement reader"
                                >
                                  <Maximize2 className="w-3.5 h-3.5" />
                                  <span>Extended View</span>
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div>
                              <div>{renderDescriptionTextWithLinks(currentDisplayDescription)}</div>
                              {isLongDescription && isExpanded && (
                                <div className="mt-4 pt-3 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between">
                                  <button
                                    type="button"
                                    onClick={() => setExpandedDescriptions((prev) => ({ ...prev, [ev.id]: false }))}
                                    className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                                  >
                                    <ChevronUp className="w-3.5 h-3.5" />
                                    <span>Show Less</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openExtendedReader('description')}
                                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/60 hover:bg-purple-100 border border-purple-200 dark:border-purple-800 cursor-pointer"
                                  >
                                    <Maximize2 className="w-3.5 h-3.5" />
                                    <span>Extended Reader</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Footer hint if translated */}
                          {isShowingTranslated && cachedDescription && (
                            <div className="mt-3 pt-2.5 border-t border-purple-100 dark:border-slate-700/60 flex items-center justify-between text-[11px] text-purple-700 dark:text-purple-300 font-semibold">
                              <span className="flex items-center gap-1">
                                <Sparkles className="w-3 h-3 text-purple-500" />
                                <span>AI Translation ({currentLangObj?.name})</span>
                              </span>
                              <button
                                onClick={() => handleToggleTranslationView(ev.id)}
                                className="underline hover:text-purple-900 dark:hover:text-purple-200 cursor-pointer"
                              >
                                View original text
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    ) : hasAnyTranslatableText ? (
                      <div className="flex items-center justify-between gap-2 px-1 flex-wrap">
                        <div className="flex items-center gap-1.5">
                          <span className="block text-xs font-bold text-[#475569] dark:text-slate-400">
                            Rules & Instructions Translation
                          </span>
                          {isShowingTranslated && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 dark:bg-purple-950/70 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                              <span>{currentLangObj?.flag}</span>
                              <span>{currentLangObj?.name}</span>
                            </span>
                          )}
                        </div>
                        {translationToolbar}
                      </div>
                    ) : null}

                    {(regInfo.hasReg || purchasingInfo.hasPurchasing || winnerInfo.hasWinner) && (
                      <div className="flex flex-col gap-4">
                    {/* 2. Registration / Ticket Period Card */}
                    {regInfo.hasReg && (
                      <div
                        className={`${
                          regInfo.status === 'closed' ? 'order-6' : 'order-2'
                        } rounded-[26px] p-4.5 sm:p-5 shadow-2xs border transition-all ${
                          regInfo.status === 'open'
                            ? 'bg-gradient-to-br from-emerald-50/90 to-teal-50/70 dark:from-emerald-950/50 dark:to-teal-950/40 border-emerald-300/80 dark:border-emerald-700'
                            : regInfo.status === 'upcoming'
                            ? 'bg-gradient-to-br from-amber-50/90 to-yellow-50/70 dark:from-amber-950/50 dark:to-yellow-950/40 border-amber-300/80 dark:border-amber-700'
                            : 'bg-slate-50/90 dark:bg-slate-800/80 border-slate-200/80 dark:border-slate-700'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider border shadow-2xs ${regInfo.badgeBg} ${regInfo.badgeText} ${regInfo.badgeBorder}`}>
                              <span className={`w-2 h-2 rounded-full ${
                                regInfo.status === 'open'
                                  ? 'bg-emerald-500 animate-pulse'
                                  : regInfo.status === 'upcoming'
                                  ? 'bg-amber-500'
                                  : 'bg-slate-400'
                              }`} />
                              <span>{regInfo.statusLabel}</span>
                            </span>

                            <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#1A3668] dark:text-white">
                              <Ticket className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                              <span>Registration / Ticket Period</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 flex-wrap">
                            {regInfo.status !== 'closed' && (
                              <button
                                type="button"
                                onClick={() => openReminderModal(ev, 'registration')}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-white dark:bg-slate-800 text-emerald-900 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700 hover:bg-emerald-50 dark:hover:bg-slate-700 shadow-2xs transition-all cursor-pointer"
                              >
                                <Bell className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                <span>Remind Me (Tickets)</span>
                              </button>
                            )}

                            {ev.registrationUrl && (
                              <a
                                href={ev.registrationUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold text-white shadow-xs transition-all cursor-pointer ${
                                  regInfo.status === 'open'
                                    ? 'bg-emerald-600 hover:bg-emerald-700 active:scale-95'
                                    : regInfo.status === 'upcoming'
                                    ? 'bg-amber-600 hover:bg-amber-700'
                                    : 'bg-slate-700 hover:bg-slate-800'
                                }`}
                              >
                                {resolveOfficialPlatformKey('', ev.registrationUrl) !== 'web' && (
                                  <SocialPlatformIcon platform="" url={ev.registrationUrl} className="w-4 h-4 shrink-0 rounded-[4px]" />
                                )}
                                <span>{regInfo.status === 'open' ? 'Register / Get Tickets Now' : 'Registration Link'}</span>
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-col gap-2.5 text-xs font-bold text-[#1A3668] dark:text-slate-200">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-1.5">
                              <Clock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                              <span>{formatRegistrationSchedule(ev, is12Hour)}</span>
                            </div>
                            {currentDisplayRegNotes && (
                              <button
                                type="button"
                                onClick={() => openExtendedReader('registration')}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white/90 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-slate-700 text-emerald-800 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-700/80 shadow-2xs transition-colors cursor-pointer"
                                title="Read registration instructions in Extended View"
                              >
                                <Maximize2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                                <span>Extended View</span>
                              </button>
                            )}
                          </div>

                          {currentDisplayRegNotes && (
                            <div className="text-xs font-medium text-[#334155] dark:text-slate-200 bg-white/85 dark:bg-slate-800/85 p-3.5 rounded-2xl border border-emerald-200/70 dark:border-emerald-700/60 leading-relaxed whitespace-pre-wrap">
                              {isLongRegNotes && !isRegNotesExpanded ? (
                                <div className="relative">
                                  <div className="max-h-40 overflow-hidden">
                                    <span>📌 </span>
                                    {renderDescriptionTextWithLinks(currentDisplayRegNotes)}
                                  </div>
                                  <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-white via-white/90 to-transparent dark:from-slate-800 dark:via-slate-800/90 flex items-end justify-between pt-4">
                                    <button
                                      type="button"
                                      onClick={() => setExpandedPeriodNotes((prev) => ({ ...prev, [regNoteKey]: true }))}
                                      className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-bold text-emerald-800 dark:text-emerald-300 bg-white dark:bg-slate-700 border border-emerald-300 dark:border-emerald-700 shadow-xs hover:bg-emerald-50 dark:hover:bg-emerald-950/60 cursor-pointer transition-all"
                                    >
                                      <ChevronDown className="w-3.5 h-3.5" />
                                      <span>Show More</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => openExtendedReader('registration')}
                                      className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-xs cursor-pointer transition-all"
                                    >
                                      <Maximize2 className="w-3 h-3" />
                                      <span>Extended View</span>
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <div>
                                  <div>
                                    <span>📌 </span>
                                    {renderDescriptionTextWithLinks(currentDisplayRegNotes)}
                                  </div>
                                  {isLongRegNotes && isRegNotesExpanded && (
                                    <div className="mt-3 pt-2.5 border-t border-emerald-100 dark:border-slate-700/60 flex items-center justify-between">
                                      <button
                                        type="button"
                                        onClick={() => setExpandedPeriodNotes((prev) => ({ ...prev, [regNoteKey]: false }))}
                                        className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                                      >
                                        <ChevronUp className="w-3.5 h-3.5" />
                                        <span>Show Less</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => openExtendedReader('registration')}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800 cursor-pointer"
                                      >
                                        <Maximize2 className="w-3 h-3" />
                                        <span>Extended Reader</span>
                                      </button>
                                    </div>
                                  )}
                                </div>
                              )}

                              {isShowingTranslated && cachedRegNotes && (
                                <div className="mt-2.5 pt-2 border-t border-purple-100 dark:border-slate-700/60 flex items-center justify-between text-[11px] text-purple-700 dark:text-purple-300 font-semibold">
                                  <span className="flex items-center gap-1">
                                    <Sparkles className="w-3 h-3 text-purple-500" />
                                    <span>AI Translation ({currentLangObj?.name})</span>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleTranslationView(ev.id)}
                                    className="underline hover:text-purple-900 dark:hover:text-purple-200 cursor-pointer"
                                  >
                                    View original text
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Registration Media Gallery (Seating charts, posters, guidelines) */}
                        {ev.registrationMedias && ev.registrationMedias.length > 0 && (
                          <div className="mt-3 pt-2.5 border-t border-emerald-200/60 dark:border-emerald-800/60 flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-2 overflow-x-auto py-1">
                              <span className="text-[11px] font-bold text-emerald-900 dark:text-emerald-200 shrink-0">
                                🎟️ Seating Plan & Registration Media:
                              </span>
                              {ev.registrationMedias.map((mUrl, mIdx) => (
                                <img
                                  key={mIdx}
                                  src={mUrl}
                                  alt={`Registration Media ${mIdx + 1}`}
                                  onClick={() => setEnlargedPhoto({ url: mUrl, title: `${ev.title} - Registration Media ${mIdx + 1}`, photos: ev.registrationMedias!, currentIndex: mIdx })}
                                  className="w-12 h-12 object-cover rounded-lg border border-emerald-300 dark:border-emerald-700 cursor-pointer shadow-2xs hover:scale-105 transition-transform"
                                />
                              ))}
                            </div>

                            <button
                              type="button"
                              onClick={() => setEnlargedPhoto({ url: ev.registrationMedias![0], title: `${ev.title} - Registration Media (1/${ev.registrationMedias!.length})`, photos: ev.registrationMedias!, currentIndex: 0 })}
                              className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 hover:underline cursor-pointer ml-auto"
                            >
                              View All {ev.registrationMedias.length} Media Photos &rarr;
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* 3. Purchasing / Top Spender Period Card */}
                    {purchasingInfo.hasPurchasing && (() => {
                      const isPurchasingInactive = purchasingInfo.status === 'closed' || purchasingInfo.status === 'sold_out';
                      return (
                      <div
                        className={`${
                          isPurchasingInactive ? 'order-7' : 'order-3'
                        } rounded-[26px] p-4.5 sm:p-5 shadow-2xs border transition-all ${
                          purchasingInfo.status === 'open'
                            ? 'bg-gradient-to-br from-amber-50/95 via-orange-50/80 to-purple-50/70 dark:from-amber-950/60 dark:via-orange-950/50 dark:to-purple-950/40 border-amber-300 dark:border-amber-700 ring-2 ring-amber-400/25'
                            : purchasingInfo.status === 'sold_out'
                            ? 'bg-red-50/70 dark:bg-red-950/25 border-red-200/90 dark:border-red-800/70'
                            : purchasingInfo.status === 'upcoming'
                            ? 'bg-gradient-to-br from-sky-50/90 to-indigo-50/70 dark:from-sky-950/50 dark:to-indigo-950/40 border-sky-300 dark:border-sky-700'
                            : 'bg-slate-50/90 dark:bg-slate-800/80 border-slate-200/80 dark:border-slate-700'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider border shadow-2xs ${purchasingInfo.badgeBg} ${purchasingInfo.badgeText} ${purchasingInfo.badgeBorder}`}>
                              <span className={`w-2 h-2 rounded-full ${
                                purchasingInfo.status === 'open'
                                  ? 'bg-emerald-500 animate-pulse'
                                  : purchasingInfo.status === 'sold_out'
                                  ? 'bg-red-500'
                                  : purchasingInfo.status === 'upcoming'
                                  ? 'bg-sky-500'
                                  : 'bg-slate-400'
                              }`} />
                              <span>{purchasingInfo.statusLabel}</span>
                            </span>

                            <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#1A3668] dark:text-white">
                              <ShoppingBag className={`w-4 h-4 ${purchasingInfo.status === 'sold_out' ? 'text-red-500 dark:text-red-400' : 'text-amber-600 dark:text-amber-400'}`} />
                              <span>Purchasing / Top Spender Period</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 flex-wrap">
                            {!isPurchasingInactive && (
                              <button
                                type="button"
                                onClick={() => openReminderModal(ev, 'purchasing')}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-white dark:bg-slate-800 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700 hover:bg-amber-50 dark:hover:bg-slate-700 shadow-2xs transition-all cursor-pointer"
                              >
                                <Bell className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                                <span>Remind Me (Purchasing Deadline)</span>
                              </button>
                            )}

                            {(() => {
                              const purchasingLinks = getEventPurchasingLinks(ev);
                              return purchasingLinks.map((storeLink, sIdx) => {
                                const hasUrl = Boolean(storeLink.url);
                                const iconKey = resolveOfficialPlatformKey(storeLink.label, storeLink.url);
                                if (!hasUrl) {
                                  return (
                                    <span
                                      key={`instore-${storeLink.label}-${sIdx}`}
                                      title={storeLink.note ? `${storeLink.label} · ${storeLink.note}` : storeLink.label}
                                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold border shadow-2xs ${
                                        isPurchasingInactive
                                          ? 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                                          : 'bg-white dark:bg-slate-800 text-[#1A3668] dark:text-amber-100 border-amber-300 dark:border-amber-700'
                                      }`}
                                    >
                                      <SocialPlatformIcon
                                        platform={iconKey !== 'web' ? storeLink.label : 'shop'}
                                        url={storeLink.url}
                                        className="w-4 h-4 shrink-0 rounded-[4px]"
                                      />
                                      <span>{storeLink.label}</span>
                                      <span className="text-[9.5px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/70 text-amber-900 dark:text-amber-200">
                                        In-Store
                                      </span>
                                    </span>
                                  );
                                }
                                return (
                                  <a
                                    key={`${storeLink.url}-${sIdx}`}
                                    href={storeLink.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title={storeLink.note ? `${storeLink.label || storeLink.url} · ${storeLink.note} (${storeLink.url})` : storeLink.url}
                                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold text-white shadow-xs transition-all cursor-pointer ${
                                      isPurchasingInactive
                                        ? 'bg-slate-700 hover:bg-slate-800'
                                        : 'bg-amber-600 hover:bg-amber-700 active:scale-95'
                                    }`}
                                  >
                                    {iconKey !== 'web' && (
                                      <SocialPlatformIcon platform={storeLink.label} url={storeLink.url} className="w-4 h-4 shrink-0 rounded-[4px]" />
                                    )}
                                    <span>{formatPurchasingLinkButtonLabel(storeLink, purchasingLinks.length, isPurchasingInactive)}</span>
                                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                                  </a>
                                );
                              });
                            })()}
                          </div>
                        </div>

                        <div className="flex flex-col gap-2.5 text-xs font-bold text-[#1A3668] dark:text-slate-200">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-1.5">
                              <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                              <span>{formatPurchasingSchedule(ev, is12Hour)}</span>
                            </div>
                            {currentDisplayPurchasingNotes && (
                              <button
                                type="button"
                                onClick={() => openExtendedReader('purchasing')}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white/90 dark:bg-slate-800 hover:bg-amber-50 dark:hover:bg-slate-700 text-amber-900 dark:text-amber-300 border border-amber-200/80 dark:border-amber-700/80 shadow-2xs transition-colors cursor-pointer"
                                title="Read purchasing rules & instructions in Extended View"
                              >
                                <Maximize2 className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                                <span>Extended View</span>
                              </button>
                            )}
                          </div>

                          {(() => {
                            const linksWithNotes = getEventPurchasingLinks(ev).filter((item) => Boolean(item.note));
                            if (linksWithNotes.length === 0) return null;
                            return (
                              <div className="flex flex-col gap-1 bg-white/75 dark:bg-slate-800/75 px-3 py-2 rounded-xl border border-amber-200/70 dark:border-amber-700/60 text-[11px] font-semibold text-amber-950 dark:text-amber-100">
                                {linksWithNotes.map((item, idx) => (
                                  <div key={`${item.url}-note-${idx}`} className="flex items-center gap-1.5 flex-wrap">
                                    <span className="font-extrabold text-amber-800 dark:text-amber-300">
                                      • {item.label || item.url}:
                                    </span>
                                    <span>{item.note}</span>
                                  </div>
                                ))}
                              </div>
                            );
                          })()}

                          {currentDisplayPurchasingNotes && (
                            <div className="text-xs font-medium text-amber-950 dark:text-amber-100 bg-white/85 dark:bg-slate-800/85 p-3.5 rounded-2xl border border-amber-200/70 dark:border-amber-700/60 leading-relaxed whitespace-pre-wrap">
                              {isLongPurchasingNotes && !isPurchasingNotesExpanded ? (
                                <div className="relative">
                                  <div className="max-h-40 overflow-hidden">
                                    <span>🛍️ </span>
                                    {renderDescriptionTextWithLinks(currentDisplayPurchasingNotes)}
                                  </div>
                                  <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-white via-white/90 to-transparent dark:from-slate-800 dark:via-slate-800/90 flex items-end justify-between pt-4">
                                    <button
                                      type="button"
                                      onClick={() => setExpandedPeriodNotes((prev) => ({ ...prev, [purchasingNoteKey]: true }))}
                                      className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-bold text-amber-900 dark:text-amber-200 bg-white dark:bg-slate-700 border border-amber-300 dark:border-amber-700 shadow-xs hover:bg-amber-50 dark:hover:bg-amber-950/60 cursor-pointer transition-all"
                                    >
                                      <ChevronDown className="w-3.5 h-3.5" />
                                      <span>Show More</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => openExtendedReader('purchasing')}
                                      className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-bold text-white bg-amber-600 hover:bg-amber-700 shadow-xs cursor-pointer transition-all"
                                    >
                                      <Maximize2 className="w-3 h-3" />
                                      <span>Extended View</span>
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <div>
                                  <div>
                                    <span>🛍️ </span>
                                    {renderDescriptionTextWithLinks(currentDisplayPurchasingNotes)}
                                  </div>
                                  {isLongPurchasingNotes && isPurchasingNotesExpanded && (
                                    <div className="mt-3 pt-2.5 border-t border-amber-100 dark:border-slate-700/60 flex items-center justify-between">
                                      <button
                                        type="button"
                                        onClick={() => setExpandedPeriodNotes((prev) => ({ ...prev, [purchasingNoteKey]: false }))}
                                        className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                                      >
                                        <ChevronUp className="w-3.5 h-3.5" />
                                        <span>Show Less</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => openExtendedReader('purchasing')}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 border border-amber-200 dark:border-amber-800 cursor-pointer"
                                      >
                                        <Maximize2 className="w-3 h-3" />
                                        <span>Extended Reader</span>
                                      </button>
                                    </div>
                                  )}
                                </div>
                              )}

                              {isShowingTranslated && cachedPurchasingNotes && (
                                <div className="mt-2.5 pt-2 border-t border-purple-100 dark:border-slate-700/60 flex items-center justify-between text-[11px] text-purple-700 dark:text-purple-300 font-semibold">
                                  <span className="flex items-center gap-1">
                                    <Sparkles className="w-3 h-3 text-purple-500" />
                                    <span>AI Translation ({currentLangObj?.name})</span>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleTranslationView(ev.id)}
                                    className="underline hover:text-purple-900 dark:hover:text-purple-200 cursor-pointer"
                                  >
                                    View original text
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Purchasing & Top Spender Media Photos Gallery */}
                        {ev.purchasingMedias && ev.purchasingMedias.length > 0 && (
                          <div className="mt-3 pt-2.5 border-t border-amber-200/60 dark:border-amber-800/60 flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-2 overflow-x-auto py-1">
                              <span className="text-[11px] font-bold text-amber-950 dark:text-amber-200 shrink-0">
                                📷 Top Spender Promo & Rewards:
                              </span>
                              {ev.purchasingMedias.map((mUrl, mIdx) => (
                                <img
                                  key={mIdx}
                                  src={mUrl}
                                  alt={`Top Spender Media ${mIdx + 1}`}
                                  onClick={() => setEnlargedPhoto({ url: mUrl, title: `${ev.title} - Top Spender Media ${mIdx + 1}`, photos: ev.purchasingMedias!, currentIndex: mIdx })}
                                  className="w-12 h-12 object-cover rounded-lg border border-amber-300 dark:border-amber-700 cursor-pointer shadow-2xs hover:scale-105 transition-transform"
                                />
                              ))}
                            </div>

                            <button
                              type="button"
                              onClick={() => setEnlargedPhoto({ url: ev.purchasingMedias![0], title: `${ev.title} - Top Spender & Promo Media (1/${ev.purchasingMedias!.length})`, photos: ev.purchasingMedias!, currentIndex: 0 })}
                              className="text-[11px] font-bold text-amber-700 dark:text-amber-300 hover:underline cursor-pointer ml-auto"
                            >
                              View All {ev.purchasingMedias.length} Media Photos &rarr;
                            </button>
                          </div>
                        )}
                      </div>
                      );
                    })()}

                    {/* 4. Winner Announcement Card */}
                    {winnerInfo.hasWinner && (
                      <div
                        className={`${
                          winnerInfo.status === 'today'
                            ? 'order-1'
                            : winnerInfo.status === 'upcoming'
                              ? 'order-4'
                              : 'order-5'
                        } rounded-[26px] p-4.5 sm:p-5 shadow-2xs border transition-all ${
                          winnerInfo.status === 'today'
                            ? 'bg-gradient-to-br from-yellow-50/95 via-amber-50/80 to-emerald-50/70 dark:from-yellow-950/60 dark:via-amber-950/50 dark:to-emerald-950/40 border-yellow-400 dark:border-yellow-600 ring-2 ring-yellow-400/30'
                            : winnerInfo.status === 'upcoming'
                            ? 'bg-gradient-to-br from-yellow-50/80 to-amber-50/60 dark:from-yellow-950/40 dark:to-amber-950/30 border-yellow-300 dark:border-yellow-700'
                            : 'bg-slate-50/90 dark:bg-slate-800/80 border-slate-200/80 dark:border-slate-700'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider border shadow-2xs ${winnerInfo.badgeBg} ${winnerInfo.badgeText} ${winnerInfo.badgeBorder}`}>
                              <span className={`w-2 h-2 rounded-full ${
                                winnerInfo.status === 'today'
                                  ? 'bg-yellow-500 animate-pulse'
                                  : winnerInfo.status === 'upcoming'
                                  ? 'bg-amber-400'
                                  : 'bg-slate-400'
                              }`} />
                              <span>{winnerInfo.statusLabel}</span>
                            </span>

                            <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#1A3668] dark:text-white">
                              <Crown className="w-4 h-4 text-yellow-600 dark:text-yellow-400" />
                              <span>Winner Announcement Date</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 flex-wrap">
                            {winnerInfo.status !== 'past' && (
                              <button
                                type="button"
                                onClick={() => openReminderModal(ev, 'winner')}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-white dark:bg-slate-800 text-yellow-900 dark:text-yellow-200 border border-yellow-300 dark:border-yellow-700 hover:bg-yellow-50 dark:hover:bg-slate-700 shadow-2xs transition-all cursor-pointer"
                              >
                                <Bell className="w-3.5 h-3.5 text-yellow-600 dark:text-yellow-400" />
                                <span>Remind Me (Winner Reveal)</span>
                              </button>
                            )}

                            {ev.winnerAnnouncementUrl && (
                              <a
                                href={ev.winnerAnnouncementUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold text-white bg-yellow-600 hover:bg-yellow-700 active:scale-95 shadow-xs transition-all cursor-pointer"
                              >
                                {resolveOfficialPlatformKey('', ev.winnerAnnouncementUrl) !== 'web' && (
                                  <SocialPlatformIcon platform="" url={ev.winnerAnnouncementUrl} className="w-4 h-4 shrink-0 rounded-[4px]" />
                                )}
                                <span>Check Winners List</span>
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-col gap-2.5 text-xs font-bold text-[#1A3668] dark:text-slate-200">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-1.5">
                              <CalendarIcon className="w-3.5 h-3.5 text-yellow-600 dark:text-yellow-400 shrink-0" />
                              <span>{formatWinnerAnnouncementSchedule(ev, is12Hour)}</span>
                            </div>
                            {currentDisplayWinnerNotes && (
                              <button
                                type="button"
                                onClick={() => openExtendedReader('winner')}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white/90 dark:bg-slate-800 hover:bg-yellow-50 dark:hover:bg-slate-700 text-yellow-900 dark:text-yellow-300 border border-yellow-200/80 dark:border-yellow-700/80 shadow-2xs transition-colors cursor-pointer"
                                title="Read winner guidelines in Extended View"
                              >
                                <Maximize2 className="w-3 h-3 text-yellow-600 dark:text-yellow-400" />
                                <span>Extended View</span>
                              </button>
                            )}
                          </div>

                          {currentDisplayWinnerNotes && (
                            <div className="text-xs font-medium text-yellow-950 dark:text-yellow-100 bg-white/85 dark:bg-slate-800/85 p-3.5 rounded-2xl border border-yellow-200/70 dark:border-yellow-700/60 leading-relaxed whitespace-pre-wrap">
                              {isLongWinnerNotes && !isWinnerNotesExpanded ? (
                                <div className="relative">
                                  <div className="max-h-40 overflow-hidden">
                                    <span>👑 </span>
                                    {renderDescriptionTextWithLinks(currentDisplayWinnerNotes)}
                                  </div>
                                  <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-white via-white/90 to-transparent dark:from-slate-800 dark:via-slate-800/90 flex items-end justify-between pt-4">
                                    <button
                                      type="button"
                                      onClick={() => setExpandedPeriodNotes((prev) => ({ ...prev, [winnerNoteKey]: true }))}
                                      className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-bold text-yellow-900 dark:text-yellow-200 bg-white dark:bg-slate-700 border border-yellow-300 dark:border-yellow-700 shadow-xs hover:bg-yellow-50 dark:hover:bg-yellow-950/60 cursor-pointer transition-all"
                                    >
                                      <ChevronDown className="w-3.5 h-3.5" />
                                      <span>Show More</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => openExtendedReader('winner')}
                                      className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-bold text-white bg-yellow-600 hover:bg-yellow-700 shadow-xs cursor-pointer transition-all"
                                    >
                                      <Maximize2 className="w-3 h-3" />
                                      <span>Extended View</span>
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <div>
                                  <div>
                                    <span>👑 </span>
                                    {renderDescriptionTextWithLinks(currentDisplayWinnerNotes)}
                                  </div>
                                  {isLongWinnerNotes && isWinnerNotesExpanded && (
                                    <div className="mt-3 pt-2.5 border-t border-yellow-100 dark:border-slate-700/60 flex items-center justify-between">
                                      <button
                                        type="button"
                                        onClick={() => setExpandedPeriodNotes((prev) => ({ ...prev, [winnerNoteKey]: false }))}
                                        className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                                      >
                                        <ChevronUp className="w-3.5 h-3.5" />
                                        <span>Show Less</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => openExtendedReader('winner')}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold text-yellow-900 dark:text-yellow-200 bg-yellow-50 dark:bg-yellow-950/60 hover:bg-yellow-100 border border-yellow-200 dark:border-yellow-800 cursor-pointer"
                                      >
                                        <Maximize2 className="w-3 h-3" />
                                        <span>Extended Reader</span>
                                      </button>
                                    </div>
                                  )}
                                </div>
                              )}

                              {isShowingTranslated && cachedWinnerNotes && (
                                <div className="mt-2.5 pt-2 border-t border-purple-100 dark:border-slate-700/60 flex items-center justify-between text-[11px] text-purple-700 dark:text-purple-300 font-semibold">
                                  <span className="flex items-center gap-1">
                                    <Sparkles className="w-3 h-3 text-purple-500" />
                                    <span>AI Translation ({currentLangObj?.name})</span>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleTranslationView(ev.id)}
                                    className="underline hover:text-purple-900 dark:hover:text-purple-200 cursor-pointer"
                                  >
                                    View original text
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Winner Announcement Media Gallery */}
                        {ev.winnerAnnouncementMedias && ev.winnerAnnouncementMedias.length > 0 && (
                          <div className="mt-3.5 pt-3 border-t border-yellow-200/70 dark:border-yellow-800/60 space-y-2.5">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="text-xs font-extrabold text-yellow-950 dark:text-yellow-200 inline-flex items-center gap-1.5">
                                <span>👑</span>
                                <span>
                                  Winner List & Graphics ({ev.winnerAnnouncementMedias.length})
                                </span>
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setEnlargedPhoto({
                                    url: ev.winnerAnnouncementMedias![0],
                                    title: `${ev.title} - Winner Announcement Media (1/${ev.winnerAnnouncementMedias!.length})`,
                                    photos: ev.winnerAnnouncementMedias!,
                                    currentIndex: 0
                                  })
                                }
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-yellow-800 dark:text-yellow-300 bg-yellow-100/80 dark:bg-yellow-900/50 hover:bg-yellow-200/80 dark:hover:bg-yellow-900/80 px-2.5 py-1 rounded-full border border-yellow-300/80 dark:border-yellow-700 transition-colors cursor-pointer"
                              >
                                <Maximize2 className="w-3 h-3" />
                                <span>
                                  {ev.winnerAnnouncementMedias.length === 1
                                    ? 'View Fullscreen'
                                    : `View All ${ev.winnerAnnouncementMedias.length} Photos`}
                                </span>
                              </button>
                            </div>

                            <div
                              className={`grid gap-3 ${
                                ev.winnerAnnouncementMedias.length === 1
                                  ? 'grid-cols-1'
                                  : 'grid-cols-1 sm:grid-cols-2'
                              }`}
                            >
                              {ev.winnerAnnouncementMedias.map((mUrl, mIdx) => (
                                <button
                                  key={mIdx}
                                  type="button"
                                  onClick={() =>
                                    setEnlargedPhoto({
                                      url: mUrl,
                                      title: `${ev.title} - Winner List & Graphics (${mIdx + 1}/${ev.winnerAnnouncementMedias!.length})`,
                                      photos: ev.winnerAnnouncementMedias!,
                                      currentIndex: mIdx
                                    })
                                  }
                                  className="group relative w-full overflow-hidden rounded-2xl border-2 border-yellow-300/80 dark:border-yellow-700/80 bg-white/95 dark:bg-slate-900/80 p-1.5 shadow-xs hover:shadow-md hover:border-yellow-400 dark:hover:border-yellow-500 transition-all cursor-pointer text-left"
                                >
                                  <img
                                    src={mUrl}
                                    alt={`Winner List & Graphic ${mIdx + 1}`}
                                    className={`w-full ${
                                      ev.winnerAnnouncementMedias!.length === 1
                                        ? 'max-h-[440px]'
                                        : 'max-h-[340px]'
                                    } object-contain rounded-xl mx-auto transition-transform duration-200 group-hover:scale-[1.015]`}
                                  />
                                  <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-900/75 text-white backdrop-blur-xs shadow-xs">
                                    <Maximize2 className="w-2.5 h-2.5" />
                                    <span>
                                      {ev.winnerAnnouncementMedias!.length > 1
                                        ? `${mIdx + 1}/${ev.winnerAnnouncementMedias!.length} · Tap to zoom`
                                        : 'Tap to zoom'}
                                    </span>
                                  </span>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                      </div>
                    )}
                  </>
                );
              })()}
            </div>

            <div className="flex flex-col gap-4 mt-auto">
              {/* More Info Link */}
              {ev.link && (
                <div className="flex flex-col gap-1.5">
                  <span className="block text-xs font-bold text-[#475569] dark:text-slate-400 px-1">
                    More info
                  </span>
                  <a
                    href={ev.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-3 px-4 rounded-[20px] bg-white dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-[#1A3668] dark:text-white font-bold text-xs sm:text-sm shadow-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    <SocialPlatformIcon platform="" url={ev.link} className="w-4 h-4 shrink-0" />
                    <span>Open event details</span>
                    <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                  </a>
                </div>
              )}

              {/* Hashtags */}
              {ev.hashtags && (
                <HashtagsDisplayCard
                  hashtags={ev.hashtags}
                  showToast={showToast}
                  accentColor={currentAccent.colorHex}
                />
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const isAnyAppModalOpen = Boolean(
    eventModalOpen ||
      reminderModalOpen ||
      myRemindersModalOpen ||
      loginModalOpen ||
      changePasswordModalOpen ||
      adminAccountsModalOpen ||
      auditModalOpen ||
      settingsModalOpen ||
      backupModalOpen ||
      scheduleScannerModalOpen ||
      leaveMessageModalOpen ||
      inboxModalOpen ||
      bannerPhotosModalOpen ||
      bannerGalleryViewOpen ||
      enlargedPhoto ||
      showFullDescEditorModal ||
      descriptionModalEvent
  );

  useModalPerformanceLock(isAnyAppModalOpen);

  return (
    <div
      className={`min-h-screen w-full flex flex-col items-center pb-32 sm:pb-36 md:pb-40 landscape:pb-28 md:landscape:pb-36 lg:landscape:pb-40 px-2.5 sm:px-6 lg:px-8 pt-3 sm:pt-5 landscape:pt-3 select-none sm:select-auto relative transition-colors duration-300 ${
        isDarkMode ? 'dark text-[#F7F9F9]' : 'text-[#1A3668]'
      }`}
      style={{
        background: isDarkMode
          ? 'linear-gradient(180deg, #15202B 0%, #172431 50%, #131E29 100%)'
          : 'linear-gradient(135deg, #F3E8FF 0%, #E0F2FE 50%, #ECFDF5 100%)',
        fontFamily: "'Quicksand', 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif"
      }}
    >
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-[#1A3668] dark:bg-purple-950 text-white text-xs font-bold px-4 py-2.5 rounded-full shadow-lg flex items-center gap-2 animate-bounce border border-white/20">
          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Cloud Quota Notice Banner (if Firestore free daily quota is exceeded) */}
      {isQuotaExceeded && showQuotaBanner && (
        <div className={`${containerWidthClass} mb-3 px-3.5 py-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-200 text-xs flex items-center justify-between gap-3 shadow-2xs`}>
          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-800 dark:text-amber-300 font-bold text-[11px] shrink-0">
              ☁️ Cloud Quota Notice
            </span>
            <span className="font-semibold text-xs leading-relaxed">
              Firestore free daily read limit reached for today (resets at midnight UTC). The app is seamlessly running in <strong>Local Storage Mode</strong> so you can continue viewing, creating, and editing events without interruption!
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href="https://console.firebase.google.com/project/gen-lang-client-0451241322/firestore/databases/ai-studio-remixjimmyseaavo-4879c752-3bf2-455d-8b6f-4259853fbf24/data?openUpgradeDialog=true"
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 font-bold text-amber-800 dark:text-amber-200 text-[11px] transition-colors"
            >
              Manage Quota ↗
            </a>
            <button
              onClick={() => setShowQuotaBanner(false)}
              className="p-1 rounded-lg hover:bg-amber-500/20 text-amber-800 dark:text-amber-200 cursor-pointer"
              title="Dismiss note"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* TOP TOOLBAR: BALANCED RESPONSIVE LAYOUT FOR FOLDABLE, TABLET & DESKTOP */}
      <FreezeWhileModalOpen frozen={isAnyAppModalOpen}>
      <div className={`${containerWidthClass} flex flex-col gap-2 sm:gap-2.5 mb-3 sm:mb-4`}>
        {/* ROW 1: Engagement & Stats on Left, User Display Preferences & Logins on Right */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 w-full">
          {/* Left Side: "Leave a message" (viewers), Inbox (admins/owner), Stats & Role Badge */}
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            {/* Leave a Message button: visible to everyone */}
            <button
              onClick={() => {
                openLeaveMessageModal();
              }}
              className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 sm:px-3.5 rounded-full bg-white/90 dark:bg-slate-800 hover:bg-white dark:hover:bg-slate-700 text-[#1A3668] dark:text-slate-200 shadow-xs border border-slate-200/80 dark:border-slate-700 cursor-pointer transition-all active:scale-95 shrink-0"
              title={
                activeTab === 'projects'
                  ? 'Suggest a series, movie, MV, or endorsement project for Jimmy, Sea, or Avocean'
                  : activeTab === 'fanhub'
                  ? 'Submit a Fan Club directory listing or Food Support project'
                  : 'Know about an event we missed? Leave a note for Admins & Owner'
              }
            >
              {activeTab === 'projects' ? (
                <>
                  <Film className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                  <span>Suggest a Project</span>
                </>
              ) : activeTab === 'fanhub' ? (
                <>
                  <HeartHandshake className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Submit Fan Club / Food Support</span>
                </>
              ) : (
                <>
                  <MessageSquare className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                  <span>Leave a message</span>
                </>
              )}
            </button>

            {/* Thank You Messages button: quick direct way to send love & appreciation */}
            <button
              onClick={() => openLeaveMessageModal('thanks')}
              className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 sm:px-3.5 rounded-full bg-rose-50/90 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-300 shadow-2xs border border-rose-200/80 dark:border-rose-800 cursor-pointer transition-all active:scale-95 shrink-0"
              title="Leave a Thank You message for Jimmy, Sea, Avocean, or the hub team"
            >
              <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
              <span>Thank You Messages</span>
            </button>

            {/* Admin & Owner: Active Live Inbox with unread count badge (Visible only when logged in) */}
            {canEditEvents && (
              <button
                onClick={() => setInboxModalOpen(true)}
                className="inline-flex items-center gap-1.5 text-xs font-bold px-3.5 py-1.5 rounded-full bg-amber-50 dark:bg-amber-950/70 hover:bg-amber-100 dark:hover:bg-amber-900/60 text-amber-900 dark:text-amber-200 shadow-xs border border-amber-200 dark:border-amber-800 cursor-pointer transition-all active:scale-95 shrink-0"
                title="Fan Messages Inbox (Admins & Owner)"
              >
                <Inbox className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span>Inbox</span>
                {unreadMessageCount > 0 && (
                  <span className="w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] flex items-center justify-center font-extrabold animate-pulse">
                    {unreadMessageCount}
                  </span>
                )}
              </button>
            )}

            {/* Today's Visits Stats (Admin & Owner Only - Live Cloud Count) */}
            {canEditEvents && (
              <div
                className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full bg-white/90 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700 shadow-2xs select-none shrink-0"
                title={
                  visitorStats.isCloudSynced
                    ? `${visitorStats.todayVisits.toLocaleString()} ${visitorStats.todayVisits === 1 ? 'visit' : 'visits'} today (Resets at 12:00 Midnight Philippine Time) · ${visitorStats.totalVisits.toLocaleString()} all-time`
                    : 'Syncing live cloud visit count...'
                }
              >
                <Users className="w-3.5 h-3.5 text-purple-500 dark:text-purple-400" />
                <span>
                  {visitorStats.isCloudSynced
                    ? `${visitorStats.todayVisits.toLocaleString()} ${visitorStats.todayVisits === 1 ? 'visit' : 'visits'} today`
                    : 'Syncing visits...'}
                </span>
              </div>
            )}

            {/* Role Status Pills */}
            {isOwner && (
              <div className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full bg-purple-100 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 shadow-xs shrink-0">
                <Crown className="w-3.5 h-3.5 text-amber-500 fill-amber-500/20" />
                <span>Owner Mode</span>
              </div>
            )}
            {isAdmin && (
              <div className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 shadow-xs shrink-0">
                <Shield className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>Admin (Events Only)</span>
              </div>
            )}
          </div>

          {/* Right Controls: Accent Selector, 12H/24H, Dark Mode, Cloud Sync, Reminders, and Visitor Logins */}
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap ml-0 md:ml-auto">
            {/* Accent Color Switcher: Purple, Blue, Green (Saved to user's device only) */}
            <div
              className="inline-flex items-center p-1 rounded-full bg-white/90 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 shadow-xs gap-1"
              title="Personal Accent Theme (Changes only on your screen)"
            >
              {(['purple', 'blue', 'green'] as AccentChoice[]).map((c) => {
                const theme = ACCENT_THEMES[c];
                const isSelected = accentColor === c;
                return (
                  <button
                    key={c}
                    onClick={() => handleSelectAccent(c)}
                    className={`w-6 h-6 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                      isSelected
                        ? 'scale-110 shadow-xs ring-2 ring-offset-1 ring-slate-400 dark:ring-offset-slate-900'
                        : 'opacity-50 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: theme.colorHex }}
                    title={`${theme.name} Accent (${theme.emoji})`}
                  >
                    <span className="text-[10px]">{theme.emoji}</span>
                  </button>
                );
              })}
            </div>

            {/* Whole-Page Language Switcher (Stays active across all tabs until changed/reverted) */}
            <PageLanguageSwitcher
              value={siteLanguage}
              isTranslating={isPageTranslating}
              onChange={handleSelectSiteLanguage}
            />

            {/* 12-Hour vs 24-Hour Quick Switcher */}
            <button
              onClick={toggleTimeFormat}
              className="px-2.5 py-1.5 rounded-full bg-white/90 dark:bg-slate-800 text-[#1A3668] dark:text-purple-300 hover:bg-slate-100 dark:hover:bg-slate-700 shadow-xs border border-slate-200/80 dark:border-slate-700 cursor-pointer transition-all flex items-center gap-1.5 text-xs font-bold"
              title={is12Hour ? 'Current: 12-Hour AM/PM. Click for 24-Hour' : 'Current: 24-Hour. Click for 12-Hour AM/PM'}
            >
              <Clock className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
              <span>{is12Hour ? '12-Hour' : '24-Hour'}</span>
            </button>

            {/* Light / Dark Mode Toggle Button */}
            <button
              onClick={toggleDarkMode}
              className="p-2 rounded-full bg-white/90 dark:bg-slate-800 text-[#1A3668] dark:text-amber-300 hover:bg-slate-100 dark:hover:bg-slate-700 shadow-xs border border-slate-200/80 dark:border-slate-700 cursor-pointer transition-all"
              title={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label="Toggle Theme"
            >
              {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Quick Force Sync Button for other devices / mobile caches */}
            <button
              onClick={() => {
                if ('caches' in window) {
                  caches.keys().then((names) => {
                    names.forEach((name) => caches.delete(name));
                  });
                }
                const url = new URL(window.location.href);
                url.searchParams.set('_sync', Date.now().toString());
                window.location.replace(url.toString());
              }}
              className="p-2 rounded-full bg-white/90 dark:bg-slate-800 text-[#1A3668] dark:text-purple-300 hover:bg-slate-100 dark:hover:bg-slate-700 shadow-xs border border-slate-200/80 dark:border-slate-700 cursor-pointer transition-all"
              title="Sync Latest Version across all devices (Clears local caches & reloads)"
              aria-label="Sync Latest Version"
            >
              <RefreshCw className="w-4 h-4 text-purple-600 dark:text-purple-400" />
            </button>

            {/* Saved Reminders Counter */}
            {userReminders.length > 0 && (
              <button
                onClick={() => setMyRemindersModalOpen(true)}
                className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full bg-purple-100 dark:bg-purple-900/50 text-purple-800 dark:text-purple-200 hover:bg-purple-200 shadow-xs border border-purple-200 dark:border-purple-800 transition-all cursor-pointer"
              >
                <BellRing className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                <span>{userReminders.length} Saved</span>
              </button>
            )}

            {/* Visitor Logins vs Logged-in Account Badge */}
            {!(isOwner || isAdmin) ? (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => openLoginModal('admin')}
                  className="inline-flex items-center gap-1.5 text-xs font-bold px-3.5 py-1.5 rounded-full bg-white/90 dark:bg-slate-800 hover:bg-white dark:hover:bg-slate-700 text-[#1A3668] dark:text-slate-200 shadow-xs border border-slate-200/80 dark:border-slate-700 cursor-pointer transition-all active:scale-95"
                  title="Admin Login (Add & Edit Events)"
                >
                  <Shield className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  <span>Admin Login</span>
                </button>

                <button
                  onClick={() => openLoginModal('owner')}
                  style={{ backgroundColor: currentAccent.colorHex }}
                  className="inline-flex items-center gap-1.5 text-xs font-bold px-3.5 py-1.5 rounded-full text-white shadow-xs cursor-pointer transition-all active:scale-95 hover:opacity-90"
                  title="Owner Login (Full Control)"
                >
                  <Crown className="w-3.5 h-3.5 text-amber-300 fill-amber-300/30" />
                  <span>Owner Login</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                {isOwner ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-100 dark:bg-purple-950 text-purple-800 dark:text-purple-200 border border-purple-200 dark:border-purple-800 text-xs font-bold shadow-2xs">
                    <Crown className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
                    <span>👑 Hub Owner (Ernest)</span>
                  </span>
                ) : isFanClubAdmin ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700 text-xs font-bold shadow-2xs">
                    <span>🌟</span>
                    <span className="truncate max-w-[170px] sm:max-w-[220px]">
                      Fan Club Admin · {currentAccount?.assignedClubName || currentAccount?.displayName || 'Assigned Club'}
                    </span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-200 border border-blue-200 dark:border-blue-800 text-xs font-bold shadow-2xs">
                    <Shield className="w-3.5 h-3.5 text-blue-600" />
                    <span className="truncate max-w-[150px] sm:max-w-[200px]">
                      🛡️ General Admin · {currentAccount?.displayName || 'Admin'}
                    </span>
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* ROW 2: DEDICATED ADMIN & OWNER ACTION BAR (Appears for Owner, General Admin, or Fan Club Admin) */}
        {(isOwner || isAdmin) && (
          <div className="w-full flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-purple-200/50 dark:border-slate-700/60">
            {/* Left Tools: Management & Hub Controls */}
            <div className="flex items-center gap-2 flex-wrap">
              {isOwner ? (
                <>
                  <button
                    onClick={() =>
                      openOwnerScanner(
                        activeTab === 'projects'
                          ? 'projects'
                          : activeTab === 'fanhub'
                            ? fanHubSubTab === 'foodsupport'
                              ? 'food_support'
                              : 'fanclubs'
                            : 'schedules'
                      )
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-extrabold px-3 py-1.5 rounded-full bg-sky-600 hover:bg-sky-700 text-white shadow-xs border border-sky-500/80 transition-all cursor-pointer active:scale-95"
                    title="Owner Only: Paste X/IG/YouTube/web links to auto-extract Schedules, Projects, Fan Clubs & Food Support for free"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>
                      {activeTab === 'projects'
                        ? 'Paste Project Links'
                        : activeTab === 'fanhub'
                          ? fanHubSubTab === 'foodsupport'
                            ? 'Paste Food Support Links'
                            : 'Paste Fan Club Links'
                          : 'Paste Schedule Links'}
                    </span>
                  </button>

                  <button
                    onClick={openSettingsModal}
                    className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full bg-white dark:bg-slate-800 text-[#1A3668] dark:text-slate-200 hover:bg-purple-50 dark:hover:bg-slate-700 shadow-xs border border-purple-100 dark:border-slate-700 transition-all cursor-pointer"
                    title="Customize Hub Header, Greeting & Members"
                  >
                    <Settings className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                    <span>Customize</span>
                  </button>

                  <button
                    onClick={() => setBackupModalOpen(true)}
                    className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-full bg-white/90 dark:bg-slate-800 text-[#1A3668] dark:text-slate-200 hover:bg-sky-50 shadow-xs border border-slate-200/80 dark:border-slate-700 cursor-pointer"
                    title="Backup or Import Schedule"
                  >
                    <Download className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                    <span>Backup</span>
                  </button>

                  <button
                    onClick={() => setAuditModalOpen(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full bg-white/90 dark:bg-slate-800 text-[#1A3668] dark:text-slate-200 hover:bg-purple-50 dark:hover:bg-purple-950/60 shadow-xs border border-slate-200/80 dark:border-slate-700 cursor-pointer transition-all"
                    title="View Log In & Activity Audit History"
                  >
                    <ClipboardList className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                    <span>Activity History</span>
                  </button>

                  <button
                    onClick={() => openChangePasswordModal()}
                    className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full bg-white/90 dark:bg-slate-800 text-[#1A3668] dark:text-slate-200 hover:bg-purple-50 dark:hover:bg-purple-950/60 shadow-xs border border-slate-200/80 dark:border-slate-700 cursor-pointer transition-all"
                    title="Change Account Password"
                  >
                    <Key className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                    <span>Password</span>
                  </button>

                  <button
                    onClick={() => setAdminAccountsModalOpen(true)}
                    className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full shadow-xs border cursor-pointer transition-all ${
                      registeredAdmins.some((a) => a.role !== 'owner' && a.status === 'pending')
                        ? 'bg-amber-50 dark:bg-amber-950/70 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-amber-900/80 ring-2 ring-amber-400/40'
                        : 'bg-white/90 dark:bg-slate-800 text-[#1A3668] dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-blue-950/60 border-slate-200/80 dark:border-slate-700'
                    }`}
                    title={
                      registeredAdmins.some((a) => a.role !== 'owner' && a.status === 'pending')
                        ? `${registeredAdmins.filter((a) => a.role !== 'owner' && a.status === 'pending').length} pending admin request(s) waiting for your approval!`
                        : 'Manage Registered Admin Accounts'
                    }
                  >
                    <Users className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    <span>Admins ({registeredAdmins.filter((a) => a.role !== 'owner' && a.status !== 'pending' && a.status !== 'rejected').length})</span>
                    {registeredAdmins.some((a) => a.role !== 'owner' && a.status === 'pending') && (
                      <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[9.5px] font-black animate-pulse">
                        {registeredAdmins.filter((a) => a.role !== 'owner' && a.status === 'pending').length} Pending
                      </span>
                    )}
                  </button>
                </>
              ) : isFanClubAdmin ? (
                <>
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-800">
                    <span>🌟 Fan Club Admin:</span>
                    <span className="font-extrabold text-amber-700 dark:text-amber-300">
                      {currentAccount?.assignedClubName || 'Assigned Club'}
                    </span>
                  </div>

                  <button
                    onClick={() => {
                      setActiveTab('fanhub');
                      setFanHubSubTab('directory');
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full bg-purple-600 hover:bg-purple-700 text-white shadow-xs cursor-pointer transition-all active:scale-95"
                    title="Go directly to your assigned fan club"
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>Go to My Fan Club</span>
                  </button>

                  <button
                    onClick={() => openChangePasswordModal()}
                    className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full bg-white/90 dark:bg-slate-800 text-[#1A3668] dark:text-slate-200 hover:bg-amber-50 dark:hover:bg-amber-950/60 shadow-xs border border-slate-200/80 dark:border-slate-700 cursor-pointer transition-all"
                    title="Change Your Password"
                  >
                    <Key className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                    <span>Password</span>
                  </button>

                  <button
                    onClick={() => setAuditModalOpen(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full bg-white/90 dark:bg-slate-800 text-[#1A3668] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 shadow-xs border border-slate-200/80 dark:border-slate-700 cursor-pointer transition-all"
                    title="View Log In & Activity Audit History"
                  >
                    <ClipboardList className="w-3.5 h-3.5 text-slate-500" />
                    <span>Activity History</span>
                  </button>
                </>
              ) : (
                <>
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-900 dark:text-blue-200 border border-blue-200 dark:border-blue-800">
                    <Shield className="w-3.5 h-3.5 text-blue-600" />
                    <span>General Admin (Calendar, Career Projects & Messages)</span>
                  </div>

                  <button
                    onClick={() => setAuditModalOpen(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full bg-white/90 dark:bg-slate-800 text-[#1A3668] dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-blue-950/60 shadow-xs border border-slate-200/80 dark:border-slate-700 cursor-pointer transition-all"
                    title="View Log In & Activity Audit History"
                  >
                    <ClipboardList className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    <span>Activity History</span>
                  </button>

                  <button
                    onClick={() => openChangePasswordModal()}
                    className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full bg-white/90 dark:bg-slate-800 text-[#1A3668] dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-blue-950/60 shadow-xs border border-slate-200/80 dark:border-slate-700 cursor-pointer transition-all"
                    title="Change Admin Password"
                  >
                    <Key className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    <span>Password</span>
                  </button>
                </>
              )}
            </div>

            {/* Right Tools: "+ Add Event" (Only for Owner or General Admin) & Logout */}
            <div className="flex items-center gap-2 flex-wrap ml-auto">
              {canEditEvents && (
                <button
                  onClick={() => openAddEventModal(selectedDateStr)}
                  style={{ backgroundColor: currentAccent.colorHex }}
                  className="inline-flex items-center gap-1.5 text-xs font-bold px-4 py-1.5 rounded-full text-white shadow-xs transition-all cursor-pointer active:scale-95 hover:opacity-90"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>Add Event</span>
                </button>
              )}

              <button
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 border border-slate-200/80 dark:border-slate-700 cursor-pointer transition-colors"
                title={isOwner ? 'Exit Owner Mode' : isFanClubAdmin ? 'Exit Fan Club Admin Mode' : 'Exit Admin Mode'}
              >
                {isOwner ? <Lock className="w-3.5 h-3.5" /> : <LogOut className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ============================================================== */}
      {/* 1. SEPARATED BANNER PHOTO CONTAINER (AUTO FIT & SIZING)        */}
      {/* ============================================================== */}
      <div className={`${containerWidthClass} mb-4`}>
        {(() => {
          const currentHeight = settings.bannerHeight || 'medium';
          const heightClass =
            currentHeight === 'compact'
              ? 'h-40 sm:h-52 md:h-64 lg:h-72 xl:h-80 2xl:h-88'
              : currentHeight === 'tall'
              ? 'h-60 sm:h-80 md:h-[380px] lg:h-[460px] xl:h-[520px] 2xl:h-[580px]'
              : currentHeight === 'auto'
              ? 'h-52 sm:h-68 md:h-80 lg:h-[380px] xl:h-[440px] 2xl:h-[480px]'
              : 'h-48 sm:h-64 md:h-76 lg:h-[360px] xl:h-[400px] 2xl:h-[440px]'; // medium default

          const activePhoto =
            activeBannerPhotos.length > 0
              ? activeBannerPhotos[currentBannerIndex % activeBannerPhotos.length]
              : settings.bannerImageUrl;

          const isContain = settings.bannerFit === 'contain';

          return (
            <div
              onClick={() => {
                if (activePhoto) {
                  setEnlargedPhoto({
                    url: activePhoto,
                    title: `${settings.bannerTitle || 'Main Hub Banner'} — Photo ${(currentBannerIndex % (activeBannerPhotos.length || 1)) + 1} of ${activeBannerPhotos.length || 1}`,
                    photos: activeBannerPhotos.length > 0 ? activeBannerPhotos : [activePhoto],
                    currentIndex: currentBannerIndex % (activeBannerPhotos.length || 1)
                  });
                }
              }}
              className={`relative w-full ${heightClass} rounded-[28px] overflow-hidden shadow-sm border-2 border-white/80 dark:border-slate-800 bg-slate-200 dark:bg-slate-800 group ${
                activePhoto ? 'cursor-pointer' : ''
              }`}
              title={activePhoto ? 'Click to view full banner photo' : undefined}
            >
              {activePhoto ? (
                isContain ? (
                  /* Contain Mode: Full photo shown with soft blurred ambient backdrop */
                  <div className="relative w-full h-full overflow-hidden flex items-center justify-center bg-slate-900/95 dark:bg-slate-950">
                    <img
                      src={activePhoto}
                      alt="Ambient banner backdrop"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src = 'https://pbs.twimg.com/media/HVxDAeBaEAAxyyF?format=jpg&name=4096x4096';
                      }}
                      className="absolute inset-0 w-full h-full object-cover blur-2xl opacity-60 scale-125 saturate-150 pointer-events-none"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-black/20 to-black/30 pointer-events-none z-5" />
                    <img
                      src={activePhoto}
                      alt="Jimmy & Sea Hub Banner Artwork"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src = 'https://pbs.twimg.com/media/HVxDAeBaEAAxyyF?format=jpg&name=4096x4096';
                      }}
                      className="w-full h-full object-contain relative z-10 transition-opacity duration-300 drop-shadow-md"
                    />
                  </div>
                ) : (
                  /* Cover Mode: Fills full banner container */
                  <img
                    src={activePhoto}
                    alt="Jimmy & Sea Hub Banner Artwork"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = 'https://pbs.twimg.com/media/HVxDAeBaEAAxyyF?format=jpg&name=4096x4096';
                    }}
                    className="w-full h-full object-cover object-center group-hover:scale-[1.01] transition-transform duration-500"
                  />
                )
              ) : (
                <div
                  style={{
                    background: (
                      BANNER_PRESETS.find((p) => p.id === settings.bannerPreset) ||
                      BANNER_PRESETS[0]
                    ).gradient
                  }}
                  className="w-full h-full relative flex items-center justify-center overflow-hidden"
                >
                  <div className="absolute -right-16 -top-16 w-64 h-64 rounded-full bg-white/30 dark:bg-purple-900/30 blur-2xl pointer-events-none" />
                  <div className="absolute -left-10 -bottom-10 w-56 h-56 rounded-full bg-white/20 dark:bg-sky-900/30 blur-xl pointer-events-none" />

                  <div className="text-center z-10 px-4">
                    <TrioBadges members={settings.members} size="lg" />
                    <span className="block mt-2 text-xs font-bold text-[#1A3668]/70 dark:text-white/70 uppercase tracking-widest">
                      Official Banner Photo Slot
                    </span>
                  </div>
                </div>
              )}

              {/* Hover Cue to Enlarge */}
              {activePhoto && (
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/15 transition-colors pointer-events-none flex items-center justify-center">
                  <span className="opacity-0 group-hover:opacity-100 transition-opacity px-3.5 py-1.5 rounded-full bg-black/75 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg">
                    <Maximize2 className="w-3.5 h-3.5 text-purple-300" />
                    <span>Click to Enlarge</span>
                  </span>
                </div>
              )}

              {/* Multiple Photos Navigation Arrows */}
              {activeBannerPhotos.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setCurrentBannerIndex((prev) =>
                        prev === 0 ? activeBannerPhotos.length - 1 : prev - 1
                      );
                    }}
                    className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/40 hover:bg-black/70 text-white flex items-center justify-center transition-all cursor-pointer"
                    title="Previous Photo"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setCurrentBannerIndex((prev) =>
                        (prev + 1) % activeBannerPhotos.length
                      );
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/40 hover:bg-black/70 text-white flex items-center justify-center transition-all cursor-pointer"
                    title="Next Photo"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>

                  {/* Dot Indicators */}
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/40"
                  >
                    {activeBannerPhotos.map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCurrentBannerIndex(idx);
                        }}
                        className={`w-2 h-2 rounded-full transition-all cursor-pointer ${
                          idx === currentBannerIndex % activeBannerPhotos.length
                            ? 'bg-white w-4'
                            : 'bg-white/50 hover:bg-white/80'
                        }`}
                        title={`Photo ${idx + 1}`}
                      />
                    ))}
                  </div>
                </>
              )}

              {/* Top Banner Control Buttons: Gallery View (All Users) + Adjust Banner (Admins) */}
              <div className="absolute top-3 right-3 z-20 flex items-center gap-2">
                {/* GALLERY BUTTON: Visible to all fans and visitors */}
                {activeBannerPhotos.length > 0 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setBannerGalleryViewOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-full bg-black/65 hover:bg-black/90 text-white text-xs font-extrabold shadow-md cursor-pointer border border-white/30 transition-all hover:scale-105 active:scale-95 group/btn"
                    title={`View Banner Photos Gallery (${activeBannerPhotos.length} ${activeBannerPhotos.length === 1 ? 'photo' : 'photos'})`}
                  >
                    <Images className="w-3.5 h-3.5 text-purple-300 group-hover/btn:text-purple-200" />
                    <span>Gallery</span>
                    <span className="px-1.5 py-0.5 rounded-full bg-white/20 text-[10px] font-mono leading-none font-bold">
                      {activeBannerPhotos.length}
                    </span>
                  </button>
                )}

                {/* Adjust Photo Slot & Manage Photos Button: Visible to BOTH Admin & Owner */}
                {canEditEvents && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setBannerPhotosModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/95 dark:bg-slate-900/90 hover:bg-white text-[#1A3668] dark:text-white text-xs font-bold shadow-md cursor-pointer border border-white/60 dark:border-slate-700 transition-all active:scale-95"
                    title="Adjust Photo Sizing, Fit & Add/Remove Banner Photos (Admin & Owner)"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                    <span className="hidden sm:inline">
                      Adjust Banner {activeBannerPhotos.length > 1 ? `(${activeBannerPhotos.length})` : ''}
                    </span>
                  </button>
                )}
              </div>
            </div>
          );
        })()}
      </div>

      {/* ============================================================== */}
      {/* 2. SEPARATED HUB HEADER CARD WITH INTEGRATED MEMBER FILTERS     */}
      {/* ============================================================== */}
      <div className={`${containerWidthClass} mb-3 sm:mb-5 lg:mb-6 landscape:mb-2.5 lg:landscape:mb-6`}>
        <div className="bg-white/95 dark:bg-slate-900/90 rounded-[24px] sm:rounded-[28px] p-3.5 sm:p-6 lg:p-7 landscape:p-3 sm:landscape:p-4 lg:landscape:p-7 shadow-xs border border-slate-200/80 dark:border-slate-800 flex flex-col gap-2.5 sm:gap-4">
          {/* Top Row: Title, Badges, Greeting & Owner Quick Actions */}
          <div className={`flex flex-col md:flex-row gap-2.5 sm:gap-4 ${
            (settings.headerAlignment || 'left') === 'center'
              ? 'items-center justify-between'
              : (settings.headerAlignment || 'left') === 'right'
              ? 'items-start md:items-center justify-between'
              : 'items-start md:items-center justify-between'
          }`}>
            <div className={`flex flex-col flex-1 w-full ${
              (settings.headerAlignment || 'left') === 'center'
                ? 'items-center text-center mx-auto'
                : (settings.headerAlignment || 'left') === 'right'
                ? 'items-end text-right'
                : 'items-start text-left'
            }`}>
              <div className={`flex items-center gap-2 mb-1.5 flex-wrap ${
                (settings.headerAlignment || 'left') === 'center'
                  ? 'justify-center'
                  : (settings.headerAlignment || 'left') === 'right'
                  ? 'justify-end'
                  : 'justify-start'
              }`}>
                <TrioBadges members={settings.members} size="sm" />
                <span className={`${greetingSizeClass} font-semibold text-[#607494] dark:text-slate-400`}>
                  {settings.greeting}
                </span>
              </div>

              {/* Requested Official Hub Name: JIMMY SEA AVOCEAN HUB (Size customizable by Owner) */}
              <h1 className={`${titleSizeClass} font-extrabold text-[#1A3668] dark:text-white tracking-tight leading-tight transition-all`}>
                {settings.bannerTitle || 'JIMMY SEA AVOCEAN HUB'}
              </h1>
              <p className={`${subtitleSizeClass} font-semibold text-[#526586] dark:text-slate-400 mt-1 transition-all`}>
                {settings.bannerSubtitle}
              </p>
            </div>

            {/* Owner quick action buttons on the right side if logged in as Owner */}
            {isOwner && (
              <div className={`flex items-center gap-2 shrink-0 ${
                (settings.headerAlignment || 'left') === 'center'
                  ? 'self-center md:self-center'
                  : (settings.headerAlignment || 'left') === 'right'
                  ? 'self-end md:self-center'
                  : 'self-start md:self-center'
              }`}>
                <button
                  onClick={() => openChangePasswordModal()}
                  className="px-3 py-2 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[#1A3668] dark:text-white text-xs font-bold shadow-xs cursor-pointer transition-all flex items-center gap-1.5 border border-slate-200/80 dark:border-slate-700"
                  title="Change Account Password"
                >
                  <Key className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                  <span className="hidden sm:inline">Password</span>
                </button>
                <button
                  onClick={openSettingsModal}
                  className="px-3.5 py-2 rounded-2xl bg-[#1A3668] dark:bg-purple-600 hover:bg-slate-800 text-white text-xs font-bold shadow-xs cursor-pointer transition-all"
                >
                  Customize Info
                </button>
              </div>
            )}
          </div>

          {/* Integrated Member Filters Row - Moved into Jimmy Sea Avocean Career Projects when on projects tab */}
          {activeTab !== 'projects' && (
            <div className="mt-0.5 pt-2.5 sm:pt-3 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap w-full sm:w-auto">
                <div className="flex items-center gap-1 text-[11px] sm:text-xs font-bold uppercase tracking-wider text-[#607494] dark:text-slate-400 mr-0.5 shrink-0">
                  <Filter className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                  <span className="hidden xs:inline sm:inline">Filter:</span>
                </div>

                {/* All Members Toggle (Compact 'All' on mobile so 4 pills fit on 1 row) */}
                <button
                  onClick={() => setActiveMemberIds(settings.members.map((m) => m.id))}
                  className={`inline-flex items-center gap-1 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full text-[11px] sm:text-xs font-bold transition-all cursor-pointer border shrink-0 ${
                    activeMemberIds.length === settings.members.length
                      ? 'bg-[#1A3668] text-white border-[#1A3668] dark:bg-purple-600 dark:border-purple-600 shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-[#526586] dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <span className="sm:hidden">All</span>
                  <span className="hidden sm:inline">All Members</span>
                </button>

                {/* Individual Member Filter Pills (Compact on mobile portrait) */}
                {settings.members.map((member) => {
                  const isActive = activeMemberIds.includes(member.id);

                  return (
                    <button
                      key={member.id}
                      onClick={() => toggleMemberFilter(member.id)}
                      style={{
                        backgroundColor: isActive
                          ? isDarkMode
                            ? '#1E293B'
                            : member.pillBg
                          : isDarkMode
                          ? '#0F172A'
                          : '#FFFFFF',
                        borderColor: isActive
                          ? member.pillBorder
                          : isDarkMode
                          ? '#334155'
                          : '#E2E8F0'
                      }}
                      className={`inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full border-[1.5px] text-[11px] sm:text-xs font-bold transition-all cursor-pointer shadow-2xs shrink-0 ${
                        isActive
                          ? 'opacity-100 scale-100 shadow-xs ring-1 ring-purple-300/30'
                          : 'opacity-40 hover:opacity-80'
                      }`}
                    >
                      <MemberCircleIcon member={member} size="sm" />
                      <span className="text-[#1A3668] dark:text-white font-bold whitespace-nowrap">
                        {member.name}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Filter Status / Quick Reset */}
              <div className="flex items-center gap-2">
                {activeMemberIds.length < settings.members.length && (
                  <button
                    onClick={() => setActiveMemberIds(settings.members.map((m) => m.id))}
                    className="text-xs font-bold text-purple-600 dark:text-purple-400 hover:underline cursor-pointer flex items-center gap-1"
                  >
                    <span>Filtering {activeMemberIds.length}/{settings.members.length}</span>
                    <span className="text-purple-400 font-semibold">· Show All</span>
                  </button>
                )}

                {isOwner && (
                  <button
                    onClick={openSettingsModal}
                    className="text-xs font-semibold text-[#607494] dark:text-slate-400 hover:text-purple-600 dark:hover:text-purple-300 flex items-center gap-1 cursor-pointer"
                    title="Edit member names, colors & badges"
                  >
                    <Edit3 className="w-3 h-3" />
                    <span className="hidden sm:inline">Edit Members</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ============================================================== */}
      {/* 3. WIDE RESPONSIVE DASHBOARD LAYOUT (50-50 SPLIT ON DESKTOP)   */}
      {/* ============================================================== */}
      {activeTab === 'calendar' ? (
        <div className={`${containerWidthClass} grid grid-cols-1 xl:grid-cols-2 items-start justify-center gap-6 xl:gap-6 2xl:gap-8`}>
          {/* LEFT COLUMN: Calendar Card (Exactly 50% on desktop, full width on tablet/mobile) */}
          <div className="w-full min-w-0 flex flex-col gap-5 self-start order-1">
            {/* Calendar Header with Navigation */}
            <div className="bg-white/95 dark:bg-slate-900/90 rounded-[28px] sm:rounded-[32px] p-4 sm:p-8 md:p-9 lg:p-10 pb-8 sm:pb-10 md:pb-12 shadow-xs border border-slate-200/80 dark:border-slate-800 flex flex-col h-auto">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4 sm:mb-6">
                <div className="flex items-center gap-3">
                  <div className="flex flex-col">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] sm:text-sm font-extrabold text-[#607494] dark:text-slate-400 uppercase tracking-widest">
                        Calendar View
                      </span>
                      <span className="text-[10px] font-bold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/70 px-2 py-0.5 rounded-full border border-sky-200/80 dark:border-sky-800" title="Dates & times are shown based on your device local time">
                        📍 {userLocalTimezone}
                      </span>
                    </div>
                    <div className="relative" ref={monthPickerRef}>
                      <button
                        type="button"
                        onClick={() => {
                          setMonthPickerYear(currentMonthDate.getFullYear());
                          setMonthPickerOpen((prev) => !prev);
                        }}
                        aria-expanded={monthPickerOpen}
                        aria-haspopup="dialog"
                        title="Click to quickly jump to another month or year"
                        className="group inline-flex items-center gap-1.5 sm:gap-2 rounded-2xl px-2 -mx-2 py-0.5 hover:bg-slate-100/90 dark:hover:bg-slate-800/80 active:scale-[0.99] transition-all cursor-pointer text-left"
                      >
                        <h2 className="text-xl sm:text-3xl md:text-[32px] lg:text-[34px] font-black text-[#1A3668] dark:text-white leading-tight">
                          {MONTHS[currentMonthDate.getMonth()]} {currentMonthDate.getFullYear()}
                        </h2>
                        <ChevronDown
                          className={`w-5 h-5 sm:w-6 sm:h-6 text-[#607494] dark:text-slate-400 group-hover:text-[#1A3668] dark:group-hover:text-white stroke-[2.6] transition-transform duration-200 ${
                            monthPickerOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      {monthPickerOpen && (
                        <div className="absolute left-0 top-full mt-2 z-40 w-[280px] sm:w-[310px] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700 shadow-xl p-3.5 animate-in fade-in zoom-in-95 duration-150">
                          {/* Year Selector Row */}
                          <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-slate-100 dark:border-slate-800">
                            <button
                              type="button"
                              onClick={() => setMonthPickerYear((y) => y - 1)}
                              className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-[#1A3668] dark:text-white transition-colors cursor-pointer"
                              aria-label="Previous Year"
                            >
                              <ChevronLeft className="w-4 h-4 stroke-[2.5]" />
                            </button>
                            <span className="text-sm sm:text-base font-black text-[#1A3668] dark:text-white tracking-tight">
                              {monthPickerYear}
                            </span>
                            <button
                              type="button"
                              onClick={() => setMonthPickerYear((y) => y + 1)}
                              className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-[#1A3668] dark:text-white transition-colors cursor-pointer"
                              aria-label="Next Year"
                            >
                              <ChevronRight className="w-4 h-4 stroke-[2.5]" />
                            </button>
                          </div>

                          {/* 12-Month Grid */}
                          <div className="grid grid-cols-3 gap-1.5">
                            {SHORT_MONTHS.map((shortLabel, mIdx) => {
                              const isCurrentDisplayed =
                                currentMonthDate.getFullYear() === monthPickerYear &&
                                currentMonthDate.getMonth() === mIdx;
                              const todayDt = parseDateKey(todayDateStr);
                              const isRealTodayMonth =
                                todayDt.getFullYear() === monthPickerYear &&
                                todayDt.getMonth() === mIdx;
                              const eventCount = monthPickerEventCounts[mIdx] || 0;

                              return (
                                <button
                                  key={shortLabel}
                                  type="button"
                                  onClick={() => {
                                    setCurrentMonthDate(new Date(monthPickerYear, mIdx, 1));
                                    if (showWeekOnly) {
                                      const nextKey = isRealTodayMonth
                                        ? todayDateStr
                                        : toDateKey(monthPickerYear, mIdx, 1);
                                      setSelectedDateStr(nextKey);
                                      setSelectedDayActiveEventId(null);
                                    }
                                    setMonthPickerOpen(false);
                                  }}
                                  style={
                                    isCurrentDisplayed
                                      ? { backgroundColor: currentAccent.colorHex }
                                      : undefined
                                  }
                                  className={`relative flex flex-col items-center justify-center py-2 px-1.5 rounded-xl text-xs sm:text-[13px] font-extrabold transition-all cursor-pointer ${
                                    isCurrentDisplayed
                                      ? 'text-white shadow-xs'
                                      : isRealTodayMonth
                                        ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-700 hover:bg-sky-100 dark:hover:bg-sky-900/60'
                                        : 'text-[#1A3668] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                                  }`}
                                >
                                  <span>{shortLabel}</span>
                                  {eventCount > 0 && (
                                    <span
                                      className={`mt-0.5 text-[9.5px] font-bold leading-none ${
                                        isCurrentDisplayed
                                          ? 'text-white/85'
                                          : 'text-slate-400 dark:text-slate-400'
                                      }`}
                                    >
                                      {eventCount} {eventCount === 1 ? 'event' : 'events'}
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>

                          {/* Quick Jump Footer */}
                          <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={handleJumpToToday}
                              className="inline-flex items-center gap-1.5 text-[11px] font-bold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                            >
                              <span className="w-1.5 h-1.5 rounded-full bg-sky-500" />
                              <span>This Month</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setMonthPickerOpen(false)}
                              className="text-[11px] font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                            >
                              Close
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Display Layer Toggles (Events / Purchasing) + Month Navigation */}
                <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap ml-auto">
                  <div
                    className="inline-flex items-center p-1 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 shadow-2xs gap-1"
                    role="group"
                    aria-label="Calendar display toggles"
                  >
                    <button
                      type="button"
                      onClick={handleToggleCalendarEvents}
                      aria-pressed={showCalendarEvents}
                      style={showCalendarEvents ? { backgroundColor: currentAccent.colorHex } : undefined}
                      className={`h-7 sm:h-9 px-2.5 sm:px-3.5 rounded-full text-[11px] sm:text-xs font-extrabold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                        showCalendarEvents
                          ? 'text-white shadow-xs'
                          : 'text-[#607494] dark:text-slate-400 hover:text-[#1A3668] dark:hover:text-white hover:bg-white/70 dark:hover:bg-slate-700/60'
                      }`}
                      title={showCalendarEvents ? 'Hide events on calendar' : 'Show events on calendar'}
                    >
                      <span className="leading-none">📅</span>
                      <span>Events</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleToggleCalendarPurchasing}
                      aria-pressed={showCalendarPurchasing}
                      style={showCalendarPurchasing ? { backgroundColor: currentAccent.colorHex } : undefined}
                      className={`h-7 sm:h-9 px-2.5 sm:px-3.5 rounded-full text-[11px] sm:text-xs font-extrabold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                        showCalendarPurchasing
                          ? 'text-white shadow-xs'
                          : 'text-[#607494] dark:text-slate-400 hover:text-[#1A3668] dark:hover:text-white hover:bg-white/70 dark:hover:bg-slate-700/60'
                      }`}
                      title={showCalendarPurchasing ? 'Hide purchasing timelines on calendar' : 'Show purchasing timelines on calendar'}
                    >
                      <span className="leading-none">🛍️</span>
                      <span>Purchasing</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2 sm:gap-2.5">
                    <button
                      onClick={handlePrevMonth}
                      className="w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-95 transition-all shadow-2xs flex items-center justify-center text-[#1A3668] dark:text-white cursor-pointer"
                      aria-label="Previous Month"
                    >
                      <ChevronLeft className="w-4 h-4 sm:w-6 sm:h-6 stroke-[2.5]" />
                    </button>
                    <button
                      onClick={handleNextMonth}
                      className="w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-95 transition-all shadow-2xs flex items-center justify-center text-[#1A3668] dark:text-white cursor-pointer"
                      aria-label="Next Month"
                    >
                      <ChevronRight className="w-4 h-4 sm:w-6 sm:h-6 stroke-[2.5]" />
                    </button>
                    <button
                      onClick={handleJumpToToday}
                      title={`Jump to Today (${todayDateStr} · ${userLocalTimezone})`}
                      className="h-9 sm:h-11 px-3 sm:px-5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-95 transition-all shadow-2xs text-xs sm:text-sm font-black text-[#1A3668] dark:text-white cursor-pointer inline-flex items-center gap-1.5 sm:gap-2"
                    >
                      <span className="w-2 h-2 rounded-full bg-sky-500 shrink-0" />
                      <span>Today</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Option 3: Compact Purchasing Timelines Strip for Current Month (expanded by default, collapsible) */}
              {showCalendarPurchasing && (() => {
                const visibleWinnerRows = isWinnerFilterSelected ? monthWinnerAnnouncements : [];
                const totalVisibleItems = filteredMonthPurchasingPeriods.length + visibleWinnerRows.length;
                const filterChipConfigs: Array<{
                  key: 'active' | 'upcoming' | 'ending_soon' | 'sold_out' | 'winner';
                  label: string;
                  count: number;
                  activeClasses: string;
                  dotEl: React.ReactNode;
                }> = [
                  {
                    key: 'active',
                    label: 'Active',
                    count: purchasingFilterCounts.active,
                    activeClasses:
                      'bg-emerald-100 dark:bg-emerald-950/90 text-emerald-800 dark:text-emerald-200 border-emerald-400 dark:border-emerald-600 ring-1 ring-emerald-400/40 shadow-2xs',
                    dotEl: <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                  },
                  {
                    key: 'upcoming',
                    label: 'Upcoming',
                    count: purchasingFilterCounts.upcoming,
                    activeClasses:
                      'bg-yellow-100 dark:bg-yellow-950/90 text-yellow-900 dark:text-yellow-200 border-yellow-400 dark:border-yellow-600 ring-1 ring-yellow-400/40 shadow-2xs',
                    dotEl: <span className="w-2 h-2 rounded-full bg-yellow-400 ring-1 ring-yellow-500/40 shrink-0" />
                  },
                  {
                    key: 'ending_soon',
                    label: 'Almost Done',
                    count: purchasingFilterCounts.ending_soon,
                    activeClasses:
                      'bg-orange-100 dark:bg-orange-950/90 text-orange-800 dark:text-orange-200 border-orange-400 dark:border-orange-600 ring-1 ring-orange-400/40 shadow-2xs',
                    dotEl: <span className="w-2 h-2 rounded-full bg-orange-500 shrink-0" />
                  },
                  {
                    key: 'sold_out',
                    label: 'Sold Out',
                    count: purchasingFilterCounts.sold_out,
                    activeClasses:
                      'bg-red-100 dark:bg-red-950/90 text-red-800 dark:text-red-200 border-red-400 dark:border-red-600 ring-1 ring-red-400/40 shadow-2xs',
                    dotEl: <span className="w-2 h-2 rounded-full bg-red-500 shrink-0" />
                  },
                  {
                    key: 'winner',
                    label: 'Winner Announcement',
                    count: purchasingFilterCounts.winner,
                    activeClasses:
                      'bg-amber-100 dark:bg-amber-950/90 text-amber-900 dark:text-amber-200 border-amber-400 dark:border-amber-600 ring-1 ring-amber-400/40 shadow-2xs',
                    dotEl: (
                      <Crown className="w-3 h-3 text-amber-500 fill-amber-400 dark:text-amber-400 dark:fill-amber-400/80 shrink-0" />
                    )
                  }
                ];

                return (
              <div className={`mb-4 sm:mb-5 rounded-2xl bg-gradient-to-r ${currentAccent.boxBg} border ${currentAccent.boxBorder} px-3 py-2.5 sm:px-3.5 sm:py-3 transition-colors`}>
                <div className={`flex items-center justify-between gap-2 flex-wrap ${showPurchasingTimelines && (totalVisibleItems > 0 || hasPurchasingPhaseFilter) ? 'mb-2' : ''}`}>
                  <div className={`flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider ${currentAccent.boxHeading}`}>
                    <ShoppingBag className={`w-3.5 h-3.5 ${currentAccent.boxIcon} shrink-0`} />
                    <span>Purchasing Timelines · {MONTHS[currentMonthDate.getMonth()]}</span>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${currentAccent.boxPill}`}>
                      {hasPurchasingPhaseFilter
                        ? `${totalVisibleItems} shown`
                        : `${monthPurchasingPeriods.length} ${monthPurchasingPeriods.length === 1 ? 'campaign' : 'campaigns'}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowPurchasingTimelines((prev) => !prev)}
                      aria-expanded={showPurchasingTimelines}
                      className="inline-flex items-center gap-1 text-[10.5px] font-bold px-2.5 py-0.5 rounded-full bg-white/85 dark:bg-slate-800/80 hover:bg-white dark:hover:bg-slate-700 text-[#1A3668] dark:text-slate-200 border border-slate-200/90 dark:border-slate-700 shadow-2xs transition-colors cursor-pointer"
                      title={showPurchasingTimelines ? 'Hide purchasing timelines' : 'Show purchasing timelines'}
                    >
                      {showPurchasingTimelines ? (
                        <>
                          <span>Hide</span>
                          <ChevronUp className="w-3 h-3" />
                        </>
                      ) : (
                        <>
                          <span>Show</span>
                          <ChevronDown className="w-3 h-3" />
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Clickable Status Filter Toggles (Active, Upcoming, Almost Done, Sold Out, Winner Announcement) */}
                {showPurchasingTimelines && (
                  <div
                    className="flex items-center gap-1.5 flex-wrap mb-2 text-[10.5px] font-bold"
                    role="group"
                    aria-label="Filter purchasing timelines by status"
                  >
                    {filterChipConfigs.map((chip) => {
                      const isSelected = purchasingPhaseFilters.includes(chip.key);
                      const isDimmed = hasPurchasingPhaseFilter && !isSelected;
                      return (
                        <button
                          key={chip.key}
                          type="button"
                          onClick={() => togglePurchasingPhaseFilter(chip.key)}
                          aria-pressed={isSelected}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border transition-all cursor-pointer active:scale-95 ${
                            isSelected
                              ? chip.activeClasses
                              : isDimmed
                                ? 'bg-white/50 dark:bg-slate-900/40 text-slate-400 dark:text-slate-500 border-slate-200/60 dark:border-slate-700/60 opacity-70 hover:opacity-100 hover:bg-white/90 dark:hover:bg-slate-800'
                                : 'bg-white/80 dark:bg-slate-900/65 text-slate-700 dark:text-slate-200 border-slate-200/80 dark:border-slate-700/80 hover:bg-white dark:hover:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-600'
                          }`}
                          title={
                            isSelected
                              ? `Remove "${chip.label}" filter`
                              : `Filter calendar & timelines to "${chip.label}"`
                          }
                        >
                          {chip.dotEl}
                          <span>{chip.label}</span>
                          {chip.count > 0 && (
                            <span
                              className={`text-[9.5px] font-black px-1 rounded-full leading-tight ${
                                isSelected
                                  ? 'bg-black/10 dark:bg-white/15'
                                  : 'bg-slate-200/75 dark:bg-slate-700/80 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {chip.count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                    {hasPurchasingPhaseFilter && (
                      <button
                        type="button"
                        onClick={() => setPurchasingPhaseFilters([])}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold text-[#1A3668] dark:text-slate-200 bg-white/90 dark:bg-slate-800 hover:bg-white dark:hover:bg-slate-700 border border-slate-200/90 dark:border-slate-700 cursor-pointer transition-colors"
                        title="Clear purchasing status filters and show all"
                      >
                        <X className="w-2.5 h-2.5" />
                        <span>All</span>
                      </button>
                    )}
                  </div>
                )}

                {showPurchasingTimelines && totalVisibleItems > 0 && (
                  <div className="flex flex-col gap-1.5">
                    {filteredMonthPurchasingPeriods.map((ev) => {
                      const phase = getPurchasingTimelinePhase(ev);
                      const rawEvMemberIds = Array.from(new Set(ev.members || []));
                      const orderedEvMembers = [
                        ...settings.members.map((m) => m.id).filter((id) => rawEvMemberIds.includes(id)),
                        ...rawEvMemberIds.filter((id) => !settings.members.some((m) => m.id === id))
                      ].map((id) => getMemberById(id));
                      const mainEventDt = parseDateKey(ev.date);
                      const mainEventShort = `${mainEventDt.getDate()} ${SHORT_MONTHS[mainEventDt.getMonth()]}`;
                      const phaseLabel =
                        phase === 'ending_soon'
                          ? 'Almost Done'
                          : phase === 'active'
                            ? 'Active / Ongoing'
                            : phase === 'upcoming'
                              ? 'Upcoming'
                              : phase === 'sold_out'
                                ? 'Sold Out'
                                : 'Ended';
                      return (
                        <button
                          key={`month-purch-${ev.id}`}
                          type="button"
                          onClick={() => jumpToEventOnCalendar(ev)}
                          className={`w-full text-left flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white/90 dark:bg-slate-900/75 hover:bg-white dark:hover:bg-slate-800 border ${currentAccent.boxItemBorder} shadow-2xs transition-all cursor-pointer group ${
                            phase === 'closed' ? 'opacity-75 hover:opacity-100' : ''
                          }`}
                          title={`${phaseLabel} · Jump to ${ev.title} (${mainEventShort})`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {orderedEvMembers.length > 0 && (
                              <div className="flex items-center -space-x-1.5 shrink-0">
                                {orderedEvMembers.map((memberObj) => (
                                  <span
                                    key={memberObj.id}
                                    style={{ backgroundColor: memberObj.circleBg }}
                                    className="w-5 h-5 rounded-full text-[11px] flex items-center justify-center text-white shrink-0 ring-1.5 ring-white dark:ring-slate-900 shadow-2xs"
                                    title={memberObj.name}
                                  >
                                    <span className="leading-none">{memberObj.emoji}</span>
                                  </span>
                                ))}
                              </div>
                            )}
                            <span
                              title={phaseLabel}
                              className={`w-2 h-2 rounded-full shrink-0 ${
                                phase === 'ending_soon'
                                  ? 'bg-orange-500 animate-pulse'
                                  : phase === 'active'
                                    ? 'bg-emerald-500 animate-pulse'
                                    : phase === 'upcoming'
                                      ? 'bg-yellow-400 ring-1 ring-yellow-500/40'
                                      : phase === 'sold_out'
                                        ? 'bg-red-500'
                                        : 'bg-slate-400 dark:bg-slate-500'
                              }`}
                            />
                            <div className="min-w-0 flex items-center gap-1.5 flex-wrap text-[11px] sm:text-xs">
                              <span className="font-extrabold text-[#1A3668] dark:text-white truncate max-w-[150px] sm:max-w-[210px]">
                                {ev.title}
                              </span>
                              <span className={`text-[10px] font-bold ${currentAccent.boxPill} px-1.5 py-0.5 rounded-md shrink-0`}>
                                {formatPurchasingSchedule(ev, is12Hour)}
                              </span>
                              {phase === 'sold_out' && (
                                <span className="text-[9.5px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-red-100 dark:bg-red-950/80 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800 shrink-0">
                                  Sold Out
                                </span>
                              )}
                            </div>
                          </div>
                          <span className={`text-[10px] font-extrabold ${currentAccent.boxLinkText} group-hover:translate-x-0.5 transition-transform shrink-0 whitespace-nowrap`}>
                            Event {mainEventShort} →
                          </span>
                        </button>
                      );
                    })}

                    {/* Winner Announcement rows when Winner Announcement filter is toggled on */}
                    {visibleWinnerRows.map((ev) => {
                      const wInfo = getWinnerAnnouncementStatusInfo(ev, todayDateStr, nowMs);
                      const rawEvMemberIds = Array.from(new Set(ev.members || []));
                      const orderedEvMembers = [
                        ...settings.members.map((m) => m.id).filter((id) => rawEvMemberIds.includes(id)),
                        ...rawEvMemberIds.filter((id) => !settings.members.some((m) => m.id === id))
                      ].map((id) => getMemberById(id));
                      const mainEventDt = parseDateKey(ev.date);
                      const mainEventShort = `${mainEventDt.getDate()} ${SHORT_MONTHS[mainEventDt.getMonth()]}`;
                      return (
                        <button
                          key={`month-winner-${ev.id}`}
                          type="button"
                          onClick={() => jumpToEventOnCalendar(ev)}
                          className={`w-full text-left flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-amber-50/90 dark:bg-amber-950/35 hover:bg-amber-50 dark:hover:bg-amber-950/55 border border-amber-200/90 dark:border-amber-800/70 shadow-2xs transition-all cursor-pointer group ${
                            wInfo.status === 'past' ? 'opacity-75 hover:opacity-100' : ''
                          }`}
                          title={`Winner Announcement · Jump to ${ev.title} (${mainEventShort})`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {orderedEvMembers.length > 0 && (
                              <div className="flex items-center -space-x-1.5 shrink-0">
                                {orderedEvMembers.map((memberObj) => (
                                  <span
                                    key={memberObj.id}
                                    style={{ backgroundColor: memberObj.circleBg }}
                                    className="w-5 h-5 rounded-full text-[11px] flex items-center justify-center text-white shrink-0 ring-1.5 ring-white dark:ring-slate-900 shadow-2xs"
                                    title={memberObj.name}
                                  >
                                    <span className="leading-none">{memberObj.emoji}</span>
                                  </span>
                                ))}
                              </div>
                            )}
                            <Crown
                              className={`w-3.5 h-3.5 shrink-0 ${
                                wInfo.status === 'today'
                                  ? 'text-amber-500 fill-amber-400 animate-pulse'
                                  : wInfo.status === 'upcoming'
                                    ? 'text-amber-500 fill-amber-400'
                                    : 'text-slate-400 fill-slate-300 dark:text-slate-500'
                              }`}
                            />
                            <div className="min-w-0 flex items-center gap-1.5 flex-wrap text-[11px] sm:text-xs">
                              <span className="font-extrabold text-[#1A3668] dark:text-white truncate max-w-[150px] sm:max-w-[210px]">
                                {ev.title}
                              </span>
                              <span className="text-[10px] font-bold bg-amber-100/90 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200 px-1.5 py-0.5 rounded-md shrink-0">
                                👑 {formatWinnerAnnouncementSchedule(ev, is12Hour)}
                              </span>
                            </div>
                          </div>
                          <span className={`text-[10px] font-extrabold ${currentAccent.boxLinkText} group-hover:translate-x-0.5 transition-transform shrink-0 whitespace-nowrap`}>
                            Event {mainEventShort} →
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {showPurchasingTimelines && hasPurchasingPhaseFilter && totalVisibleItems === 0 && (
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-700/70 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <span>No matching purchasing campaigns or winner announcements in {MONTHS[currentMonthDate.getMonth()]}.</span>
                    <button
                      type="button"
                      onClick={() => setPurchasingPhaseFilters([])}
                      className={`font-extrabold ${currentAccent.boxLinkText} hover:underline shrink-0 cursor-pointer`}
                    >
                      Show All
                    </button>
                  </div>
                )}
              </div>
                );
              })()}

              {/* Bordered Calendar Grid (Horizontal row borders only, no vertical lines) */}
              <div className="rounded-2xl sm:rounded-3xl border border-slate-200/90 dark:border-slate-700/80 overflow-hidden bg-white/80 dark:bg-slate-900/40 shadow-2xs">
                {/* Weekdays Grid */}
                <div className="grid grid-cols-7 border-b border-slate-200/90 dark:border-slate-700/80 bg-slate-50/90 dark:bg-slate-800/60 text-center text-[11px] sm:text-sm md:text-base font-black text-[#526586] dark:text-slate-400">
                  {WEEKDAYS.map((d) => (
                    <div key={d} className="py-2 sm:py-2.5 uppercase tracking-wider">
                      {d}
                    </div>
                  ))}
                </div>

                {/* Days Grid */}
                <div className="flex flex-col divide-y divide-slate-200/80 dark:divide-slate-700/70">
                  {displayedWeeks.map((week, wIdx) => (
                    <div key={wIdx} className="grid grid-cols-7 items-stretch">
                      {week.map((cell, cIdx) => {
                        if (!cell) {
                          return (
                            <div
                              key={`empty-${cIdx}`}
                              className="min-h-[66px] sm:min-h-[88px] md:min-h-[98px] lg:min-h-[104px] bg-slate-50/60 dark:bg-slate-900/60"
                            />
                          );
                        }

                      const isSelected = cell.dateStr === selectedDateStr;
                      const isToday = cell.dateStr === todayDateStr;
                      const dayEvents = showCalendarEvents ? (eventsByDate[cell.dateStr] || []) : [];
                      const purchasingDay = showCalendarPurchasing ? filteredPurchasingByDate[cell.dateStr] : undefined;
                      const hasPurchasingStart = Boolean(purchasingDay && purchasingDay.starts.length > 0);
                      const hasPurchasingEnd = Boolean(purchasingDay && purchasingDay.ends.length > 0);
                      const hasPurchasingActive = Boolean(purchasingDay && purchasingDay.active.length > 0);
                      const isSingleDayPurchasing =
                        hasPurchasingStart &&
                        hasPurchasingEnd &&
                        purchasingDay!.starts.every((ev) => (ev.purchasingEndDate || ev.purchasingStartDate) === cell.dateStr);

                      const milestoneEvents = [
                        ...(purchasingDay?.starts || []),
                        ...(purchasingDay?.ends || [])
                      ];
                      const milestonePhases = milestoneEvents.map((ev) => getPurchasingTimelinePhase(ev));
                      const milestoneDotPhase: 'ending_soon' | 'active' | 'upcoming' | 'sold_out' | null =
                        milestonePhases.includes('ending_soon')
                          ? 'ending_soon'
                          : milestonePhases.includes('active')
                            ? 'active'
                            : milestonePhases.includes('upcoming')
                              ? 'upcoming'
                              : milestonePhases.includes('sold_out')
                                ? 'sold_out'
                                : null;

                      // Show member-colored underline tracks for ALL purchasing timelines covering this date
                      // (including start/end/single-day dates, sold-out campaigns, and past months).
                      // Sorted consistently by start date so overlapping timelines keep the same vertical lane across days.
                      const visiblePurchasingLines = [...(purchasingDay?.active || [])].sort(
                        (a, b) =>
                          (a.purchasingStartDate || '').localeCompare(b.purchasingStartDate || '') ||
                          a.id.localeCompare(b.id)
                      );
                      const getEventUnderlineStyle = (ev: ScheduleEvent): React.CSSProperties => {
                        const rawIds = Array.from(new Set(ev.members || []));
                        const orderedIds = [
                          ...settings.members.map((m) => m.id).filter((id) => rawIds.includes(id)),
                          ...rawIds.filter((id) => !settings.members.some((m) => m.id === id))
                        ];
                        const colors = orderedIds.map((mId) => getMemberById(mId).circleBg);
                        if (colors.length > 1) {
                          return { background: `linear-gradient(90deg, ${colors.join(', ')})` };
                        }
                        if (colors.length === 1) {
                          return { backgroundColor: colors[0] };
                        }
                        return { backgroundColor: currentAccent.colorHex };
                      };

                      const dayWinnerAnnouncements =
                        showCalendarPurchasing && showWinnerIndicators
                          ? (winnerAnnouncementsByDate[cell.dateStr] || []).filter(
                              (ev) => ev.date !== cell.dateStr || isWinnerFilterSelected
                            )
                          : [];
                      const hasWinnerAnnouncementOnDay = dayWinnerAnnouncements.length > 0;
                      const winnerDayStatuses = dayWinnerAnnouncements.map(
                        (ev) => getWinnerAnnouncementStatusInfo(ev, todayDateStr, nowMs).status
                      );
                      const winnerDayPhase: 'today' | 'upcoming' | 'past' | null =
                        winnerDayStatuses.includes('today')
                          ? 'today'
                          : winnerDayStatuses.includes('upcoming')
                            ? 'upcoming'
                            : winnerDayStatuses.includes('past')
                              ? 'past'
                              : null;

                      const cellYear = parseDateKey(cell.dateStr).getFullYear();
                      const birthdayEventsOnDay = dayEvents.filter(
                        (ev) => isEffectiveRecurringYearly(ev) && getEffectiveRecurrenceType(ev) === 'birthday'
                      );
                      const anniversaryEventsOnDay = dayEvents.filter(
                        (ev) => isEffectiveRecurringYearly(ev) && getEffectiveRecurrenceType(ev) === 'anniversary'
                      );
                      const yearlyRecurringEventsOnDay = dayEvents.filter(
                        (ev) => isEffectiveRecurringYearly(ev) && getEffectiveRecurrenceType(ev) === 'yearly'
                      );
                      const hasBirthdayOnDay = birthdayEventsOnDay.length > 0;
                      const hasAnniversaryOnDay = anniversaryEventsOnDay.length > 0;
                      const hasYearlyRecurringOnDay = yearlyRecurringEventsOnDay.length > 0;

                      const tooltipLines: string[] = [];
                      birthdayEventsOnDay.forEach((ev) => {
                        const dr = resolveDynamicRecurringDisplay(ev, cellYear);
                        tooltipLines.push(
                          `🎂 Birthday: ${dr.displayTitle}${dr.milestoneBadge ? ` (${dr.milestoneBadge})` : ''}`
                        );
                      });
                      anniversaryEventsOnDay.forEach((ev) => {
                        const dr = resolveDynamicRecurringDisplay(ev, cellYear);
                        tooltipLines.push(
                          `❤️ Anniversary: ${dr.displayTitle}${dr.milestoneBadge ? ` (${dr.milestoneBadge})` : ''}`
                        );
                      });
                      yearlyRecurringEventsOnDay.forEach((ev) => {
                        const dr = resolveDynamicRecurringDisplay(ev, cellYear);
                        tooltipLines.push(
                          `🔁 Yearly: ${dr.displayTitle}${dr.milestoneBadge ? ` (${dr.milestoneBadge})` : ''}`
                        );
                      });
                      if (hasPurchasingActive) {
                        purchasingDay!.active.forEach((ev) => {
                          tooltipLines.push(`🛍️ ${ev.title} (${formatPurchasingSchedule(ev, is12Hour)})`);
                        });
                      }
                      if (hasWinnerAnnouncementOnDay) {
                        dayWinnerAnnouncements.forEach((ev) => {
                          tooltipLines.push(
                            `👑 Winner Announcement: ${ev.title} (${formatWinnerAnnouncementSchedule(ev, is12Hour)})`
                          );
                        });
                      }
                      const cellTooltip = tooltipLines.length > 0 ? tooltipLines.join('\n') : undefined;

                      const dayMemberIds = Array.from(
                        new Set(dayEvents.flatMap((e) => e.members || []))
                      ).filter((id) => activeMemberIds.includes(id));

                      const multiDayEvents = dayEvents.filter((e) => e.endDate && e.endDate > e.date);
                      const hasMultiDay = multiDayEvents.length > 0;
                      const rawMultiDayMemberIds = Array.from(
                        new Set(multiDayEvents.flatMap((e) => e.members || []))
                      );
                      const orderedMultiDayMemberIds = [
                        ...settings.members.map((m) => m.id).filter((id) => rawMultiDayMemberIds.includes(id)),
                        ...rawMultiDayMemberIds.filter((id) => !settings.members.some((m) => m.id === id))
                      ];
                      const multiDayMemberColors = orderedMultiDayMemberIds.map(
                        (mId) => getMemberById(mId).circleBg
                      );
                      const multiDayBarStyle: React.CSSProperties =
                        multiDayMemberColors.length > 1
                          ? { background: `linear-gradient(90deg, ${multiDayMemberColors.join(', ')})` }
                          : multiDayMemberColors.length === 1
                            ? { backgroundColor: multiDayMemberColors[0] }
                            : { backgroundColor: currentAccent.colorHex };

                      const cellBorderClass =
                        hasBirthdayOnDay && hasAnniversaryOnDay
                          ? 'border-2 border-amber-400 dark:border-amber-400 ring-1 ring-red-400/75 bg-gradient-to-br from-amber-50/90 via-rose-50/75 to-red-50/85 dark:from-amber-950/45 dark:via-rose-950/35 dark:to-red-950/40 shadow-xs'
                          : hasBirthdayOnDay
                            ? 'border-2 border-amber-400 dark:border-amber-400 bg-gradient-to-b from-amber-50/90 via-yellow-50/55 to-amber-50/70 dark:from-amber-950/45 dark:via-yellow-950/25 dark:to-amber-950/35 shadow-[0_0_0_1px_rgba(251,191,36,0.28)] hover:from-amber-100/80 dark:hover:from-amber-900/50'
                            : hasAnniversaryOnDay
                              ? 'border-2 border-red-500 dark:border-rose-500 bg-gradient-to-b from-rose-50/90 via-red-50/50 to-rose-50/70 dark:from-rose-950/45 dark:via-red-950/25 dark:to-rose-950/35 shadow-[0_0_0_1px_rgba(239,68,68,0.22)] hover:from-rose-100/80 dark:hover:from-rose-900/50'
                              : isToday
                                ? 'bg-[#E0F2FE] dark:bg-sky-950/70 border-2 border-sky-300 dark:border-sky-600 shadow-xs'
                                : hasYearlyRecurringOnDay
                                  ? 'border-2 border-indigo-300/90 dark:border-indigo-500/70 bg-indigo-50/45 dark:bg-indigo-950/30 hover:bg-indigo-50/80 dark:hover:bg-indigo-950/45'
                                  : 'hover:bg-slate-50 dark:hover:bg-slate-800/40 border-2 border-transparent';

                      return (
                        <div key={cell.dateStr} className="p-0.5 sm:p-1 flex items-stretch">
                          <button
                            title={cellTooltip}
                            onClick={() => {
                              setSelectedDateStr(cell.dateStr);
                              setSelectedDayActiveEventId(null);
                            }}
                            className={`w-full flex flex-col items-center justify-start pt-0.5 pb-1.5 sm:pt-1 sm:pb-2 px-0.5 sm:px-1 group cursor-pointer focus:outline-none min-h-[64px] sm:min-h-[84px] md:min-h-[94px] lg:min-h-[100px] rounded-lg sm:rounded-xl transition-all relative ${cellBorderClass}`}
                          >
                          {/* Top-left corner symbols for Recurring Special Dates: Cake (Birthday) / Hearts (Anniversary) / Yearly Repeat */}
                          {(hasBirthdayOnDay || hasAnniversaryOnDay || hasYearlyRecurringOnDay) && (
                            <div className="absolute top-0.5 left-0.5 sm:top-1 sm:left-1 inline-flex items-center gap-0.5 pointer-events-none">
                              {hasBirthdayOnDay && (
                                <span
                                  title={birthdayEventsOnDay
                                    .map((ev) => {
                                      const dr = resolveDynamicRecurringDisplay(ev, cellYear);
                                      return `🎂 ${dr.displayTitle}${dr.milestoneBadge ? ` (${dr.milestoneBadge})` : ''}`;
                                    })
                                    .join(' · ')}
                                  className="text-[11px] sm:text-sm leading-none select-none drop-shadow-2xs"
                                >
                                  🎂
                                </span>
                              )}
                              {hasAnniversaryOnDay && (
                                <span
                                  title={anniversaryEventsOnDay
                                    .map((ev) => {
                                      const dr = resolveDynamicRecurringDisplay(ev, cellYear);
                                      return `❤️ ${dr.displayTitle}${dr.milestoneBadge ? ` (${dr.milestoneBadge})` : ''}`;
                                    })
                                    .join(' · ')}
                                  className="inline-flex items-center -space-x-1 select-none drop-shadow-2xs"
                                >
                                  <Heart className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-red-500 fill-red-500 dark:text-rose-400 dark:fill-rose-400" />
                                  <Heart className="w-2 h-2 sm:w-2.5 sm:h-2.5 text-rose-400 fill-rose-400 dark:text-rose-300 dark:fill-rose-300 -mt-1.5" />
                                </span>
                              )}
                              {!hasBirthdayOnDay && !hasAnniversaryOnDay && hasYearlyRecurringOnDay && (
                                <span
                                  title={yearlyRecurringEventsOnDay
                                    .map((ev) => {
                                      const dr = resolveDynamicRecurringDisplay(ev, cellYear);
                                      return `🔁 ${dr.displayTitle}${dr.milestoneBadge ? ` (${dr.milestoneBadge})` : ''}`;
                                    })
                                    .join(' · ')}
                                  className="inline-flex items-center justify-center"
                                >
                                  <RefreshCw className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-indigo-500 dark:text-indigo-400" />
                                </span>
                              )}
                            </div>
                          )}

                          {/* Live status corner indicator(s) for purchasing milestones & winner announcements */}
                          {(((hasPurchasingStart || hasPurchasingEnd) && milestoneDotPhase) ||
                            (hasWinnerAnnouncementOnDay &&
                              (isWinnerFilterSelected || winnerDayPhase === 'today' || winnerDayPhase === 'upcoming'))) && (
                            <div className="absolute top-0.5 right-0.5 sm:top-1 sm:right-1 inline-flex items-center gap-0.5">
                              {hasWinnerAnnouncementOnDay &&
                                (isWinnerFilterSelected || winnerDayPhase === 'today' || winnerDayPhase === 'upcoming') && (
                                <span
                                  title={
                                    winnerDayPhase === 'today'
                                      ? 'Winner Announcement Today'
                                      : winnerDayPhase === 'upcoming'
                                        ? 'Upcoming Winner Announcement'
                                        : 'Past Winner Announcement'
                                  }
                                  className={`inline-flex items-center justify-center ${
                                    winnerDayPhase === 'today' ? 'animate-pulse' : ''
                                  }`}
                                >
                                  <Crown
                                    className={`w-3 h-3 sm:w-3.5 sm:h-3.5 drop-shadow-2xs ${
                                      winnerDayPhase === 'past'
                                        ? 'text-slate-400 fill-slate-300 dark:text-slate-500 dark:fill-slate-600'
                                        : 'text-amber-500 fill-amber-400 dark:text-amber-400 dark:fill-amber-400/80'
                                    }`}
                                  />
                                </span>
                              )}
                              {(hasPurchasingStart || hasPurchasingEnd) && milestoneDotPhase && (
                                <span
                                  title={
                                    milestoneDotPhase === 'ending_soon'
                                      ? 'Almost Done'
                                      : milestoneDotPhase === 'active'
                                        ? 'Active / Ongoing'
                                        : milestoneDotPhase === 'sold_out'
                                          ? 'Sold Out'
                                          : 'Upcoming'
                                  }
                                  className={`w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full ${
                                    milestoneDotPhase === 'ending_soon'
                                      ? 'bg-orange-500 dark:bg-orange-400 animate-pulse'
                                      : milestoneDotPhase === 'active'
                                        ? 'bg-emerald-500 dark:bg-emerald-400'
                                        : milestoneDotPhase === 'sold_out'
                                          ? 'bg-red-500 dark:bg-red-400'
                                          : 'bg-yellow-400 dark:bg-yellow-400 ring-1 ring-yellow-500/40'
                                  }`}
                                />
                              )}
                            </div>
                          )}

                          {/* Today Micro Label */}
                          {isToday && (
                            <span className="text-[7.5px] sm:text-[8px] font-black uppercase tracking-wider text-sky-700 dark:text-sky-300 -mt-0.5 mb-0.5">
                              TODAY
                            </span>
                          )}

                          {/* Day Number Badge */}
                          <div
                            style={isSelected ? { backgroundColor: currentAccent.colorHex } : {}}
                            className={`w-8 h-8 sm:w-11 sm:h-11 md:w-12 md:h-12 lg:w-13 lg:h-13 rounded-full flex items-center justify-center text-xs sm:text-base md:text-lg transition-all ${
                              isSelected
                                ? 'text-white font-black shadow-lg scale-105 ring-2 sm:ring-3 ring-purple-400/40'
                                : isToday
                                  ? 'bg-sky-500 dark:bg-sky-600 text-white font-black shadow-xs ring-2 ring-sky-300 dark:ring-sky-500'
                                  : 'text-[#1A3668] dark:text-slate-300 font-extrabold group-hover:bg-slate-100 dark:group-hover:bg-slate-800'
                            }`}
                          >
                            {cell.day}
                          </div>

                          {dayMemberIds.length > 0 && (
                            <div className="flex items-center justify-center -space-x-1 sm:-space-x-1.5 mt-0.5 sm:mt-1.5">
                              {dayMemberIds.slice(0, 3).map((mId) => {
                                const m = getMemberById(mId);
                                return (
                                  <span
                                    key={mId}
                                    style={{ backgroundColor: m.circleBg }}
                                    className="w-5 h-5 sm:w-7 sm:h-7 md:w-7.5 md:h-7.5 lg:w-8 lg:h-8 rounded-full text-[10px] sm:text-sm md:text-base flex items-center justify-center text-white ring-1.5 sm:ring-2 ring-white dark:ring-slate-900 shadow-xs select-none transition-transform group-hover:scale-110"
                                    title={m.name}
                                  >
                                    <span className="leading-none">{m.emoji}</span>
                                  </span>
                                );
                              })}
                            </div>
                          )}

                          {hasMultiDay && (
                            <span
                              style={multiDayBarStyle}
                              className="w-4 sm:w-7 h-1 sm:h-2 rounded-full mt-1 opacity-90"
                              title="Multi-day event spans this date"
                            />
                          )}

                          {/* Bottom-anchored Purchasing Start/End micro-pills + per-campaign stacked member-colored underlines */}
                          {(hasPurchasingStart ||
                            hasPurchasingEnd ||
                            visiblePurchasingLines.length > 0) && (
                            <div className="mt-auto pt-1.5 w-full flex flex-col items-center justify-end gap-[3px]">
                              {(hasPurchasingStart || hasPurchasingEnd) && (
                                <span
                                  className={`inline-flex items-center gap-0.5 px-1 sm:px-1.5 py-0.5 rounded-full text-[8px] sm:text-[9px] font-black leading-none tracking-tight border max-w-full truncate ${
                                    !milestoneDotPhase
                                      ? 'bg-slate-100/90 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                                      : milestoneDotPhase === 'sold_out'
                                        ? 'bg-red-100/95 dark:bg-red-950/90 text-red-800 dark:text-red-200 border-red-300/80 dark:border-red-700'
                                        : milestoneDotPhase === 'ending_soon' || (hasPurchasingEnd && !hasPurchasingStart)
                                          ? 'bg-orange-100/95 dark:bg-orange-950/90 text-orange-800 dark:text-orange-200 border-orange-300/80 dark:border-orange-700'
                                          : milestoneDotPhase === 'active'
                                            ? 'bg-emerald-100/95 dark:bg-emerald-950/90 text-emerald-900 dark:text-emerald-200 border-emerald-300/80 dark:border-emerald-700'
                                            : 'bg-yellow-100/95 dark:bg-yellow-950/90 text-yellow-900 dark:text-yellow-200 border-yellow-300/90 dark:border-yellow-700'
                                  }`}
                                >
                                  <span>🛍️</span>
                                  <span>
                                    {milestoneDotPhase === 'sold_out'
                                      ? 'Sold Out'
                                      : isSingleDayPurchasing
                                        ? 'Buy'
                                        : hasPurchasingStart && hasPurchasingEnd
                                          ? 'Start/End'
                                          : hasPurchasingStart
                                            ? 'Starts'
                                            : 'Ends'}
                                  </span>
                                </span>
                              )}

                              {visiblePurchasingLines.slice(0, 6).map((pEv) => {
                                const linePhase = getPurchasingTimelinePhase(pEv);
                                const isMutedLine = linePhase === 'closed';
                                return (
                                  <span
                                    key={`purch-line-${cell.dateStr}-${pEv.id}`}
                                    style={getEventUnderlineStyle(pEv)}
                                    className={`w-7 sm:w-10 md:w-11 h-[3px] sm:h-[3.5px] rounded-full ${
                                      isMutedLine ? 'opacity-50' : 'opacity-95'
                                    }`}
                                    title={`🛍️ ${pEv.title} (${formatPurchasingSchedule(pEv, is12Hour)})${linePhase === 'sold_out' ? ' · Sold Out' : linePhase === 'closed' ? ' · Ended' : ''}`}
                                  />
                                );
                              })}
                            </div>
                          )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ))}
                </div>
              </div>

              {/* Special Recurring Dates Legend */}
              {showCalendarEvents && (
                <div className="mt-5 md:mt-6 flex items-center justify-center gap-3 sm:gap-4 flex-wrap text-[10.5px] sm:text-xs font-bold text-slate-600 dark:text-slate-300">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border-2 border-amber-400 bg-amber-50/80 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200">
                    <span className="leading-none">🎂</span>
                    <span>Birthday</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border-2 border-red-500 bg-rose-50/80 dark:bg-rose-950/40 text-red-800 dark:text-rose-200">
                    <span className="inline-flex items-center -space-x-1">
                      <Heart className="w-3 h-3 text-red-500 fill-red-500 dark:text-rose-400 dark:fill-rose-400" />
                      <Heart className="w-2 h-2 text-rose-400 fill-rose-400 dark:text-rose-300 dark:fill-rose-300 -mt-1" />
                    </span>
                    <span>Anniversary</span>
                  </span>
                </div>
              )}

              {/* Week Toggle */}
              <div className="border-t border-slate-100 dark:border-slate-800 mt-4 pt-4 pb-1 flex justify-center">
                <button
                  onClick={() => setShowWeekOnly(!showWeekOnly)}
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-[#1A3668] dark:text-purple-300 hover:text-purple-700 py-1 px-4 rounded-full transition-colors cursor-pointer"
                >
                  {showWeekOnly ? (
                    <>
                      <ChevronDown className="w-4 h-4 stroke-[2.5]" />
                      <span>Show full month</span>
                    </>
                  ) : (
                    <>
                      <ChevronUp className="w-4 h-4 stroke-[2.5]" />
                      <span>Show week only</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Selected Day Schedule (Exactly 50% on desktop, full width on tablet/mobile) */}
          <div className="w-full min-w-0 flex flex-col order-2 self-start">
            <div className="flex flex-col flex-1">
              {/* Selected Day Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1 mb-4">
                <div className="flex items-center gap-2.5">
                  <h2 className="text-xl sm:text-2xl font-bold text-[#1A3668] dark:text-white">
                    {formattedSelectedDate}
                  </h2>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-purple-100 dark:bg-purple-950 text-purple-800 dark:text-purple-300">
                    {showCalendarEvents
                      ? selectedDayEvents.length === 0
                        ? 'No events'
                        : `${selectedDayEvents.length} ${
                            selectedDayEvents.length === 1 ? 'event scheduled' : 'events scheduled'
                          }`
                      : selectedDayPurchasingEvents.length + selectedDayWinnerEvents.length === 0
                        ? 'No purchasing'
                        : `${selectedDayPurchasingEvents.length + selectedDayWinnerEvents.length} ${
                            selectedDayPurchasingEvents.length + selectedDayWinnerEvents.length === 1
                              ? 'purchasing update'
                              : 'purchasing updates'
                          }`}
                  </span>
                </div>

                {canEditEvents && (
                  <button
                    onClick={() => openAddEventModal(selectedDateStr)}
                    style={{ backgroundColor: currentAccent.colorHex }}
                    className="text-xs font-bold text-white px-3.5 py-2 rounded-full shadow-xs transition-opacity cursor-pointer flex items-center gap-1.5 self-start sm:self-auto hover:opacity-90"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Event</span>
                  </button>
                )}
              </div>

              {/* Event switcher tabs if day has multiple events */}
              {showCalendarEvents && selectedDayEvents.length > 1 && (
                <div className="flex items-center gap-2 flex-wrap mb-3.5">
                  <button
                    onClick={() => setSelectedDayActiveEventId(null)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all shrink-0 cursor-pointer border ${
                      !selectedDayActiveEventId
                        ? 'bg-[#1A3668] text-white border-[#1A3668] dark:bg-purple-600 dark:border-purple-600 shadow-xs'
                        : 'bg-white dark:bg-slate-800 text-[#526586] dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    All Events ({selectedDayEvents.length})
                  </button>
                  {selectedDayEvents.map((evItem) => {
                    const firstMember = evItem.members && evItem.members[0] ? getMemberById(evItem.members[0]) : null;
                    const pillDynamic = resolveDynamicRecurringDisplay(
                      evItem,
                      parseDateKey(selectedDateStr).getFullYear()
                    );
                    return (
                      <button
                        key={evItem.id}
                        onClick={() => setSelectedDayActiveEventId(evItem.id)}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all shrink-0 cursor-pointer border ${
                          selectedDayActiveEventId === evItem.id
                            ? 'bg-[#1A3668] text-white border-[#1A3668] dark:bg-purple-600 dark:border-purple-600 shadow-xs'
                            : 'bg-white dark:bg-slate-800 text-[#526586] dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                      >
                        {firstMember && <span className="leading-none">{firstMember.emoji}</span>}
                        <span>{formatEventTime(evItem, is12Hour) || 'TBA'}</span>
                        <span>·</span>
                        <span className="max-w-[140px] truncate">{pillDynamic.displayTitle}</span>
                        {evItem.members && evItem.members.length === 1 && firstMember && (
                          <span className="text-[10px] opacity-85 font-semibold">({firstMember.name})</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Active Purchasing Period Banner for Selected Day (if any purchasing window covers this date) */}
              {showCalendarPurchasing && selectedDayPurchasingEvents.length > 0 && (
                <div className="mb-4 flex flex-col gap-2.5">
                  {selectedDayPurchasingEvents.map((ev) => {
                    const pInfo = getPurchasingStatusInfo(ev, todayDateStr, nowMs);
                    const phase = getPurchasingTimelinePhase(ev);
                    const storeLinks = getEventPurchasingLinks(ev);
                    const isStart = ev.purchasingStartDate === selectedDateStr;
                    const isEnd = (ev.purchasingEndDate || ev.purchasingStartDate) === selectedDateStr;
                    const mainDt = parseDateKey(ev.date);
                    const mainDateShort = `${mainDt.getDate()} ${SHORT_MONTHS[mainDt.getMonth()]}`;
                    const isEventOnSelectedDay = selectedDayEvents.some((e) => e.id === ev.id);
                    return (
                      <div
                        key={`sel-purch-${ev.id}`}
                        className={`rounded-2xl bg-gradient-to-br ${currentAccent.boxCardBg} border ${currentAccent.boxCardBorder} p-3.5 sm:p-4 shadow-2xs transition-colors`}
                      >
                        <div className="flex items-start justify-between gap-2 flex-wrap mb-1.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                                pInfo.status === 'sold_out'
                                  ? 'bg-red-100 dark:bg-red-950/80 text-red-700 dark:text-red-300 border-red-300 dark:border-red-700'
                                  : phase === 'ending_soon'
                                    ? 'bg-orange-100 dark:bg-orange-950/80 text-orange-800 dark:text-orange-300 border-orange-300 dark:border-orange-700'
                                    : phase === 'active'
                                      ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700'
                                      : phase === 'upcoming'
                                        ? 'bg-yellow-100 dark:bg-yellow-950/80 text-yellow-900 dark:text-yellow-300 border-yellow-300 dark:border-yellow-700'
                                        : `${pInfo.badgeBg} ${pInfo.badgeText} ${pInfo.badgeBorder}`
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  pInfo.status === 'sold_out'
                                    ? 'bg-red-500'
                                    : phase === 'ending_soon'
                                      ? 'bg-orange-500 animate-pulse'
                                      : phase === 'active'
                                        ? 'bg-emerald-500 animate-pulse'
                                        : phase === 'upcoming'
                                          ? 'bg-yellow-400 ring-1 ring-yellow-500/40'
                                          : 'bg-slate-400'
                                }`}
                              />
                              <span>
                                {pInfo.status === 'sold_out'
                                  ? 'Sold Out'
                                  : phase === 'closed'
                                    ? 'Purchasing Closed'
                                    : phase === 'ending_soon'
                                      ? 'Almost Done · Available'
                                      : isStart && !isEnd
                                        ? phase === 'active'
                                          ? 'Purchasing Starts Today · Available'
                                          : 'Purchasing Starts Today'
                                        : isEnd && !isStart
                                          ? 'Purchasing Ends Today · Available'
                                          : pInfo.statusLabel}
                              </span>
                            </span>
                            <span className={`text-[11px] font-bold ${currentAccent.boxHeading} inline-flex items-center gap-1`}>
                              <Clock className={`w-3 h-3 ${currentAccent.boxIcon}`} />
                              <span>{formatPurchasingSchedule(ev, is12Hour)}</span>
                            </span>
                          </div>
                          {!isEventOnSelectedDay && (
                            <button
                              type="button"
                              onClick={() => jumpToEventOnCalendar(ev)}
                              style={{ backgroundColor: currentAccent.colorHex }}
                              className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-extrabold hover:opacity-90 text-white shadow-2xs transition-opacity cursor-pointer shrink-0"
                            >
                              <span>View Event ({mainDateShort}) →</span>
                            </button>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <p className="text-xs sm:text-sm font-extrabold text-[#1A3668] dark:text-white">
                            🛍️ {ev.title}
                          </p>
                          {storeLinks.length > 0 && (
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {storeLinks.map((storeLink, sIdx) => {
                                const iconKey = resolveOfficialPlatformKey(storeLink.label, storeLink.url);
                                if (!storeLink.url) {
                                  return (
                                    <span
                                      key={`sel-instore-${storeLink.label}-${sIdx}`}
                                      title={storeLink.note ? `${storeLink.label} · ${storeLink.note}` : storeLink.label}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-white/95 dark:bg-slate-800 text-[#1A3668] dark:text-slate-100 border border-slate-200/90 dark:border-slate-700 shadow-2xs"
                                    >
                                      <SocialPlatformIcon
                                        platform={iconKey !== 'web' ? storeLink.label : 'shop'}
                                        url=""
                                        className="w-3.5 h-3.5 shrink-0 rounded-[4px]"
                                      />
                                      <span>{storeLink.label}</span>
                                    </span>
                                  );
                                }
                                return (
                                  <a
                                    key={`sel-store-${storeLink.url}-${sIdx}`}
                                    href={storeLink.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    style={pInfo.status === 'closed' ? undefined : { backgroundColor: currentAccent.colorHex }}
                                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold text-white shadow-2xs transition-opacity cursor-pointer ${
                                      pInfo.status === 'closed'
                                        ? 'bg-slate-600 hover:bg-slate-700'
                                        : 'hover:opacity-90'
                                    }`}
                                  >
                                    {iconKey !== 'web' && (
                                      <SocialPlatformIcon platform={storeLink.label} url={storeLink.url} className="w-3.5 h-3.5 shrink-0 rounded-[4px]" />
                                    )}
                                    <span>{formatPurchasingLinkButtonLabel(storeLink, storeLinks.length, pInfo.status === 'closed')}</span>
                                    <ExternalLink className="w-3 h-3 shrink-0" />
                                  </a>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Winner Announcement Banner for Selected Day (clicks jump straight to the main event details) */}
              {showCalendarPurchasing && selectedDayWinnerEvents.length > 0 && (
                <div className="mb-4 flex flex-col gap-2.5">
                  {selectedDayWinnerEvents.map((ev) => {
                    const wInfo = getWinnerAnnouncementStatusInfo(ev, todayDateStr, nowMs);
                    const mainDt = parseDateKey(ev.date);
                    const mainDateShort = `${mainDt.getDate()} ${SHORT_MONTHS[mainDt.getMonth()]}`;
                    return (
                      <div
                        key={`sel-winner-${ev.id}`}
                        role="button"
                        tabIndex={0}
                        onClick={() => jumpToEventOnCalendar(ev)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            jumpToEventOnCalendar(ev);
                          }
                        }}
                        className={`rounded-2xl bg-gradient-to-br ${currentAccent.boxCardBg} border ${currentAccent.boxCardBorder} p-3.5 sm:p-4 shadow-2xs hover:shadow-md transition-all cursor-pointer group`}
                      >
                        <div className="flex items-start justify-between gap-2 flex-wrap mb-1.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                                wInfo.status === 'today'
                                  ? 'bg-fuchsia-100 dark:bg-fuchsia-950/80 text-fuchsia-800 dark:text-fuchsia-300 border-fuchsia-300 dark:border-fuchsia-700'
                                  : wInfo.status === 'upcoming'
                                    ? 'bg-amber-100 dark:bg-amber-950/80 text-amber-900 dark:text-amber-300 border-amber-300 dark:border-amber-700'
                                    : `${wInfo.badgeBg} ${wInfo.badgeText} ${wInfo.badgeBorder}`
                              }`}
                            >
                              <Crown
                                className={`w-3 h-3 shrink-0 ${
                                  wInfo.status === 'today'
                                    ? 'text-fuchsia-600 fill-fuchsia-400 dark:text-fuchsia-300 animate-pulse'
                                    : wInfo.status === 'upcoming'
                                      ? 'text-amber-600 fill-amber-400 dark:text-amber-300'
                                      : 'text-slate-400 fill-slate-300 dark:text-slate-500'
                                }`}
                              />
                              <span>
                                {wInfo.status === 'today'
                                  ? 'Winner Announcement · Today!'
                                  : wInfo.status === 'past'
                                    ? 'Winners Announced'
                                    : 'Winner Announcement'}
                              </span>
                            </span>
                            <span className={`text-[11px] font-bold ${currentAccent.boxHeading} inline-flex items-center gap-1`}>
                              <Clock className={`w-3 h-3 ${currentAccent.boxIcon}`} />
                              <span>{formatWinnerAnnouncementSchedule(ev, is12Hour)}</span>
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              jumpToEventOnCalendar(ev);
                            }}
                            style={{ backgroundColor: currentAccent.colorHex }}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-extrabold hover:opacity-90 text-white shadow-2xs transition-opacity cursor-pointer shrink-0 group-hover:translate-x-0.5"
                          >
                            <span>View Event ({mainDateShort}) →</span>
                          </button>
                        </div>

                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-extrabold text-[#1A3668] dark:text-white">
                              👑 {ev.title}
                            </p>
                            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                              Click to view winner reveal details, guidelines & announcement on {mainDateShort}
                            </p>
                          </div>
                          {ev.winnerAnnouncementUrl && (
                            <a
                              href={ev.winnerAnnouncementUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              style={{ backgroundColor: currentAccent.colorHex }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold text-white shadow-2xs hover:opacity-90 transition-opacity cursor-pointer shrink-0"
                            >
                              <span>Winners Link</span>
                              <ExternalLink className="w-3 h-3 shrink-0" />
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Selected Day Events List or Empty State */}
              {!showCalendarEvents ? (
                selectedDayPurchasingEvents.length === 0 && selectedDayWinnerEvents.length === 0 ? (
                  <div className="bg-white/95 dark:bg-slate-900/90 rounded-[32px] shadow-xs py-14 px-6 flex flex-col items-center justify-center text-center border border-slate-200/80 dark:border-slate-800 min-h-[320px]">
                    <div className="mb-3 text-4xl select-none">🛍️</div>
                    <h3 className="text-lg font-bold text-[#1A3668] dark:text-white mb-1">
                      No purchasing windows on this day
                    </h3>
                    <p className="text-xs sm:text-sm font-medium text-[#475569] dark:text-slate-400 max-w-sm">
                      {selectedDayEvents.length > 0
                        ? `There ${selectedDayEvents.length === 1 ? 'is 1 event' : `are ${selectedDayEvents.length} events`} scheduled on this date while 📅 Events is toggled off.`
                        : 'Select a day with purchasing lines, badges, or a winner crown on the calendar.'}
                    </p>
                    {selectedDayEvents.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowCalendarEvents(true)}
                        style={{ backgroundColor: currentAccent.colorHex }}
                        className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-white px-4 py-2 rounded-full transition-opacity cursor-pointer shadow-xs hover:opacity-90"
                      >
                        <span>📅 Show Events too</span>
                      </button>
                    )}
                  </div>
                ) : null
              ) : selectedDayEvents.length === 0 ? (
                <div className="bg-white/95 dark:bg-slate-900/90 rounded-[32px] shadow-xs py-14 px-6 flex flex-col items-center justify-center text-center border border-slate-200/80 dark:border-slate-800 min-h-[380px]">
                  <div className="mb-4">
                    <TrioBadges members={settings.members} size="lg" />
                  </div>
                  <h3 className="text-lg font-bold text-[#1A3668] dark:text-white mb-1">
                    No events scheduled on this day
                  </h3>
                  <p className="text-xs sm:text-sm font-medium text-[#475569] dark:text-slate-400 max-w-sm">
                    {showCalendarPurchasing && (selectedDayPurchasingEvents.length > 0 || selectedDayWinnerEvents.length > 0)
                      ? 'There is a purchasing window or winner announcement listed above—click View Event to jump straight to the main event details.'
                      : 'Select a marked day with colored dots on the calendar, or switch to the List view to see upcoming appearances.'}
                  </p>

                  {canEditEvents && (
                    <button
                      onClick={() => openAddEventModal(selectedDateStr)}
                      style={{ backgroundColor: currentAccent.colorHex }}
                      className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-white px-4 py-2 rounded-full transition-opacity cursor-pointer shadow-xs hover:opacity-90"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add event on {formattedSelectedDate}</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="flex flex-col gap-5">
                  {(selectedDayActiveEventId
                    ? selectedDayEvents.filter((ev) => ev.id === selectedDayActiveEventId)
                    : selectedDayEvents
                  ).map((ev) => renderFullEventCard(ev, parseDateKey(selectedDateStr).getFullYear()))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : activeTab === 'list' ? (
        /* DEDICATED FULL-WIDTH CENTERED LIST VIEW: Auto-adjusts to screen size */
        <div className={`${containerWidthClass} flex flex-col gap-5`}>
          {/* Search bar */}
          <div className="bg-white/95 dark:bg-slate-900/90 rounded-full shadow-xs px-5 py-3.5 flex items-center gap-3 border border-slate-200/80 dark:border-slate-800">
            <Search className="w-4 h-4 text-[#475569] dark:text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search schedule, venues, timezones, official hashtags..."
              className="w-full text-sm font-semibold text-[#1A3668] dark:text-white placeholder-[#94A3B8] focus:outline-none bg-transparent"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* List View Filter Tabs & Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-2">
            {/* Filter Pills */}
            <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-white/95 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 shadow-xs self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setListViewFilter('upcoming')}
                style={listViewFilter === 'upcoming' ? { backgroundColor: currentAccent.colorHex } : {}}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  listViewFilter === 'upcoming'
                    ? 'text-white shadow-xs'
                    : 'text-[#526586] dark:text-slate-400 hover:text-[#1A3668] dark:hover:text-white'
                }`}
              >
                Upcoming & Today ({upcomingCount})
              </button>
              <button
                type="button"
                onClick={() => setListViewFilter('past')}
                style={listViewFilter === 'past' ? { backgroundColor: currentAccent.colorHex } : {}}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  listViewFilter === 'past'
                    ? 'text-white shadow-xs'
                    : 'text-[#526586] dark:text-slate-400 hover:text-[#1A3668] dark:hover:text-white'
                }`}
              >
                Past Concluded ({pastCount})
              </button>
              <button
                type="button"
                onClick={() => setListViewFilter('all')}
                style={listViewFilter === 'all' ? { backgroundColor: currentAccent.colorHex } : {}}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  listViewFilter === 'all'
                    ? 'text-white shadow-xs'
                    : 'text-[#526586] dark:text-slate-400 hover:text-[#1A3668] dark:hover:text-white'
                }`}
              >
                All ({allCount})
              </button>
            </div>

            <div className="flex items-center gap-2.5 self-end sm:self-auto flex-wrap">
              {/* Global Event Photo Fit Toggle */}
              <div className="inline-flex items-center rounded-full bg-slate-100 dark:bg-slate-800/80 p-0.5 border border-slate-200/80 dark:border-slate-700 text-xs font-bold">
                <button
                  type="button"
                  onClick={async () => {
                    setEventMediaFitPreference('contain');
                    setEventPhotoFitOverrides({});
                    if (isOwner) {
                      const updated: AppSettings = { ...settings, calendarMediaFit: 'contain' };
                      setSettings(updated);
                      await saveSettingsToFirestore(updated).catch(() => {});
                      showToast('All event photos set to Auto Fit (saved to Cloud for everyone)');
                    } else {
                      showToast('All event photos set to Auto Fit (full uncropped poster)');
                    }
                  }}
                  className={`px-2.5 py-1 rounded-full text-[11px] transition-all cursor-pointer ${
                    (settings.calendarMediaFit ?? eventMediaFitPreference) === 'contain'
                      ? 'bg-white dark:bg-slate-900 text-purple-700 dark:text-purple-300 shadow-2xs font-extrabold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                  title="Fit whole poster without cropping"
                >
                  Auto Fit
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setEventMediaFitPreference('cover');
                    setEventPhotoFitOverrides({});
                    if (isOwner) {
                      const updated: AppSettings = { ...settings, calendarMediaFit: 'cover' };
                      setSettings(updated);
                      await saveSettingsToFirestore(updated).catch(() => {});
                      showToast('All event photos set to Fill cards (saved to Cloud for everyone)');
                    } else {
                      showToast('All event photos set to Fill cards');
                    }
                  }}
                  className={`px-2.5 py-1 rounded-full text-[11px] transition-all cursor-pointer ${
                    (settings.calendarMediaFit ?? eventMediaFitPreference) === 'cover'
                      ? 'bg-white dark:bg-slate-900 text-purple-700 dark:text-purple-300 shadow-2xs font-extrabold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                  title="Fill card container"
                >
                  Fill
                </button>
              </div>

              <span className="text-xs font-bold text-[#607494] dark:text-slate-400">
                {listViewFilter === 'upcoming'
                  ? `${listViewEvents.length} Active`
                  : listViewFilter === 'past'
                  ? `${listViewEvents.length} Concluded`
                  : `${listViewEvents.length} Total`}
              </span>
              {canEditEvents && (
                <button
                  onClick={() => openAddEventModal(selectedDateStr)}
                  style={{ backgroundColor: currentAccent.colorHex }}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-white px-3.5 py-1.5 rounded-full shadow-xs hover:opacity-90 transition-opacity cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Event</span>
                </button>
              )}
            </div>
          </div>

          {listViewEvents.length === 0 ? (
            <div className="bg-white/95 dark:bg-slate-900/90 rounded-[28px] shadow-xs py-14 px-6 flex flex-col items-center justify-center text-center border border-slate-200/80 dark:border-slate-800">
              <TrioBadges members={settings.members} size="lg" />
              <h3 className="text-lg font-bold text-[#1A3668] dark:text-white mt-3 mb-1">
                {searchQuery
                  ? 'No matching events found'
                  : listViewFilter === 'upcoming'
                  ? 'No upcoming events scheduled'
                  : listViewFilter === 'past'
                  ? 'No past concluded events'
                  : 'No events found'}
              </h3>
              <p className="text-xs sm:text-sm font-medium text-[#607494] dark:text-slate-400 mb-4 max-w-sm">
                {searchQuery
                  ? 'Try searching another keyword or adjusting your member filters'
                  : listViewFilter === 'upcoming'
                  ? 'Past events are hidden once concluded. Switch to "Past Concluded" to review event history, or add a new upcoming event!'
                  : listViewFilter === 'past'
                  ? 'No past events found in the schedule archive.'
                  : 'Add events to populate the schedule list.'}
              </p>
              <div className="flex items-center gap-2">
                {listViewFilter === 'upcoming' && pastCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setListViewFilter('past')}
                    className="inline-flex items-center gap-1 text-xs font-bold text-purple-700 dark:text-purple-300 px-4 py-2 rounded-full border border-purple-200 dark:border-purple-800 hover:bg-purple-50 dark:hover:bg-purple-950/40 cursor-pointer transition-colors"
                  >
                    <span>View Past Concluded ({pastCount})</span>
                  </button>
                )}
                {canEditEvents && (
                  <button
                    onClick={() => openAddEventModal(selectedDateStr)}
                    style={{ backgroundColor: currentAccent.colorHex }}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-white px-4 py-2 rounded-full shadow-xs cursor-pointer hover:opacity-90"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Schedule Event</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              {listViewEvents.map((ev) => renderFullEventCard(ev))}
            </div>
          )}
        </div>
      ) : activeTab === 'projects' ? (
        /* ============================================================== */
        /* PROJECTS HUB: SHOWS, MOVIES, MUSIC VIDEOS & BRANDS             */
        /* ============================================================== */
        <ProjectsHub
          projects={careerProjects}
          actorProfiles={actorProfiles}
          onSaveActorProfiles={handleSaveActorProfiles}
          canEdit={canEditProjects}
          isOwner={isOwner}
          currentAccent={currentAccent}
          containerWidthClass={containerWidthClass}
          activeMemberIds={activeMemberIds}
          onToggleMemberFilter={toggleMemberFilter}
          onSetActiveMemberIds={setActiveMemberIds}
          preferredTranslationLang={preferredTranslationLang}
          onSelectTranslationLang={handleSelectTranslationLang}
          onSaveProject={handleSaveCareerProject}
          onDeleteProject={handleDeleteCareerProject}
          onOpenOwnerScanner={isOwner ? () => openOwnerScanner('projects') : undefined}
          showToast={showToast}
        />
      ) : activeTab === 'appreciation' ? (
        /* ============================================================== */
        /* APPRECIATION WALL: FAN THANK YOU NOTES & LOVE MESSAGES         */
        /* ============================================================== */
        <AppreciationWall
          messages={fanMessages}
          allMessages={fanMessages}
          canEdit={canEditMessages}
          isOwner={isOwner}
          currentAccent={currentAccent}
          containerWidthClass={containerWidthClass}
          onOpenSayThanks={(recipient) => {
            if (recipient) setMsgThanksTo(recipient);
            openLeaveMessageModal('thanks');
          }}
          onToggleApproveForWall={handleToggleApproveForWall}
          onDeleteMessage={handleDeleteMessage}
          onOpenInbox={() => setInboxModalOpen(true)}
          showToast={showToast}
        />
      ) : (
        /* ============================================================== */
        /* FAN HUB: FAN CLUBS DIRECTORY & FOOD SUPPORT PROJECTS           */
        /* ============================================================== */
        <FanHub
          fanClubs={fanClubs}
          foodProjects={foodProjects}
          canEdit={isOwner || isFanClubAdmin}
          isOwner={isOwner}
          canEditClub={canEditClub}
          canEditFoodProject={canEditFoodProject}
          canAddClub={isOwner}
          canAddFoodProject={isOwner}
          isFanClubAdmin={isFanClubAdmin}
          currentAccount={currentAccount}
          events={events}
          currentAccent={currentAccent}
          containerWidthClass={containerWidthClass}
          activeSubTab={fanHubSubTab}
          onSubTabChange={setFanHubSubTab}
          onSaveFanClub={handleSaveFanClub}
          onDeleteFanClub={handleDeleteFanClub}
          onSaveFoodProject={handleSaveFoodProject}
          onDeleteFoodProject={handleDeleteFoodProject}
          onOpenOwnerScanner={isOwner ? (sec) => openOwnerScanner(sec) : undefined}
          showToast={showToast}
          activeMemberIds={activeMemberIds}
        />
      )}

      {/* ============================================================== */}
      {/* FLOATING NAVIGATION DOCKS                                      */}
      {/* Bubble 1: Schedule (Calendar / List)                           */}
      {/* Bubble 2: Projects (Shows, Movies, MVs, Brands) - Between!     */}
      {/* Bubble 3: Fan Hub (Fan Clubs / Food Support)                   */}
      {/* ============================================================== */}
      {/* ============================================================== */}
      {/* 1. MOBILE ERGONOMIC FIXED BOTTOM BAR (< 640px)                 */}
      {/* 44px+ touch targets, pb-safe, sub-view toggles, no screen occl */}
      {/* ============================================================== */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-slate-900/95 border-t border-slate-200/90 dark:border-slate-800 shadow-[0_-8px_24px_rgba(0,0,0,0.08)] dark:shadow-[0_-8px_24px_rgba(0,0,0,0.4)] pb-[max(0.6rem,env(safe-area-inset-bottom))] pt-1 px-2 block sm:hidden select-none"
      >
        <div className="grid grid-cols-4 items-center justify-around max-w-md mx-auto">
          {/* TAB 1: Schedule (Calendar & List) */}
          <div className="flex flex-col items-center">
            <button
              type="button"
              onClick={() => {
                if (activeTab === 'calendar') {
                  setActiveTab('list');
                } else {
                  setActiveTab('calendar');
                }
              }}
              className={`min-h-[44px] min-w-[44px] w-full flex flex-col items-center justify-center rounded-2xl transition-all cursor-pointer ${
                activeTab === 'calendar' || activeTab === 'list'
                  ? 'text-purple-600 dark:text-purple-400 font-extrabold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 font-semibold'
              }`}
            >
              <div className="relative">
                {activeTab === 'list' ? (
                  <ListIcon className="w-5 h-5 stroke-[2.4]" />
                ) : (
                  <CalendarIcon className="w-5 h-5 stroke-[2.4]" />
                )}
                {(activeTab === 'calendar' || activeTab === 'list') && (
                  <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-purple-600 dark:bg-purple-400" />
                )}
              </div>
              <span className="text-[10px] mt-1 tracking-tight leading-none">
                {activeTab === 'list' ? 'List' : 'Schedule'}
              </span>
            </button>
          </div>

          {/* TAB 2: Projects */}
          <div className="flex flex-col items-center">
            <button
              type="button"
              onClick={() => setActiveTab('projects')}
              className={`min-h-[44px] min-w-[44px] w-full flex flex-col items-center justify-center rounded-2xl transition-all cursor-pointer ${
                activeTab === 'projects'
                  ? 'text-purple-600 dark:text-purple-400 font-extrabold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 font-semibold'
              }`}
            >
              <div className="relative">
                <Film className="w-5 h-5 stroke-[2.4]" />
                {activeTab === 'projects' && (
                  <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-purple-600 dark:bg-purple-400" />
                )}
              </div>
              <span className="text-[10px] mt-1 tracking-tight leading-none">
                Projects
              </span>
            </button>
          </div>

          {/* TAB 3: Fan Hub */}
          <div className="flex flex-col items-center">
            <button
              type="button"
              onClick={() => {
                setActiveTab('fanhub');
              }}
              className={`min-h-[44px] min-w-[44px] w-full flex flex-col items-center justify-center rounded-2xl transition-all cursor-pointer ${
                activeTab === 'fanhub'
                  ? 'text-emerald-600 dark:text-emerald-400 font-extrabold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 font-semibold'
              }`}
            >
              <div className="relative">
                <Globe className="w-5 h-5 stroke-[2.4]" />
                {activeTab === 'fanhub' && (
                  <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-emerald-500" />
                )}
              </div>
              <span className="text-[10px] mt-1 tracking-tight leading-none">
                Fan Hub
              </span>
            </button>
          </div>

          {/* TAB 4: Appreciation Wall */}
          <div className="flex flex-col items-center">
            <button
              type="button"
              onClick={() => setActiveTab('appreciation')}
              className={`min-h-[44px] min-w-[44px] w-full flex flex-col items-center justify-center rounded-2xl transition-all cursor-pointer ${
                activeTab === 'appreciation'
                  ? 'text-rose-600 dark:text-rose-400 font-extrabold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 font-semibold'
              }`}
            >
              <div className="relative">
                <Heart className={`w-5 h-5 stroke-[2.4] ${activeTab === 'appreciation' ? 'fill-rose-500 text-rose-500' : ''}`} />
                {approvedThanksCount > 0 && (
                  <span className="absolute -top-1 -right-2 min-w-[15px] h-[15px] px-1 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center">
                    {approvedThanksCount}
                  </span>
                )}
                {activeTab === 'appreciation' && (
                  <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-rose-500" />
                )}
              </div>
              <span className="text-[10px] mt-1 tracking-tight leading-none">
                Wall
              </span>
            </button>
          </div>
        </div>

        {/* Schedule Sub-View Mini Toggle when on Schedule tab on mobile */}
        {(activeTab === 'calendar' || activeTab === 'list') && (
          <div className="flex items-center justify-center gap-1.5 pt-1 mt-0.5 border-t border-slate-100 dark:border-slate-800/80">
            <button
              type="button"
              onClick={() => setActiveTab('calendar')}
              className={`px-3 py-0.5 rounded-full text-[10.5px] font-bold transition-all cursor-pointer ${
                activeTab === 'calendar'
                  ? 'bg-purple-600 text-white shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              📅 Month View
            </button>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <button
              type="button"
              onClick={() => setActiveTab('list')}
              className={`px-3 py-0.5 rounded-full text-[10.5px] font-bold transition-all cursor-pointer ${
                activeTab === 'list'
                  ? 'bg-purple-600 text-white shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              📋 List View
            </button>
          </div>
        )}

        {/* Fan Hub Sub-View Mini Toggle when on Fan Hub tab on mobile */}
        {activeTab === 'fanhub' && (
          <div className="flex items-center justify-center gap-1.5 pt-1 mt-0.5 border-t border-slate-100 dark:border-slate-800/80">
            <button
              type="button"
              onClick={() => setFanHubSubTab('directory')}
              className={`px-3 py-0.5 rounded-full text-[10.5px] font-bold transition-all cursor-pointer ${
                fanHubSubTab === 'directory'
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              🌍 Directory
            </button>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <button
              type="button"
              onClick={() => setFanHubSubTab('foodsupport')}
              className={`px-3 py-0.5 rounded-full text-[10.5px] font-bold transition-all cursor-pointer ${
                fanHubSubTab === 'foodsupport'
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              🍱 Food Support
            </button>
          </div>
        )}
      </nav>

      {/* ============================================================== */}
      {/* 2. DESKTOP & TABLET FLOATING DOCK (>= 640px)                    */}
      {/* ============================================================== */}
      <div className="hidden sm:flex fixed bottom-2 sm:bottom-3 md:bottom-4 lg:bottom-5 landscape:bottom-1.5 md:landscape:bottom-2.5 left-0 right-0 z-40 justify-center pointer-events-none px-2">
        <div className="flex items-center gap-1 sm:gap-1.5 md:gap-2 lg:gap-2.5 xl:gap-3 flex-nowrap shrink-0 pointer-events-none scale-[0.75] sm:scale-[0.78] md:scale-[0.84] lg:scale-90 xl:scale-95 2xl:scale-100 landscape:scale-[0.68] sm:landscape:scale-[0.72] md:landscape:scale-[0.78] lg:landscape:scale-85 xl:landscape:scale-95 2xl:landscape:scale-100 origin-bottom">
          {/* Bubble 1: Schedule Navigation (Calendar / List) with Purple, Blue & Green Gradient */}
          <div className="p-[2.5px] rounded-full bg-gradient-to-r from-purple-500 via-sky-500 to-emerald-400 shadow-xl shadow-purple-500/20 pointer-events-auto shrink-0 transition-transform hover:scale-[1.02]">
            <div
              className={`p-1 sm:p-1.5 rounded-full flex items-center gap-1 transition-colors ${
                isDarkMode
                  ? 'bg-gradient-to-r from-purple-950/80 via-slate-900/95 to-emerald-950/80 border border-purple-500/30 shadow-lg'
                  : 'bg-gradient-to-r from-purple-50/95 via-sky-50/95 to-emerald-50/95 border border-white/90 shadow-lg shadow-purple-500/15'
              }`}
            >
              <button
                onClick={() => setActiveTab('calendar')}
                className={`inline-flex items-center gap-1.5 px-3 sm:px-3.5 lg:px-4 py-1.5 sm:py-2 lg:py-2.5 rounded-full text-xs lg:text-[13px] font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'calendar'
                    ? 'bg-gradient-to-r from-purple-600 via-sky-500 to-emerald-500 text-white shadow-md shadow-purple-500/25'
                    : isDarkMode
                    ? 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                    : 'text-[#3B4D6B] hover:text-[#1A3668] hover:bg-white/80'
                }`}
                title="View Calendar schedule"
              >
                <CalendarIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.2] shrink-0" />
                <span className="shrink-0">Calendar</span>
              </button>
              <button
                onClick={() => setActiveTab('list')}
                className={`inline-flex items-center gap-1.5 px-3 sm:px-3.5 lg:px-4 py-1.5 sm:py-2 lg:py-2.5 rounded-full text-xs lg:text-[13px] font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'list'
                    ? 'bg-gradient-to-r from-purple-600 via-sky-500 to-emerald-500 text-white shadow-md shadow-purple-500/25'
                    : isDarkMode
                    ? 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                    : 'text-[#3B4D6B] hover:text-[#1A3668] hover:bg-white/80'
                }`}
                title="View List schedule"
              >
                <ListIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.2] shrink-0" />
                <span className="shrink-0">List</span>
              </button>
            </div>
          </div>

          {/* Bubble 2: Projects Navigation with Purple, Blue & Green Gradient */}
          <div className="p-[2.5px] rounded-full bg-gradient-to-r from-purple-500 via-sky-500 to-emerald-400 shadow-xl shadow-purple-500/20 pointer-events-auto shrink-0 transition-transform hover:scale-[1.02]">
            <div
              className={`p-1 sm:p-1.5 rounded-full flex items-center gap-1 transition-colors ${
                isDarkMode
                  ? 'bg-gradient-to-r from-purple-950/80 via-slate-900/95 to-emerald-950/80 border border-purple-500/30 shadow-lg'
                  : 'bg-gradient-to-r from-purple-50/95 via-sky-50/95 to-emerald-50/95 border border-white/90 shadow-lg shadow-purple-500/15'
              }`}
            >
              <button
                onClick={() => setActiveTab('projects')}
                className={`inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-1.5 sm:py-2 lg:py-2.5 rounded-full text-xs lg:text-[13px] font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'projects'
                    ? 'bg-gradient-to-r from-purple-600 via-sky-500 to-emerald-500 text-white shadow-md shadow-purple-500/25'
                    : isDarkMode
                    ? 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                    : 'text-[#3B4D6B] hover:text-[#1A3668] hover:bg-white/80'
                }`}
                title="Jimmy, Sea & Avocean Shows, Movies, MVs, Partner Brands & Owned Brands"
              >
                <Film className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.2] shrink-0" />
                <span className="shrink-0">Projects</span>
              </button>
            </div>
          </div>

          {/* Bubble 3: Fan Hub Navigation (Fan Clubs / Food Support) with Purple, Blue & Green Gradient */}
          <div className="p-[2.5px] rounded-full bg-gradient-to-r from-purple-500 via-sky-500 to-emerald-400 shadow-xl shadow-purple-500/20 pointer-events-auto shrink-0 transition-transform hover:scale-[1.02]">
            <div
              className={`p-1 sm:p-1.5 rounded-full flex items-center gap-1 transition-colors ${
                isDarkMode
                  ? 'bg-gradient-to-r from-purple-950/80 via-slate-900/95 to-emerald-950/80 border border-purple-500/30 shadow-lg'
                  : 'bg-gradient-to-r from-purple-50/95 via-sky-50/95 to-emerald-50/95 border border-white/90 shadow-lg shadow-purple-500/15'
              }`}
            >
              <button
                onClick={() => {
                  setActiveTab('fanhub');
                  setFanHubSubTab('directory');
                }}
                className={`inline-flex items-center gap-1.5 px-3 sm:px-3.5 lg:px-4 py-1.5 sm:py-2 lg:py-2.5 rounded-full text-xs lg:text-[13px] font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'fanhub' && fanHubSubTab === 'directory'
                    ? 'bg-gradient-to-r from-purple-600 via-sky-500 to-emerald-500 text-white shadow-md shadow-purple-500/25'
                    : isDarkMode
                    ? 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                    : 'text-[#3B4D6B] hover:text-[#1A3668] hover:bg-white/80'
                }`}
                title="JimmySea Fan Clubs Directory"
              >
                <Globe className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.2] shrink-0" />
                <span className="shrink-0">Fan Clubs</span>
              </button>
              <button
                onClick={() => {
                  setActiveTab('fanhub');
                  setFanHubSubTab('foodsupport');
                }}
                className={`inline-flex items-center gap-1.5 px-3 sm:px-3.5 lg:px-4 py-1.5 sm:py-2 lg:py-2.5 rounded-full text-xs lg:text-[13px] font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'fanhub' && fanHubSubTab === 'foodsupport'
                    ? 'bg-gradient-to-r from-purple-600 via-sky-500 to-emerald-500 text-white shadow-md shadow-purple-500/25'
                    : isDarkMode
                    ? 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                    : 'text-[#3B4D6B] hover:text-[#1A3668] hover:bg-white/80'
                }`}
                title="Fan Food Support & Catering Projects"
              >
                <Truck className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.2] shrink-0" />
                <span className="shrink-0">Food Support</span>
              </button>
            </div>
          </div>

          {/* Bubble 4: Appreciation Wall Navigation Bubble */}
          <div className="p-[2.5px] rounded-full bg-gradient-to-r from-purple-500 via-pink-500 to-rose-400 shadow-xl shadow-pink-500/20 pointer-events-auto shrink-0 transition-transform hover:scale-[1.02]">
            <div
              className={`p-1 sm:p-1.5 rounded-full flex items-center gap-1 transition-colors ${
                isDarkMode
                  ? 'bg-gradient-to-r from-purple-950/80 via-slate-900/95 to-rose-950/80 border border-pink-500/30 shadow-lg'
                  : 'bg-gradient-to-r from-purple-50/95 via-pink-50/95 to-rose-50/95 border border-white/90 shadow-lg shadow-pink-500/15'
              }`}
            >
              <button
                onClick={() => setActiveTab('appreciation')}
                className={`inline-flex items-center gap-1.5 px-3 sm:px-3.5 lg:px-4 py-1.5 sm:py-2 lg:py-2.5 rounded-full text-xs lg:text-[13px] font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'appreciation'
                    ? 'bg-gradient-to-r from-purple-600 via-pink-500 to-rose-500 text-white shadow-md shadow-pink-500/25'
                    : isDarkMode
                    ? 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                    : 'text-[#3B4D6B] hover:text-[#1A3668] hover:bg-white/80'
                }`}
                title="JimmySea & Avocean Appreciation Wall"
              >
                <Heart className={`w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.2] shrink-0 ${activeTab === 'appreciation' ? 'fill-white text-white' : 'text-pink-500'}`} />
                <span className="whitespace-nowrap shrink-0">
                  <span>Appreciation</span>
                  <span className="hidden xl:inline">&nbsp;Wall</span>
                </span>
                {approvedThanksCount > 0 && (
                  <span className={`text-[10px] font-black px-1.5 py-0.2 rounded-full shrink-0 ${activeTab === 'appreciation' ? 'bg-white/25 text-white' : 'bg-pink-100 dark:bg-pink-900/60 text-pink-700 dark:text-pink-200'}`}>
                    {approvedThanksCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
      </FreezeWhileModalOpen>



      {/* ============================================================== */}
      {/* MODAL: EVENT REMINDER (CALENDAR, EMAIL, SMS, TIMEZONE CONVERT) */}
      {/* ============================================================== */}
      {reminderModalOpen && reminderEvent && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-[32px] shadow-2xl w-full max-w-lg p-5 sm:p-6 my-auto max-h-[92vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-150 border border-slate-100 dark:border-slate-800">
            {/* Header */}
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-50 dark:bg-amber-950/70 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <BellRing className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-[#1A3668] dark:text-white">
                    Set Event Reminder
                  </h3>
                  <p className="text-xs font-semibold text-[#607494] dark:text-slate-400 truncate max-w-[280px]">
                    {reminderEvent.title}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setReminderModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Milestone Selector: Choose Main Event, Ticket/Registration, Top Spender Purchasing Period, or Winner Announcement */}
            {(() => {
              const hasReg = Boolean(reminderEvent.hasRegistration || reminderEvent.registrationStartDate);
              const hasPurchasing = Boolean(reminderEvent.hasPurchasingPeriod || reminderEvent.purchasingStartDate);
              const hasWinner = Boolean(reminderEvent.hasWinnerAnnouncement || reminderEvent.winnerAnnouncementDate);
              const hasMultiMilestones = hasReg || hasPurchasing || hasWinner;

              if (!hasMultiMilestones) return null;

              const milestones: Array<{ key: ReminderMilestone; label: string; icon: string; dateStr?: string }> = [
                { key: 'main', label: 'Main Event', icon: '📅', dateStr: reminderEvent.date },
                ...(hasReg ? [{ key: 'registration' as ReminderMilestone, label: 'Tickets / Reg.', icon: '🎟️', dateStr: reminderEvent.registrationStartDate }] : []),
                ...(hasPurchasing ? [{ key: 'purchasing' as ReminderMilestone, label: 'Top Spenders', icon: '🛍️', dateStr: reminderEvent.purchasingEndDate || reminderEvent.purchasingStartDate }] : []),
                ...(hasWinner ? [{ key: 'winner' as ReminderMilestone, label: 'Winners Reveal', icon: '👑', dateStr: reminderEvent.winnerAnnouncementDate }] : []),
              ];

              return (
                <div className="mb-4 p-3 rounded-2xl bg-purple-50/70 dark:bg-purple-950/40 border border-purple-100 dark:border-purple-800 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-bold text-purple-900 dark:text-purple-300">
                    <span>Choose Reminder Milestone:</span>
                    <span className="text-[10px] font-medium text-purple-600 dark:text-purple-400">
                      Active: {milestones.find((m) => m.key === reminderMilestone)?.label || 'Main Event'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {milestones.map((m) => {
                      const isActive = reminderMilestone === m.key;
                      return (
                        <button
                          key={m.key}
                          type="button"
                          onClick={() => setReminderMilestone(m.key)}
                          className={`p-2 rounded-xl text-xs font-bold border transition-all text-left flex flex-col justify-between cursor-pointer ${
                            isActive
                              ? 'bg-[#1A3668] dark:bg-purple-600 text-white border-[#1A3668] dark:border-purple-600 shadow-xs'
                              : 'bg-white dark:bg-slate-800 text-[#1A3668] dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-purple-300'
                          }`}
                        >
                          <div className="flex items-center gap-1 mb-1">
                            <span>{m.icon}</span>
                            <span className="truncate">{m.label}</span>
                          </div>
                          {m.dateStr && (
                            <span className={`text-[10px] font-mono ${isActive ? 'text-purple-200 dark:text-purple-200' : 'text-slate-400'}`}>
                              {m.dateStr}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {/* Success Notification */}
            {reminderSuccess && (
              <div className="mb-4 p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-800 flex items-start gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div className="text-xs text-emerald-900 dark:text-emerald-200">
                  <span className="font-bold block">Reminder Confirmed!</span>
                  <span>We've registered your reminder preference for this event milestone in your chosen timezone.</span>
                </div>
              </div>
            )}

            {/* Timezone Selection & Real-Time Fan Time Conversion */}
            <div className="p-4 rounded-2xl bg-purple-50/60 dark:bg-purple-950/40 border border-purple-100 dark:border-purple-800 mb-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-1.5 text-xs font-bold text-purple-900 dark:text-purple-300">
                  <Globe className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                  <span>Your Timezone (International Fans)</span>
                </label>
                <span className="text-[11px] font-semibold text-purple-600 dark:text-purple-400">
                  Auto-Converts Time
                </span>
              </div>

              <select
                value={reminderUserTz}
                onChange={(e) => setReminderUserTz(e.target.value)}
                className="w-full rounded-xl border border-purple-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-bold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-500 cursor-pointer"
              >
                <optgroup label="Popular Fan Zones">
                  {ALL_TIMEZONES.filter((t) => t.category === 'Popular Fan Zones').map((tz) => (
                    <option key={tz.code} value={tz.code}>
                      {tz.label} ({tz.offset}) - {tz.region}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Asia & Pacific">
                  {ALL_TIMEZONES.filter((t) => t.category === 'Asia & Pacific').map((tz) => (
                    <option key={tz.code} value={tz.code}>
                      {tz.label} ({tz.offset})
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Americas">
                  {ALL_TIMEZONES.filter((t) => t.category === 'Americas').map((tz) => (
                    <option key={tz.code} value={tz.code}>
                      {tz.label} ({tz.offset})
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Europe, Africa & Middle East">
                  {ALL_TIMEZONES.filter((t) => t.category === 'Europe & Africa').map((tz) => (
                    <option key={tz.code} value={tz.code}>
                      {tz.label} ({tz.offset})
                    </option>
                  ))}
                </optgroup>
              </select>

              {reminderConversion && (
                <div className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-purple-200/80 dark:border-purple-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs">
                  <div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block font-medium">
                      {reminderConversion.milestone.label} schedule:
                    </span>
                    <span className="font-bold text-[#1A3668] dark:text-white">
                      {reminderConversion.milestone.time} {reminderConversion.milestone.timezone}
                    </span>
                    {reminderConversion.milestone.date && (
                      <span className="text-[10px] text-purple-600 dark:text-purple-400 block font-semibold">
                        📅 {reminderConversion.milestone.date}
                      </span>
                    )}
                  </div>
                  <div className="sm:text-right">
                    <span className="text-[11px] text-purple-700 dark:text-purple-300 font-bold block">
                      Your local converted time ({reminderUserTz}):
                    </span>
                    <span className="font-extrabold text-[#7C3AED] dark:text-purple-300 text-sm">
                      {reminderConversion.end
                        ? `${reminderConversion.start.time} – ${reminderConversion.end.time} ${reminderUserTz}`
                        : `${reminderConversion.start.time} ${reminderUserTz}`}
                    </span>
                    {reminderConversion.start.dayShift && (
                      <span className="text-[10px] text-amber-700 dark:text-amber-400 font-bold ml-1">
                        {reminderConversion.start.dayShift}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Reminder Timing Preference */}
            <div className="mb-4">
              <label className="block text-xs font-bold text-[#526586] dark:text-slate-400 mb-1.5">
                Notify me:
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {REMINDER_TIMING_OPTIONS.map((opt) => (
                  <button
                    key={opt.minutes}
                    type="button"
                    onClick={() => setReminderTiming(opt.minutes)}
                    className={`px-2.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      reminderTiming === opt.minutes
                        ? 'bg-[#1A3668] dark:bg-purple-600 text-white border-[#1A3668] dark:border-purple-600'
                        : 'bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-[#1A3668] dark:text-slate-200 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Reminder Methods Tabs */}
            <div className="mb-4">
              <div className="flex rounded-2xl bg-slate-100 dark:bg-slate-800 p-1 mb-3">
                <button
                  type="button"
                  onClick={() => setReminderTab('calendar')}
                  className={`flex-1 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    reminderTab === 'calendar'
                      ? 'bg-white dark:bg-slate-900 text-[#1A3668] dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-[#1A3668] dark:hover:text-white'
                  }`}
                >
                  <CalendarPlus className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                  <span>Calendar</span>
                </button>
                <button
                  type="button"
                  onClick={() => setReminderTab('email')}
                  className={`flex-1 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    reminderTab === 'email'
                      ? 'bg-white dark:bg-slate-900 text-[#1A3668] dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-[#1A3668] dark:hover:text-white'
                  }`}
                >
                  <Mail className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                  <span>Email</span>
                </button>
                <button
                  type="button"
                  onClick={() => setReminderTab('sms')}
                  className={`flex-1 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    reminderTab === 'sms'
                      ? 'bg-white dark:bg-slate-900 text-[#1A3668] dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-[#1A3668] dark:hover:text-white'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Cellphone</span>
                </button>
                <button
                  type="button"
                  onClick={() => setReminderTab('browser')}
                  className={`flex-1 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    reminderTab === 'browser'
                      ? 'bg-white dark:bg-slate-900 text-[#1A3668] dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-[#1A3668] dark:hover:text-white'
                  }`}
                >
                  <Bell className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <span>Browser</span>
                </button>
              </div>

              {/* TAB 1: 1-Click Calendar Add */}
              {reminderTab === 'calendar' && (
                <div className="space-y-2.5">
                  <p className="text-xs text-[#607494] dark:text-slate-400">
                    Add directly to your personal calendar. Times and alarm notifications will be set automatically for the selected milestone ({reminderConversion?.milestone.label || 'Main Event'}):
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <a
                      href={createGoogleCalendarUrl(reminderEvent, reminderMilestone)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => handleSaveReminder('calendar', `Google Calendar (${reminderConversion?.milestone.badgeLabel || 'Event'})`)}
                      className="py-3 px-3.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-purple-300 hover:bg-purple-50/50 shadow-xs flex items-center gap-2.5 font-bold text-xs text-[#1A3668] dark:text-white transition-all cursor-pointer"
                    >
                      <SocialPlatformIcon platform="google_calendar" className="w-5 h-5 shrink-0" />
                      <span>Google Calendar</span>
                      <ExternalLink className="w-3 h-3 text-slate-400 ml-auto" />
                    </a>

                    <button
                      type="button"
                      onClick={() => {
                        downloadIcsFile(reminderEvent, reminderTiming, reminderMilestone);
                        handleSaveReminder('calendar', `Apple / Outlook (${reminderConversion?.milestone.badgeLabel || 'Event'})`);
                      }}
                      className="py-3 px-3.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-purple-300 hover:bg-purple-50/50 shadow-xs flex items-center gap-2.5 font-bold text-xs text-[#1A3668] dark:text-white transition-all cursor-pointer"
                    >
                      <SocialPlatformIcon platform="apple_calendar" className="w-5 h-5 shrink-0" />
                      <span>Apple iCal / Outlook (.ics)</span>
                    </button>
                  </div>
                </div>
              )}

              {/* TAB 2: Email Notification */}
              {reminderTab === 'email' && (
                <div className="space-y-3">
                  <p className="text-xs text-[#607494] dark:text-slate-400">
                    Enter your email to receive an alert with direct stream links before the event begins:
                  </p>

                  <div className="flex gap-2">
                    <input
                      type="email"
                      value={reminderEmail}
                      onChange={(e) => setReminderEmail(e.target.value)}
                      placeholder="your.email@example.com"
                      className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!reminderEmail.trim() || !reminderEmail.includes('@')) {
                          showToast('Please enter a valid email address');
                          return;
                        }
                        handleSaveReminder('email', reminderEmail.trim());
                      }}
                      className="px-4 py-2 rounded-xl bg-[#1A3668] dark:bg-purple-600 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer transition-all"
                    >
                      Set Email Alert
                    </button>
                  </div>
                </div>
              )}

              {/* TAB 3: Cellphone / SMS / WhatsApp Notification */}
              {reminderTab === 'sms' && (
                <div className="space-y-3">
                  <p className="text-xs text-[#607494] dark:text-slate-400">
                    Choose your country code and mobile number for SMS notifications, or send a pre-filled reminder to WhatsApp:
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <select
                      value={reminderCountryCode}
                      onChange={(e) => setReminderCountryCode(e.target.value)}
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-2 text-xs font-bold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400 cursor-pointer"
                    >
                      {COUNTRY_CODES.map((c) => (
                        <option key={c.country} value={c.code}>
                          {c.flag} {c.country} ({c.code})
                        </option>
                      ))}
                    </select>

                    <input
                      type="tel"
                      value={reminderPhone}
                      onChange={(e) => setReminderPhone(e.target.value)}
                      placeholder="Mobile number"
                      className="sm:col-span-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (!reminderPhone.trim()) {
                          showToast('Please enter your mobile phone number');
                          return;
                        }
                        handleSaveReminder('sms', `${reminderCountryCode} ${reminderPhone.trim()}`);
                      }}
                      className="flex-1 py-2.5 px-3 rounded-xl bg-[#1A3668] dark:bg-purple-600 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>Save Mobile SMS Reminder</span>
                    </button>

                    <a
                      href={getWhatsAppReminderUrl()}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => handleSaveReminder('whatsapp', 'WhatsApp Alert')}
                      className="py-2.5 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <SocialPlatformIcon platform="whatsapp" className="w-4 h-4 shrink-0" />
                      <span>WhatsApp Alert</span>
                    </a>
                  </div>
                </div>
              )}

              {/* TAB 4: Browser Desktop / PWA Alert */}
              {reminderTab === 'browser' && (
                <div className="space-y-3">
                  <p className="text-xs text-[#607494] dark:text-slate-400">
                    Get a real-time pop-up notification on this computer or phone right when the event or stream is starting:
                  </p>

                  <button
                    type="button"
                    onClick={handleEnableBrowserNotification}
                    className="w-full py-3 px-4 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-xs cursor-pointer"
                  >
                    <BellRing className="w-4 h-4" />
                    <span>Enable Browser Web Notification</span>
                  </button>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-400">
                Stored safely in your device preferences
              </span>
              <button
                type="button"
                onClick={() => setReminderModalOpen(false)}
                className="px-4 py-1.5 rounded-full text-xs font-bold text-[#1A3668] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: MY SAVED REMINDERS LIST                                 */}
      {/* ============================================================== */}
      {myRemindersModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-[28px] shadow-2xl w-full max-w-md p-6 max-h-[85vh] overflow-y-auto border border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <BellRing className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                <h3 className="text-base font-bold text-[#1A3668] dark:text-white">
                  My Scheduled Reminders ({userReminders.length})
                </h3>
              </div>
              <button
                onClick={() => setMyRemindersModalOpen(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {userReminders.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                You haven't set any event reminders yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {userReminders.map((r) => (
                  <div
                    key={r.id}
                    className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <h4 className="font-bold text-[#1A3668] dark:text-white truncate mb-0.5">
                        {r.eventTitle}
                      </h4>
                      <div className="text-[11px] font-semibold text-[#607494] dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
                        <span>⏰ {r.convertedTimeStr}</span>
                        <span>·</span>
                        <span>{r.timingLabel}</span>
                        {r.targetContact && (
                          <>
                            <span>·</span>
                            <span className="truncate max-w-[140px] text-purple-700 dark:text-purple-400">
                              {r.targetContact}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <button
                      onClick={() => handleDeleteReminder(r.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-700 cursor-pointer"
                      title="Remove Reminder"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 1: ADD / EDIT EVENT FORM                                 */}
      {/* ============================================================== */}
      {eventModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-3 sm:p-4">
          <div className={`bg-white dark:bg-slate-900 rounded-[28px] shadow-xl w-full ${isExtendedDescEditor ? 'max-w-3xl lg:max-w-4xl' : 'max-w-2xl lg:max-w-3xl'} p-5 sm:p-7 max-h-[92vh] overflow-y-auto overscroll-contain border border-slate-100 dark:border-slate-800`}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-[#1A3668] dark:text-white">
                {editingEvent ? 'Edit Schedule Event' : 'Add Schedule Event'}
              </h3>
              <button
                onClick={() => setEventModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEvent} className="space-y-4">
              {/* Event Title */}
              <div>
                <label className="block text-xs font-bold text-[#526586] dark:text-slate-400 mb-1">
                  Event Title *
                </label>
                <input
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g. GMMTVNEXT: GENERATION HAPPY"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                />
              </div>

              {/* Date & Date Range Selection */}
              <div className="p-3.5 rounded-2xl bg-purple-50/60 dark:bg-purple-950/40 border border-purple-100 dark:border-purple-800 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <label className="flex items-center gap-1.5 text-xs font-bold text-purple-900 dark:text-purple-300">
                    <CalendarIcon className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                    <span>Event Schedule Date(s)</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={formIsMultiDay}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setFormIsMultiDay(checked);
                        if (checked && (!formEndDate || formEndDate <= formDate)) {
                          // Default to next day (2-day event)
                          const next = parseDateKey(formDate);
                          next.setDate(next.getDate() + 1);
                          setFormEndDate(toDateKey(next.getFullYear(), next.getMonth(), next.getDate()));
                        }
                      }}
                      className="w-4 h-4 rounded text-purple-600 focus:ring-purple-500 cursor-pointer"
                    />
                    <span className="text-xs font-bold text-purple-900 dark:text-purple-300">
                      Multi-day Event (2 or 3+ days)
                    </span>
                  </label>
                </div>

                {!formIsMultiDay ? (
                  <div>
                    <label className="block text-xs font-bold text-[#526586] dark:text-slate-400 mb-1">
                      Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={formDate}
                      onChange={(e) => setFormDate(e.target.value)}
                      className="w-full rounded-xl border border-purple-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                    />
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-[#526586] dark:text-slate-400 mb-1">
                          Start Date *
                        </label>
                        <input
                          type="date"
                          required
                          value={formDate}
                          onChange={(e) => {
                            setFormDate(e.target.value);
                            if (formEndDate && formEndDate < e.target.value) {
                              setFormEndDate(e.target.value);
                            }
                          }}
                          className="w-full rounded-xl border border-purple-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#526586] dark:text-slate-400 mb-1">
                          End Date *
                        </label>
                        <input
                          type="date"
                          required
                          min={formDate}
                          value={formEndDate}
                          onChange={(e) => setFormEndDate(e.target.value)}
                          className="w-full rounded-xl border border-purple-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                        />
                      </div>
                    </div>

                    {/* Quick set buttons for 2-day or 3-day events */}
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-bold text-[#607494] dark:text-slate-400">Quick set:</span>
                      <button
                        type="button"
                        onClick={() => {
                          const dt = parseDateKey(formDate);
                          dt.setDate(dt.getDate() + 1);
                          setFormEndDate(toDateKey(dt.getFullYear(), dt.getMonth(), dt.getDate()));
                        }}
                        className="px-2.5 py-1 rounded-lg text-xs font-bold bg-white dark:bg-slate-800 border border-purple-200 dark:border-slate-700 text-[#1A3668] dark:text-white hover:bg-purple-100 dark:hover:bg-purple-900/50 cursor-pointer shadow-2xs"
                      >
                        2 Days (e.g. Weekend)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const dt = parseDateKey(formDate);
                          dt.setDate(dt.getDate() + 2);
                          setFormEndDate(toDateKey(dt.getFullYear(), dt.getMonth(), dt.getDate()));
                        }}
                        className="px-2.5 py-1 rounded-lg text-xs font-bold bg-white dark:bg-slate-800 border border-purple-200 dark:border-slate-700 text-[#1A3668] dark:text-white hover:bg-purple-100 dark:hover:bg-purple-900/50 cursor-pointer shadow-2xs"
                      >
                        3 Days (e.g. 3-Day Showcase)
                      </button>
                    </div>

                    {formEndDate && formEndDate > formDate && (
                      <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-xs font-bold text-indigo-900 dark:text-indigo-200 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                        <span>✨ {getEventDaysCount(formDate, formEndDate)}-Day Event Duration:</span>
                        <span className="font-extrabold text-indigo-700 dark:text-indigo-300">
                          {formatEventFullDateRange(formDate, formEndDate)}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {/* Recurring Yearly Event Toggle (Birthdays & Anniversaries) */}
                <div className="pt-2.5 border-t border-purple-200/70 dark:border-purple-800/70 space-y-2.5">
                  <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={formIsRecurringYearly}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setFormIsRecurringYearly(checked);
                        if (checked) {
                          if (!editingEvent) {
                            setFormIsAllDay(true);
                            setShowTimeAdjuster(false);
                          }
                          if (
                            !formCategory ||
                            formCategory === 'Event' ||
                            formCategory === 'Birthday' ||
                            formCategory === 'Anniversary'
                          ) {
                            setFormCategory(
                              formRecurrenceType === 'birthday'
                                ? 'Birthday'
                                : formRecurrenceType === 'anniversary'
                                  ? 'Anniversary'
                                  : 'Event'
                            );
                          }
                        }
                      }}
                      className="w-4 h-4 rounded text-amber-500 focus:ring-amber-500 cursor-pointer"
                    />
                    <span className="text-xs font-bold text-purple-900 dark:text-purple-200 inline-flex items-center gap-1.5">
                      <RefreshCw className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                      <span>Recurring Yearly Event (Birthday / Anniversary)</span>
                    </span>
                  </label>

                  {formIsRecurringYearly && (
                    <div className="space-y-2">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setFormRecurrenceType('birthday');
                            if (!formCategory || formCategory === 'Event' || formCategory === 'Anniversary') {
                              setFormCategory('Birthday');
                            }
                          }}
                          className={`px-3 py-2 rounded-xl border-2 text-left transition-all cursor-pointer flex items-center gap-2 ${
                            formRecurrenceType === 'birthday'
                              ? 'border-amber-400 bg-gradient-to-r from-amber-50 to-yellow-50 dark:from-amber-950/60 dark:to-yellow-950/40 shadow-xs'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-amber-300'
                          }`}
                        >
                          <span className="text-lg leading-none shrink-0">🎂</span>
                          <div className="min-w-0">
                            <span className="block text-xs font-extrabold text-amber-900 dark:text-amber-200">
                              Birthday
                            </span>
                            <span className="block text-[10px] font-semibold text-amber-700/90 dark:text-amber-300/80 truncate">
                              Gold border · 🎂
                            </span>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setFormRecurrenceType('anniversary');
                            if (!formCategory || formCategory === 'Event' || formCategory === 'Birthday') {
                              setFormCategory('Anniversary');
                            }
                          }}
                          className={`px-3 py-2 rounded-xl border-2 text-left transition-all cursor-pointer flex items-center gap-2 ${
                            formRecurrenceType === 'anniversary'
                              ? 'border-red-500 bg-gradient-to-r from-rose-50 to-red-50 dark:from-rose-950/60 dark:to-red-950/40 shadow-xs'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-red-300'
                          }`}
                        >
                          <span className="inline-flex items-center -space-x-1 shrink-0">
                            <Heart className="w-4 h-4 text-red-500 fill-red-500" />
                            <Heart className="w-2.5 h-2.5 text-rose-400 fill-rose-400 -mt-2" />
                          </span>
                          <div className="min-w-0">
                            <span className="block text-xs font-extrabold text-red-800 dark:text-rose-200">
                              Anniversary
                            </span>
                            <span className="block text-[10px] font-semibold text-red-700/90 dark:text-rose-300/80 truncate">
                              Red border · ❤️
                            </span>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setFormRecurrenceType('yearly');
                            if (formCategory === 'Birthday' || formCategory === 'Anniversary') {
                              setFormCategory('Event');
                            }
                          }}
                          className={`px-3 py-2 rounded-xl border-2 text-left transition-all cursor-pointer flex items-center gap-2 ${
                            formRecurrenceType === 'yearly'
                              ? 'border-indigo-400 bg-indigo-50/80 dark:bg-indigo-950/50 shadow-xs'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-indigo-300'
                          }`}
                        >
                          <RefreshCw className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                          <div className="min-w-0">
                            <span className="block text-xs font-extrabold text-indigo-900 dark:text-indigo-200">
                              Yearly Event
                            </span>
                            <span className="block text-[10px] font-semibold text-indigo-700/85 dark:text-indigo-300/80 truncate">
                              Repeats annually
                            </span>
                          </div>
                        </button>
                      </div>

                      {/* Birth Year / Start Year for Automatic Yearly Age & Anniversary Increment */}
                      <div className="bg-white/80 dark:bg-slate-900/60 border border-purple-200/80 dark:border-purple-800/70 rounded-xl p-2.5 space-y-1.5">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <label className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                            {formRecurrenceType === 'birthday'
                              ? 'Birth Year (auto-updates age every year)'
                              : formRecurrenceType === 'anniversary'
                                ? 'Start / Debut Year (auto-updates 1st, 2nd, 3rd…)'
                                : 'Origin Year (optional auto-counter)'}
                          </label>
                          <input
                            type="number"
                            min={1900}
                            max={2100}
                            value={formOriginYear}
                            onChange={(e) => setFormOriginYear(e.target.value)}
                            placeholder={
                              formRecurrenceType === 'birthday'
                                ? 'e.g. 1994 or 1999'
                                : 'e.g. 2022'
                            }
                            className="w-full sm:w-40 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-400"
                          />
                        </div>
                        {(() => {
                          const yr = Number(formOriginYear.trim());
                          const refYear = formDate ? parseDateKey(formDate).getFullYear() : new Date().getFullYear();
                          if (Number.isInteger(yr) && yr >= 1900 && yr <= refYear) {
                            const countNow = refYear - yr;
                            const countNext = countNow + 1;
                            return (
                              <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                ✨ Auto-updating every year:{' '}
                                {formRecurrenceType === 'birthday'
                                  ? `${refYear} → Turns ${countNow} · ${refYear + 1} → Turns ${countNext}`
                                  : formRecurrenceType === 'anniversary'
                                    ? `${refYear} → ${formatOrdinal(countNow)} Anniversary · ${refYear + 1} → ${formatOrdinal(countNext)} Anniversary`
                                    : `${refYear} → Year ${countNow} · ${refYear + 1} → Year ${countNext}`}
                              </p>
                            );
                          }
                          return (
                            <p className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400">
                              Leave blank for auto-detection (Jimmy 1994, Sea 1999, JimmySea July 2022) or enter a year.
                            </p>
                          );
                        })()}
                      </div>

                      {formDate && (
                        <p className="text-[11px] font-semibold text-purple-800/90 dark:text-purple-300/90">
                          {formRecurrenceType === 'birthday'
                            ? `🎂 Repeats every year on ${MONTHS[parseDateKey(formDate).getMonth()]} ${parseDateKey(formDate).getDate()} with a gold border, cake badge & auto-updated age.`
                            : formRecurrenceType === 'anniversary'
                              ? `❤️ Repeats every year on ${MONTHS[parseDateKey(formDate).getMonth()]} ${parseDateKey(formDate).getDate()} with a red border, hearts badge & auto-updated anniversary count.`
                              : `🔁 Repeats automatically every year on ${MONTHS[parseDateKey(formDate).getMonth()]} ${parseDateKey(formDate).getDate()}.`}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Weekly Series Episode Auto-Generator (for adding EP 1–10 in one click) */}
                {!editingEvent && !formIsRecurringYearly && (
                  <div className="pt-2.5 border-t border-purple-200/70 dark:border-purple-800/70 space-y-2.5">
                    <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={formGenerateWeeklySeries}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setFormGenerateWeeklySeries(checked);
                          if (checked && (!formCategory || formCategory === 'Event')) {
                            setFormCategory('Series Broadcast');
                          }
                        }}
                        className="w-4 h-4 rounded text-purple-600 focus:ring-purple-500 cursor-pointer"
                      />
                      <span className="text-xs font-bold text-purple-900 dark:text-purple-200 inline-flex items-center gap-1.5">
                        <Tv className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                        <span>Auto-Generate Weekly Series Episodes (EP 1–10, etc.)</span>
                      </span>
                    </label>

                    {formGenerateWeeklySeries && (
                      <div className="bg-white/80 dark:bg-slate-900/60 border border-purple-200/80 dark:border-purple-800/70 rounded-xl p-3 space-y-2.5">
                        <div className="grid grid-cols-3 gap-2">
                          <div>
                            <label className="block text-[10.5px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                              Start EP #
                            </label>
                            <input
                              type="number"
                              min={1}
                              max={99}
                              value={formWeeklyStartEp}
                              onChange={(e) => setFormWeeklyStartEp(Math.max(1, Number(e.target.value) || 1))}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[10.5px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                              Total Episodes
                            </label>
                            <input
                              type="number"
                              min={2}
                              max={24}
                              value={formWeeklyTotalEps}
                              onChange={(e) =>
                                setFormWeeklyTotalEps(Math.min(24, Math.max(2, Number(e.target.value) || 2)))
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[10.5px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                              Every (Days)
                            </label>
                            <input
                              type="number"
                              min={1}
                              max={31}
                              value={formWeeklyIntervalDays}
                              onChange={(e) =>
                                setFormWeeklyIntervalDays(Math.min(31, Math.max(1, Number(e.target.value) || 7)))
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-white"
                            />
                          </div>
                        </div>
                        {formDate && (
                          <p className="text-[11px] font-semibold text-purple-800 dark:text-purple-300">
                            📺 Will create{' '}
                            <span className="font-extrabold">
                              EP.{formWeeklyStartEp} – EP.{formWeeklyStartEp + formWeeklyTotalEps - 1}
                            </span>{' '}
                            from <span className="font-bold">{formDate}</span> to{' '}
                            <span className="font-bold">
                              {addDaysToDateKey(formDate, (formWeeklyTotalEps - 1) * formWeeklyIntervalDays)}
                            </span>{' '}
                            (auto-updating episode numbers in title & hashtags).
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Time & Timezone Selection with Start Time, End Time, Scroll Wheel & All-Day Event Toggle */}
              <div>
                <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
                  <label className="text-xs font-bold text-[#526586] dark:text-slate-400 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                    <span>Time & Timezone ({is12Hour ? '12-Hour AM/PM' : '24-Hour'})</span>
                  </label>

                  <div className="flex items-center gap-2">
                    {/* All-Day Event Toggle Checkbox */}
                    <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200/80 dark:border-amber-800 text-amber-900 dark:text-amber-300 cursor-pointer select-none hover:bg-amber-100 dark:hover:bg-amber-900/40 transition-colors">
                      <input
                        type="checkbox"
                        checked={formIsAllDay}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setFormIsAllDay(checked);
                          if (checked) {
                            setShowTimeAdjuster(false);
                          }
                        }}
                        className="w-3.5 h-3.5 rounded text-amber-600 focus:ring-amber-500 cursor-pointer"
                      />
                      <span className="text-xs font-bold">☀️ All-Day Event</span>
                    </label>

                    {!formIsAllDay && (
                      <button
                        type="button"
                        onClick={() => setShowTimeAdjuster(!showTimeAdjuster)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-purple-600 dark:text-purple-400 hover:text-purple-800 dark:hover:text-purple-300 cursor-pointer"
                      >
                        <SlidersHorizontal className="w-3 h-3" />
                        <span>{showTimeAdjuster ? 'Hide Wheel' : 'Open Scroll Wheel'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {formIsAllDay ? (
                  <div className="p-3.5 rounded-2xl bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2.5">
                      <span className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-900/70 text-amber-600 dark:text-amber-300 flex items-center justify-center text-base font-bold shrink-0">
                        ☀️
                      </span>
                      <div>
                        <span className="font-bold text-amber-900 dark:text-amber-200 block text-xs sm:text-sm">
                          All-Day Event Schedule Active
                        </span>
                        <span className="text-amber-700 dark:text-amber-300/80 text-[11px]">
                          This event runs throughout the entire day without fixed start or end hours.
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFormIsAllDay(false)}
                      className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700 text-xs font-bold hover:bg-amber-50 cursor-pointer shrink-0"
                    >
                      Set specific time
                    </button>
                  </div>
                ) : (
                  <>
                {/* Start Time, End Time & Timezone Controls */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  {/* Start Time Input */}
                  <div className="sm:col-span-4">
                    <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                      Start Time *
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={formTime}
                        onFocus={() => setTimeAdjusterTarget('start')}
                        onChange={(e) => {
                          setFormTime(e.target.value);
                          setTimeAdjusterTarget('start');
                        }}
                        placeholder={is12Hour ? 'e.g. 6:00 PM' : 'e.g. 18:00'}
                        className={`w-full rounded-xl border bg-white dark:bg-slate-800 pl-3 pr-8 py-2 text-xs sm:text-sm font-semibold text-[#1A3668] dark:text-white focus:outline-none transition-colors ${
                          timeAdjusterTarget === 'start' && showTimeAdjuster
                            ? 'border-purple-500 ring-1 ring-purple-300/40'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setTimeAdjusterTarget('start');
                          setShowTimeAdjuster(true);
                        }}
                        title="Adjust Start Time with Scroll Wheel"
                        className={`absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer p-0.5 transition-colors ${
                          timeAdjusterTarget === 'start' && showTimeAdjuster
                            ? 'text-purple-600 dark:text-purple-400'
                            : 'text-slate-400 hover:text-purple-600'
                        }`}
                      >
                        <Clock className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* End Time Input (Optional) */}
                  <div className="sm:col-span-4">
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                        End Time (Optional)
                      </label>
                      {formEndTime && (
                        <button
                          type="button"
                          onClick={() => setFormEndTime('')}
                          className="text-[10px] font-bold text-rose-500 hover:text-rose-700 cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        type="text"
                        value={formEndTime}
                        onFocus={() => setTimeAdjusterTarget('end')}
                        onChange={(e) => {
                          setFormEndTime(e.target.value);
                          setTimeAdjusterTarget('end');
                        }}
                        placeholder={is12Hour ? 'e.g. 8:00 PM' : 'e.g. 20:00'}
                        className={`w-full rounded-xl border bg-white dark:bg-slate-800 pl-3 pr-8 py-2 text-xs sm:text-sm font-semibold text-[#1A3668] dark:text-white focus:outline-none transition-colors ${
                          timeAdjusterTarget === 'end' && showTimeAdjuster
                            ? 'border-purple-500 ring-1 ring-purple-300/40'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setTimeAdjusterTarget('end');
                          setShowTimeAdjuster(true);
                          if (!formEndTime) {
                            handleSetEndDuration(2);
                          }
                        }}
                        title="Adjust End Time with Scroll Wheel"
                        className={`absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer p-0.5 transition-colors ${
                          timeAdjusterTarget === 'end' && showTimeAdjuster
                            ? 'text-purple-600 dark:text-purple-400'
                            : 'text-slate-400 hover:text-purple-600'
                        }`}
                      >
                        <Clock className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Timezone Dropdown */}
                  <div className="sm:col-span-4">
                    <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                      Timezone
                    </label>
                    <select
                      value={formTimezone}
                      onChange={(e) => setFormTimezone(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs font-bold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400 cursor-pointer"
                    >
                      <optgroup label="Popular Fan Zones">
                        {ALL_TIMEZONES.filter((t) => t.category === 'Popular Fan Zones').map((tz) => (
                          <option key={tz.code} value={tz.code}>
                            {tz.label} ({tz.offset})
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="Asia & Pacific">
                        {ALL_TIMEZONES.filter((t) => t.category === 'Asia & Pacific').map((tz) => (
                          <option key={tz.code} value={tz.code}>
                            {tz.label} ({tz.offset})
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="Americas">
                        {ALL_TIMEZONES.filter((t) => t.category === 'Americas').map((tz) => (
                          <option key={tz.code} value={tz.code}>
                            {tz.label} ({tz.offset})
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="Europe, Africa & Middle East">
                        {ALL_TIMEZONES.filter((t) => t.category === 'Europe & Africa').map((tz) => (
                          <option key={tz.code} value={tz.code}>
                            {tz.label} ({tz.offset})
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="Custom">
                        <option value="CUSTOM">Custom Timezone...</option>
                      </optgroup>
                    </select>
                  </div>
                </div>

                {/* Interactive Time Scroll Wheel & Stepper with Start/End Target Switcher */}
                {showTimeAdjuster && (
                  <div className="mt-2.5 p-3 sm:p-3.5 rounded-2xl bg-purple-50/70 dark:bg-slate-800/80 border border-purple-100 dark:border-slate-700 animate-in fade-in duration-150">
                    {/* Top Switcher: Which time is being adjusted with the wheel */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-purple-100 dark:border-slate-700">
                      <div className="flex items-center gap-1.5 p-1 rounded-xl bg-white/90 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs">
                        <button
                          type="button"
                          onClick={() => setTimeAdjusterTarget('start')}
                          className={`px-3 py-1 rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                            timeAdjusterTarget === 'start'
                              ? 'bg-purple-600 text-white shadow-2xs'
                              : 'text-slate-600 dark:text-slate-400 hover:text-purple-600'
                          }`}
                        >
                          <Clock className="w-3 h-3" />
                          <span>Start: {formatTime12h(formTime)}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTimeAdjusterTarget('end');
                            if (!formEndTime) handleSetEndDuration(2);
                          }}
                          className={`px-3 py-1 rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                            timeAdjusterTarget === 'end'
                              ? 'bg-purple-600 text-white shadow-2xs'
                              : 'text-slate-600 dark:text-slate-400 hover:text-purple-600'
                          }`}
                        >
                          <Clock className="w-3 h-3" />
                          <span>End: {formEndTime ? formatTime12h(formEndTime) : 'Set End'}</span>
                        </button>
                      </div>

                      {/* Quick Duration Buttons (Set end time relative to start time) */}
                      <div className="flex items-center gap-1 flex-wrap">
                        <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 mr-0.5">
                          Set Duration:
                        </span>
                        {[1, 1.5, 2, 3, 4].map((hrs) => (
                          <button
                            key={hrs}
                            type="button"
                            onClick={() => handleSetEndDuration(hrs)}
                            className="px-2 py-0.5 rounded-md text-[10.5px] font-bold bg-white dark:bg-slate-700 hover:bg-purple-100 dark:hover:bg-purple-900/60 border border-slate-200 dark:border-slate-600 text-[#1A3668] dark:text-white cursor-pointer shadow-2xs active:scale-95 transition-all"
                            title={`Set end time to +${hrs} hr${hrs > 1 ? 's' : ''} after start time`}
                          >
                            +{hrs}h
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="text-center mb-1 text-[11px] font-semibold text-purple-700 dark:text-purple-300">
                      Adjusting <strong>{timeAdjusterTarget === 'start' ? 'Start Time' : 'End Time'}</strong>: Roll mouse wheel or click up/down
                    </div>

                    <div className="flex items-center justify-center gap-3 select-none py-1">
                      {/* HOUR WHEEL & STEPPER */}
                      <div className="flex flex-col items-center">
                        <button
                          type="button"
                          onClick={() => handleAdjustHour(1)}
                          className="w-10 h-6 rounded-t-lg bg-white dark:bg-slate-700 hover:bg-purple-100 dark:hover:bg-purple-900/60 border border-slate-200 dark:border-slate-600 flex items-center justify-center text-slate-600 dark:text-slate-200 cursor-pointer active:scale-95 transition-all shadow-2xs"
                          title="Increase Hour (or roll mouse wheel up)"
                        >
                          <ChevronUp className="w-4 h-4 stroke-[2.5]" />
                        </button>
                        <div
                          onWheel={(e) => {
                            e.preventDefault();
                            handleAdjustHour(e.deltaY < 0 ? 1 : -1);
                          }}
                          className="w-14 h-12 bg-white dark:bg-slate-900 border-x border-slate-200 dark:border-slate-600 flex flex-col items-center justify-center cursor-ns-resize shadow-inner group transition-colors hover:border-purple-400"
                          title="Roll mouse wheel here to scroll hour"
                        >
                          <span className="text-xl font-black text-[#1A3668] dark:text-white leading-none">
                            {is12Hour ? adjHour12 : String(adjHour24).padStart(2, '0')}
                          </span>
                          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mt-0.5">
                            Hour
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleAdjustHour(-1)}
                          className="w-10 h-6 rounded-b-lg bg-white dark:bg-slate-700 hover:bg-purple-100 dark:hover:bg-purple-900/60 border border-slate-200 dark:border-slate-600 flex items-center justify-center text-slate-600 dark:text-slate-200 cursor-pointer active:scale-95 transition-all shadow-2xs"
                          title="Decrease Hour (or roll mouse wheel down)"
                        >
                          <ChevronDown className="w-4 h-4 stroke-[2.5]" />
                        </button>
                      </div>

                      <span className="text-2xl font-black text-slate-400 dark:text-slate-500 pb-2">:</span>

                      {/* MINUTE WHEEL & STEPPER */}
                      <div className="flex flex-col items-center">
                        <button
                          type="button"
                          onClick={() => handleAdjustMinute(5)}
                          className="w-10 h-6 rounded-t-lg bg-white dark:bg-slate-700 hover:bg-purple-100 dark:hover:bg-purple-900/60 border border-slate-200 dark:border-slate-600 flex items-center justify-center text-slate-600 dark:text-slate-200 cursor-pointer active:scale-95 transition-all shadow-2xs"
                          title="+5 Minutes (or roll mouse wheel up)"
                        >
                          <ChevronUp className="w-4 h-4 stroke-[2.5]" />
                        </button>
                        <div
                          onWheel={(e) => {
                            e.preventDefault();
                            handleAdjustMinute(e.deltaY < 0 ? 5 : -5);
                          }}
                          className="w-14 h-12 bg-white dark:bg-slate-900 border-x border-slate-200 dark:border-slate-600 flex flex-col items-center justify-center cursor-ns-resize shadow-inner group transition-colors hover:border-purple-400"
                          title="Roll mouse wheel here to scroll minutes"
                        >
                          <span className="text-xl font-black text-[#1A3668] dark:text-white leading-none">
                            {String(adjMinute).padStart(2, '0')}
                          </span>
                          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mt-0.5">
                            Min
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleAdjustMinute(-5)}
                          className="w-10 h-6 rounded-b-lg bg-white dark:bg-slate-700 hover:bg-purple-100 dark:hover:bg-purple-900/60 border border-slate-200 dark:border-slate-600 flex items-center justify-center text-slate-600 dark:text-slate-200 cursor-pointer active:scale-95 transition-all shadow-2xs"
                          title="-5 Minutes (or roll mouse wheel down)"
                        >
                          <ChevronDown className="w-4 h-4 stroke-[2.5]" />
                        </button>
                      </div>

                      {/* AM / PM SELECTOR (Only rendered in 12-Hour mode) */}
                      {is12Hour && (
                        <div className="flex flex-col gap-1.5 ml-2">
                          <button
                            type="button"
                            onClick={() => handleSetAmPm('AM')}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                              adjPeriod === 'AM'
                                ? 'bg-purple-600 text-white shadow-xs scale-105'
                                : 'bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-600 hover:bg-purple-50'
                            }`}
                          >
                            AM
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSetAmPm('PM')}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                              adjPeriod === 'PM'
                                ? 'bg-purple-600 text-white shadow-xs scale-105'
                                : 'bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-600 hover:bg-purple-50'
                            }`}
                          >
                            PM
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Quick Preset Pills */}
                    <div className="mt-3 pt-2.5 border-t border-purple-100 dark:border-slate-700">
                      <span className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1.5">
                        Quick Times for {timeAdjusterTarget === 'start' ? 'Start' : 'End'}:
                      </span>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {(is12Hour
                          ? ['10:00 AM', '12:00 PM', '2:00 PM', '4:00 PM', '6:00 PM', '7:00 PM', '8:00 PM', '9:30 PM']
                          : ['10:00', '12:00', '14:00', '16:00', '18:00', '19:00', '20:00', '21:30']
                        ).map((preset) => {
                          const activeVal = timeAdjusterTarget === 'start' ? formTime : formEndTime;
                          return (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => setTargetTimeValue(preset)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                                activeVal.toLowerCase().startsWith(preset.toLowerCase())
                                  ? 'bg-purple-600 text-white border-purple-600 shadow-2xs'
                                  : 'bg-white dark:bg-slate-700 text-[#1A3668] dark:text-slate-200 border-slate-200 dark:border-slate-600 hover:bg-purple-50'
                              }`}
                            >
                              {preset}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* Live Formatted Summary Line */}
                {(formTime || formEndTime) && (
                  <div className="mt-2 text-[11.5px] font-semibold text-purple-700 dark:text-purple-300 flex items-center gap-2 px-1 flex-wrap">
                    <Clock className="w-3.5 h-3.5 shrink-0 text-purple-600 dark:text-purple-400" />
                    <span>
                      Displays as:{' '}
                      <strong className="font-extrabold text-[#1A3668] dark:text-white">
                        {formatTime12h(formTime)}
                        {formEndTime ? ` – ${formatTime12h(formEndTime)}` : ''}{' '}
                        {formTimezone !== 'CUSTOM' ? formTimezone : customTimezone || 'UTC'}
                      </strong>
                    </span>
                    {getEventTimeDurationLabel(formTime, formEndTime) && (
                      <span className="text-[10px] font-extrabold text-purple-700 dark:text-purple-300 bg-purple-100 dark:bg-purple-950 px-2 py-0.5 rounded-full border border-purple-200 dark:border-purple-800">
                        ✨ {getEventTimeDurationLabel(formTime, formEndTime)}
                      </span>
                    )}
                  </div>
                )}

                {formTimezone === 'CUSTOM' && (
                  <input
                    type="text"
                    value={customTimezone}
                    onChange={(e) => setCustomTimezone(e.target.value)}
                    placeholder="e.g. NZST, CEST, Dubai (GST)"
                    className="mt-2 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                  />
                )}

                {selectedTzObj && formTimezone !== 'CUSTOM' && (
                  <div className="flex items-center gap-1 text-[11px] font-medium text-[#607494] dark:text-slate-400 mt-1 px-1">
                    <Globe className="w-3 h-3 text-purple-500 shrink-0" />
                    <span className="truncate">{selectedTzObj.region}</span>
                  </div>
                )}
                  </>
                )}
              </div>

              {/* Members Involved */}
              <div>
                <label className="block text-xs font-bold text-[#526586] dark:text-slate-400 mb-1.5">
                  Members Involved
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {settings.members.map((m) => {
                    const checked = formMembers.includes(m.id);
                    return (
                      <button
                        type="button"
                        key={m.id}
                        onClick={() => {
                          setFormMembers((prev) =>
                            prev.includes(m.id)
                              ? prev.filter((id) => id !== m.id)
                              : [...prev, m.id]
                          );
                        }}
                        style={{
                          backgroundColor: checked
                            ? isDarkMode
                              ? '#1E293B'
                              : m.pillBg
                            : isDarkMode
                            ? '#0F172A'
                            : '#F8FAFC',
                          borderColor: checked ? m.pillBorder : isDarkMode ? '#334155' : '#E2E8F0'
                        }}
                        className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl border text-xs font-bold text-[#1A3668] dark:text-white transition-all cursor-pointer"
                      >
                        <span>{m.emoji}</span>
                        <span className="truncate">{m.name}</span>
                        {checked && <Check className="w-3.5 h-3.5 text-purple-700 dark:text-purple-400 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Event Posters & Photo Media Manager (Supports Multiple Posters & Photos) */}
              <div className="p-3.5 rounded-2xl bg-purple-50/60 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-purple-200/80 dark:bg-purple-900/80 text-purple-700 dark:text-purple-300 flex items-center justify-center">
                      <FileImage className="w-4 h-4" />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-[#1A3668] dark:text-white flex items-center gap-1.5">
                        <span>Event Posters & Photo Media</span>
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-900/80 text-purple-800 dark:text-purple-200 border border-purple-200 dark:border-purple-800">
                          {formPosterUrls.length} {formPosterUrls.length === 1 ? 'photo' : 'photos'}
                        </span>
                      </label>
                      <p className="text-[10.5px] font-medium text-[#607494] dark:text-slate-400">
                        Add promotional posters, seating maps, schedule infographics, or benefits charts.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setShowBatchPosterUrlInput(!showBatchPosterUrlInput)}
                      className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-300 hover:bg-purple-50 text-[11px] font-bold cursor-pointer transition-colors"
                    >
                      {showBatchPosterUrlInput ? 'Hide Batch URLs' : 'Paste Multiple URLs'}
                    </button>
                    {formPosterUrls.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm('Remove all photos for this event?')) {
                            setFormPosterUrls([]);
                            setFormPosterUrl('');
                          }
                        }}
                        className="text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline px-2 py-1 cursor-pointer"
                      >
                        Clear All
                      </button>
                    )}
                  </div>
                </div>

                {/* Batch URLs Textarea (Collapsible) */}
                {showBatchPosterUrlInput && (
                  <div className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-purple-200 dark:border-purple-800 space-y-2 animate-in fade-in duration-150">
                    <label className="block text-[11px] font-bold text-[#1A3668] dark:text-slate-300">
                      Paste Multiple Image URLs (One URL per line):
                    </label>
                    <textarea
                      rows={3}
                      value={draftBatchPosterUrls}
                      onChange={(e) => setDraftBatchPosterUrls(e.target.value)}
                      placeholder={'https://example.com/poster1.jpg\nhttps://example.com/seating-map.jpg\nhttps://example.com/benefits-chart.jpg'}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 text-xs font-mono text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                    />
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-slate-400">
                        URLs will be added to the event photo list.
                      </span>
                      <button
                        type="button"
                        onClick={handleApplyBatchPosterUrls}
                        style={{ backgroundColor: currentAccent.colorHex }}
                        className="px-3.5 py-1.5 rounded-lg text-xs font-bold text-white shadow-xs cursor-pointer hover:opacity-90"
                      >
                        + Add All URLs
                      </button>
                    </div>
                  </div>
                )}

                {/* Add Photo by URL or File Upload */}
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="flex-1 flex gap-1.5">
                    <input
                      type="url"
                      value={formNewPosterUrlInput}
                      onChange={(e) => setFormNewPosterUrlInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddPosterUrl();
                        }
                      }}
                      placeholder="Paste image link URL (https://...)"
                      className="flex-1 rounded-xl border border-purple-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                    />
                    <button
                      type="button"
                      onClick={handleAddPosterUrl}
                      disabled={!formNewPosterUrlInput.trim()}
                      className="px-3.5 py-2 rounded-xl bg-purple-100 hover:bg-purple-200 dark:bg-purple-900/60 dark:hover:bg-purple-800/80 text-purple-700 dark:text-purple-300 disabled:opacity-40 text-xs font-bold cursor-pointer shrink-0 transition-colors"
                    >
                      + Add URL
                    </button>
                  </div>

                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handlePosterFileUpload}
                    accept="image/*"
                    multiple
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={isCompressingPoster}
                    onClick={() => fileInputRef.current?.click()}
                    className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer shrink-0 inline-flex items-center justify-center gap-1.5 shadow-xs transition-all active:scale-95"
                  >
                    {isCompressingPoster ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Optimizing...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-3.5 h-3.5" />
                        <span>Upload File(s)</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Thumbnails Gallery Management */}
                {formPosterUrls.length === 0 ? (
                  <div className="py-6 px-4 rounded-xl border border-dashed border-purple-200 dark:border-purple-800/60 bg-white/50 dark:bg-slate-800/50 text-center flex flex-col items-center justify-center gap-1.5">
                    <ImageIcon className="w-6 h-6 text-purple-400 opacity-60" />
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      No posters or photos added yet.
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Upload from your device (you can select multiple files) or paste web links.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 max-h-64 overflow-y-auto pr-1">
                      {formPosterUrls.map((pUrl, idx) => (
                        <div
                          key={idx}
                          className={`group relative rounded-xl overflow-hidden bg-white dark:bg-slate-800 border-2 transition-all p-1.5 flex flex-col justify-between ${
                            idx === 0
                              ? 'border-purple-500 ring-2 ring-purple-300/50 dark:ring-purple-900 shadow-sm'
                              : 'border-slate-200 dark:border-slate-700 hover:border-purple-300'
                          }`}
                        >
                          {/* Image preview with click to enlarge */}
                          <div
                            onClick={() => setEnlargedPhoto({
                              url: pUrl,
                              title: `${formTitle || 'Event Photo'} (#${idx + 1})`,
                              photos: formPosterUrls,
                              currentIndex: idx
                            })}
                            className="relative w-full h-24 rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-900 cursor-pointer flex items-center justify-center mb-1.5"
                            title="Click to preview full size"
                          >
                            <img src={pUrl} alt={`Photo #${idx + 1}`} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                            {/* Badges on preview */}
                            <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded-md bg-black/70 text-white text-[9px] font-black">
                              #{idx + 1}
                            </span>
                            {idx === 0 && (
                              <span className="absolute top-1 right-1 px-1.5 py-0.5 rounded-md bg-purple-600 text-white text-[9px] font-black uppercase tracking-wider shadow-xs">
                                Cover
                              </span>
                            )}
                            <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                              <Maximize2 className="w-4 h-4" />
                            </div>
                          </div>

                          {/* Control buttons row */}
                          <div className="flex items-center justify-between gap-1 pt-1 border-t border-slate-100 dark:border-slate-700/80">
                            <div className="flex items-center gap-1">
                              {idx > 0 && (
                                <button
                                  type="button"
                                  onClick={() => handleSetCoverPoster(idx)}
                                  className="text-[10px] font-bold text-purple-700 dark:text-purple-300 hover:bg-purple-50 dark:hover:bg-purple-950/60 px-1.5 py-0.5 rounded border border-purple-200 dark:border-purple-800 cursor-pointer"
                                  title="Set as main cover poster"
                                >
                                  Make Cover
                                </button>
                              )}
                              {idx > 0 && (
                                <button
                                  type="button"
                                  onClick={() => handleMovePoster(idx, idx - 1)}
                                  className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 cursor-pointer"
                                  title="Move earlier"
                                >
                                  <ChevronLeft className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {idx < formPosterUrls.length - 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleMovePoster(idx, idx + 1)}
                                  className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 cursor-pointer"
                                  title="Move later"
                                >
                                  <ChevronRight className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => handleRemovePoster(idx)}
                              className="p-1 rounded hover:bg-rose-50 text-rose-500 dark:hover:bg-rose-950/60 cursor-pointer"
                              title="Delete photo"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <p className="text-[10px] text-slate-400 px-0.5">
                      💡 Tip: Photo #1 is displayed as the primary cover. You can reorder photos using the arrow buttons or click "Make Cover".
                    </p>
                  </div>
                )}

                {/* Poster Display Fit (Fit vs Fill) */}
                <div className="flex items-center justify-between p-3 rounded-2xl bg-purple-50/70 dark:bg-purple-950/40 border border-purple-200/70 dark:border-purple-800/60 flex-wrap gap-2">
                  <div className="flex flex-col">
                    <span className="text-xs font-extrabold text-[#1A3668] dark:text-white">
                      Poster Display Fit
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      "Fit" shows 100% of the poster without cropping top/bottom text or cast.
                    </span>
                  </div>
                  <div className="inline-flex rounded-xl bg-white dark:bg-slate-800 p-0.5 border border-slate-200 dark:border-slate-700 shadow-2xs">
                    <button
                      type="button"
                      onClick={() => setFormPosterFit('contain')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        formPosterFit === 'contain'
                          ? 'bg-purple-600 text-white shadow-2xs font-extrabold'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      Fit (No Crop)
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormPosterFit('cover')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        formPosterFit === 'cover'
                          ? 'bg-purple-600 text-white shadow-2xs font-extrabold'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      Fill (Cover)
                    </button>
                  </div>
                </div>
              </div>

              {/* Location & Category */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#526586] dark:text-slate-400 mb-1">
                    Location / Venue
                  </label>
                  <input
                    type="text"
                    value={formLocation}
                    onChange={(e) => setFormLocation(e.target.value)}
                    placeholder="e.g. UNION HALL, UNION MALL"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#526586] dark:text-slate-400 mb-1">
                    Category
                  </label>
                  <input
                    type="text"
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    placeholder="Event / Broadcast / Fan Event"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                  />
                </div>
              </div>

              {/* Google Maps Location Link */}
              <div className="p-3 rounded-2xl bg-sky-50/60 dark:bg-sky-950/40 border border-sky-100 dark:border-sky-800 space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-1 text-xs font-bold text-sky-900 dark:text-sky-300">
                    <MapPin className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                    <span>Google Maps Location Link</span>
                  </label>
                  {formLocation.trim() && (
                    <button
                      type="button"
                      onClick={handleAutoGenerateMapsLink}
                      className="text-[11px] font-bold text-sky-700 dark:text-sky-400 hover:text-sky-900 underline cursor-pointer"
                    >
                      + Auto-fill from venue name
                    </button>
                  )}
                </div>

                <input
                  type="url"
                  value={formLocationUrl}
                  onChange={(e) => setFormLocationUrl(e.target.value)}
                  placeholder="https://maps.app.goo.gl/... or https://maps.google.com/..."
                  className="w-full rounded-xl border border-sky-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-sky-400"
                />
              </div>

              {/* Where to Watch (Streaming Links) with Automatic Website Detection */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Tv className="w-3.5 h-3.5 text-red-500" />
                    <label className="text-xs font-bold text-[#1A3668] dark:text-white">
                      Where to Watch (Streaming Links)
                    </label>
                  </div>
                  <span className="text-[11px] font-semibold text-slate-400">
                    {formWatchPlatforms.length} added
                  </span>
                </div>

                {/* Quick Add Presets Bar */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10.5px] font-bold text-slate-400">Quick add presets:</span>
                  {STREAMING_PLATFORM_PRESETS.map((p, idx) => {
                    const isTrailerPreset = p.platform === 'Trailer' || p.name.includes('Trailer');
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setNewPlatformName(p.name);
                          setNewPlatformType(p.platform);
                          setNewPlatformUrl(p.defaultUrl);
                        }}
                        className={`inline-flex items-center gap-1.5 text-[10.5px] font-bold px-2 py-0.5 rounded-md border cursor-pointer transition-colors shadow-2xs ${
                          isTrailerPreset
                            ? 'bg-amber-50 dark:bg-amber-950/70 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200 hover:bg-amber-100'
                            : 'bg-white dark:bg-slate-700 border-slate-200 dark:border-slate-600 text-[#1A3668] dark:text-white hover:bg-purple-50 dark:hover:bg-purple-950/60'
                        }`}
                      >
                        <SocialPlatformIcon platform={p.platform} url={p.defaultUrl} className="w-3.5 h-3.5 shrink-0" />
                        <span>{p.name === 'Official Trailer' ? 'Official Trailer' : `${p.name} ${p.platform}`}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Auto-detected website indicator badge */}
                {newPlatformUrl.trim() && (() => {
                  const detected = detectPlatformFromUrl(newPlatformUrl);
                  return (
                    <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-purple-50 dark:bg-purple-950/60 border border-purple-200 dark:border-purple-800 text-[11px] text-purple-700 dark:text-purple-300 animate-in fade-in duration-150">
                      <div className="flex items-center gap-1.5 min-w-0 truncate">
                        <SocialPlatformIcon platform={detected.platform} url={newPlatformUrl} className="w-4 h-4 shrink-0" />
                        <span className="truncate">
                          Auto-detected website: <strong>{detected.platform}</strong> · Channel: <strong>{detected.name}</strong>
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleAddWatchPlatform()}
                        className="text-[11px] font-bold text-purple-700 dark:text-purple-300 underline hover:text-purple-900 dark:hover:text-purple-100 cursor-pointer shrink-0 ml-2"
                      >
                        + Add Now
                      </button>
                    </div>
                  );
                })()}

                {/* Input Fields: URL input first for effortless paste & auto-detect */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <div className="sm:col-span-6 flex gap-1.5">
                    <input
                      type="url"
                      value={newPlatformUrl}
                      onChange={(e) => handleWatchUrlChange(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddWatchPlatform();
                        }
                      }}
                      placeholder="Paste link URL (e.g. YouTube, Facebook, X Space, WeTV)..."
                      className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-700 px-3 py-1.5 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400 placeholder:text-slate-400"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <input
                      type="text"
                      value={newPlatformName}
                      onChange={(e) => setNewPlatformName(e.target.value)}
                      placeholder="Channel / Host (Auto-filled)"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-700 px-2.5 py-1.5 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                      title="Channel or Host name (auto-filled from link)"
                    />
                  </div>
                  <div className="sm:col-span-3 flex gap-1.5">
                    <input
                      type="text"
                      value={newPlatformType}
                      onChange={(e) => setNewPlatformType(e.target.value)}
                      placeholder="Platform (Auto-filled)"
                      className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-700 px-2.5 py-1.5 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                      title="Platform / Website name (auto-filled from link)"
                    />
                    <button
                      type="button"
                      onClick={() => handleAddWatchPlatform()}
                      disabled={!newPlatformUrl.trim()}
                      className="px-3.5 py-1.5 rounded-xl bg-[#1A3668] hover:bg-[#13284f] dark:bg-purple-600 dark:hover:bg-purple-700 text-white text-xs font-bold shrink-0 cursor-pointer disabled:opacity-40 transition-colors shadow-xs active:scale-95"
                    >
                      + Add
                    </button>
                  </div>
                </div>

                {formWatchPlatforms.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {formWatchPlatforms.map((wp) => {
                      const isTrailer = (wp.platform || '').toLowerCase().includes('trailer') ||
                        (wp.name || '').toLowerCase().includes('trailer') ||
                        (wp.platform || '').toLowerCase().includes('teaser') ||
                        (wp.name || '').toLowerCase().includes('teaser');
                      return (
                        <div
                          key={wp.id}
                          className={`flex items-center justify-between p-2 rounded-xl border text-xs font-semibold shadow-2xs ${
                            isTrailer
                              ? 'bg-amber-50/70 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800'
                              : 'bg-white dark:bg-slate-700 border-slate-200 dark:border-slate-600'
                          }`}
                        >
                          <div className="flex items-center gap-2 truncate">
                            <SocialPlatformIcon
                              platform={wp.platform || wp.name}
                              url={wp.url}
                              className="w-4 h-4 shrink-0"
                            />
                            <span className="font-bold text-[#1A3668] dark:text-white">{wp.name}</span>
                            <span className="text-slate-400">·</span>
                            <span className="text-[#607494] dark:text-slate-300">{wp.platform}</span>
                            <span className="text-slate-400">·</span>
                            <span className="text-[11px] text-slate-400 truncate max-w-[200px]">{wp.url}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveWatchPlatform(wp.id)}
                            className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer transition-colors"
                            title="Remove streaming link"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Description */}
              <div className="space-y-2 p-3.5 rounded-2xl bg-slate-50/80 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                    <label className="text-xs font-bold text-[#1A3668] dark:text-slate-200">
                      Event Description & Announcement Details
                    </label>
                  </div>

                  <div className="flex items-center gap-2">
                    {/* Character and Line Counter */}
                    <span className="text-[11px] font-semibold text-slate-400">
                      {formDescription.split('\n').filter(Boolean).length} lines · {formDescription.length} chars
                    </span>

                    {/* Toggle Extended Height */}
                    <button
                      type="button"
                      onClick={() => setIsExtendedDescEditor(!isExtendedDescEditor)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-purple-100 dark:bg-purple-950/70 hover:bg-purple-200 dark:hover:bg-purple-900 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 transition-colors cursor-pointer"
                      title={isExtendedDescEditor ? "Switch to standard height" : "Extend editor height for long text"}
                    >
                      {isExtendedDescEditor ? (
                        <>
                          <Minimize2 className="w-3 h-3" />
                          <span>Standard View</span>
                        </>
                      ) : (
                        <>
                          <Maximize2 className="w-3 h-3" />
                          <span>Extended View</span>
                        </>
                      )}
                    </button>

                    {/* Open Dedicated Fullscreen/Split-View Editor */}
                    <button
                      type="button"
                      onClick={() => {
                        setFullEditorTab('editor');
                        setShowFullDescEditorModal(true);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-white dark:bg-slate-700 hover:bg-slate-100 dark:hover:bg-slate-600 text-[#1A3668] dark:text-white border border-slate-200 dark:border-slate-600 shadow-2xs transition-colors cursor-pointer"
                      title="Open full distraction-free editor with live preview"
                    >
                      <Expand className="w-3 h-3 text-purple-600 dark:text-purple-400" />
                      <span>Full Editor</span>
                    </button>
                  </div>
                </div>

                {/* Quick Announcement Section Badges / Starters */}
                <div className="flex items-center gap-1.5 flex-wrap py-0.5">
                  <span className="text-[10px] font-bold text-slate-400">Quick inserts:</span>
                  {[
                    { label: 'Online Reg', snippet: '\n[🚨 รอบ Online Registration]\n📌 เงื่อนไข:\n🔗 https://...\n📅 ระยะเวลาลงทะเบียน: \n🎁 สิทธิพิเศษ: \n' },
                    { label: 'On-Site Reg', snippet: '\n[🚨 รอบ On-Site Registration]\n📌 เงื่อนไข:\n📍 สถานที่: \n📅 ระยะเวลา: \n🎁 สิทธิพิเศษ: \n' },
                    { label: 'Terms & Conditions', snippet: '\n📌 เงื่อนไขและกติกา:\n- \n' },
                    { label: 'Privileges / Perks', snippet: '\n🎁 สิทธิพิเศษสำหรับผู้เข้าร่วม:\n- \n' },
                    { label: 'Winner Announcement', snippet: '\n📅 ประกาศรายชื่อผู้โชคดี: \n' },
                    { label: 'Divider Line', snippet: '\n\n---\n\n' },
                  ].map((preset, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setFormDescription((prev) => (prev ? `${prev.trimEnd()}${preset.snippet}` : preset.snippet.trimStart()))}
                      className="text-[10.5px] font-bold px-2 py-0.5 rounded-md bg-white dark:bg-slate-700 hover:bg-purple-50 dark:hover:bg-purple-950/60 text-[#1A3668] dark:text-slate-200 border border-slate-200/80 dark:border-slate-600 transition-colors cursor-pointer"
                    >
                      + {preset.label}
                    </button>
                  ))}
                </div>

                <div className="relative">
                  <textarea
                    rows={isExtendedDescEditor ? 14 : 7}
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    placeholder="Enter or paste detailed announcement (e.g. registration tiers, ticket rules, hashtag guidelines, schedule details). Drag bottom-right corner to freely resize height anytime..."
                    className={`w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-3 text-sm font-semibold text-[#1A3668] dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-400/50 focus:border-purple-500 transition-all leading-relaxed resize-y ${
                      isExtendedDescEditor ? 'min-h-[280px]' : 'min-h-[150px]'
                    }`}
                  />
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-400 px-1 flex-wrap gap-2">
                  <span>💡 Preserves line breaks, links, emojis & bullet points. Type <code className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold">---</code> on its own line for a clean divider.</span>
                  {formDescription && (
                    <button
                      type="button"
                      onClick={() => setFormDescription('')}
                      className="text-rose-500 hover:text-rose-700 underline cursor-pointer"
                    >
                      Clear description
                    </button>
                  )}
                </div>
              </div>

              {/* Official Hashtags with Quick Add Pills */}
              <OfficialHashtagPicker
                value={formHashtags}
                onChange={setFormHashtags}
                onShowToast={showToast}
              />

              {/* Link */}
              <div>
                <label className="block text-xs font-bold text-[#526586] dark:text-slate-400 mb-1">
                  More Info / Official Announcement Link (Optional)
                </label>
                <input
                  type="url"
                  value={formLink}
                  onChange={(e) => setFormLink(e.target.value)}
                  placeholder="https://x.com/... or official ticket link"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                />
              </div>

              {/* Registration / Ticket Period Section */}
              <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-50/70 to-teal-50/60 dark:from-emerald-950/40 dark:to-teal-950/30 border border-emerald-200/80 dark:border-emerald-800 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={formHasRegistration}
                      onChange={(e) => setFormHasRegistration(e.target.checked)}
                      className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-emerald-300 dark:border-slate-700 cursor-pointer"
                    />
                    <div className="flex items-center gap-1.5">
                      <Ticket className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span className="text-xs font-bold text-emerald-950 dark:text-emerald-200">
                        Include Registration / Ticket Period
                      </span>
                    </div>
                  </label>
                  {formHasRegistration && (
                    <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-200/80 dark:bg-emerald-900/80 text-emerald-900 dark:text-emerald-200">
                      Registration Enabled
                    </span>
                  )}
                </div>

                <p className="text-[11px] font-medium text-emerald-800 dark:text-emerald-300/80">
                  Specify registration or ticket sales dates (e.g. raffle registration window, ticket pre-sales, or form signups) before the main event.
                </p>

                {formHasRegistration && (
                  <div className="space-y-3 pt-2 border-t border-emerald-200/60 dark:border-emerald-800/60">
                    {/* Registration Start & End Dates */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-emerald-900 dark:text-emerald-200 mb-1">
                          Registration Opens (Start Date) *
                        </label>
                        <input
                          type="date"
                          required={formHasRegistration}
                          value={formRegStartDate}
                          onChange={(e) => {
                            setFormRegStartDate(e.target.value);
                            if (formRegEndDate && formRegEndDate < e.target.value) {
                              setFormRegEndDate(e.target.value);
                            }
                          }}
                          className="w-full rounded-xl border border-emerald-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-emerald-900 dark:text-emerald-200 mb-1">
                          Registration Closes (End Date)
                        </label>
                        <input
                          type="date"
                          min={formRegStartDate}
                          value={formRegEndDate}
                          onChange={(e) => setFormRegEndDate(e.target.value)}
                          className="w-full rounded-xl border border-emerald-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    </div>

                    {/* Registration Times & Timezone */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-bold text-emerald-900 dark:text-emerald-200 mb-1">
                          Open Time (Optional)
                        </label>
                        <input
                          type="text"
                          value={formRegStartTime}
                          onChange={(e) => setFormRegStartTime(e.target.value)}
                          placeholder={is12Hour ? 'e.g. 10:00 AM' : 'e.g. 10:00'}
                          className="w-full rounded-xl border border-emerald-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-emerald-900 dark:text-emerald-200 mb-1">
                          Close Time (Optional)
                        </label>
                        <input
                          type="text"
                          value={formRegEndTime}
                          onChange={(e) => setFormRegEndTime(e.target.value)}
                          placeholder={is12Hour ? 'e.g. 6:00 PM' : 'e.g. 18:00'}
                          className="w-full rounded-xl border border-emerald-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-emerald-900 dark:text-emerald-200 mb-1">
                          Timezone
                        </label>
                        <select
                          value={formRegTimezone}
                          onChange={(e) => setFormRegTimezone(e.target.value)}
                          className="w-full rounded-xl border border-emerald-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1.5 text-xs font-bold text-[#1A3668] dark:text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                        >
                          {ALL_TIMEZONES.slice(0, 15).map((tz) => (
                            <option key={tz.code} value={tz.code}>
                              {tz.code} ({tz.offset})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Registration Link / Form URL */}
                    <div>
                      <label className="block text-[11px] font-bold text-emerald-900 dark:text-emerald-200 mb-1">
                        Registration / Ticket Link (URL)
                      </label>
                      <input
                        type="text"
                        value={formRegUrl}
                        onChange={(e) => setFormRegUrl(e.target.value)}
                        placeholder="https://... or domain (Google Form, ThaiTicketMajor, Ticketmelon)"
                        className="w-full rounded-xl border border-emerald-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    {/* Registration Instructions / Notes */}
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1 flex-wrap">
                        <label className="block text-[11px] font-bold text-emerald-900 dark:text-emerald-200">
                          Instructions / Guidelines (Optional)
                        </label>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-semibold text-emerald-800/80 dark:text-emerald-300/80">Box Size</span>
                          <input
                            type="range"
                            min={88}
                            max={420}
                            step={16}
                            value={notesEditorHeights.registration}
                            onChange={(e) => setNotesEditorHeights((prev) => ({ ...prev, registration: Number(e.target.value) }))}
                            className="w-20 h-1.5 accent-emerald-600 cursor-pointer"
                            title="Slide to adjust editor height (or drag bottom-right corner)"
                          />
                          <button
                            type="button"
                            onClick={() => setNotesEditorHeights((prev) => ({ ...prev, registration: prev.registration > 200 ? 112 : 280 }))}
                            className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 text-emerald-800 dark:text-emerald-300 border border-emerald-300/80 dark:border-emerald-700 hover:bg-emerald-50 cursor-pointer"
                          >
                            {notesEditorHeights.registration > 200 ? 'Compact' : 'Expand'}
                          </button>
                        </div>
                      </div>
                      <textarea
                        value={formRegNotes}
                        onChange={(e) => setFormRegNotes(e.target.value)}
                        onMouseUp={(e) => {
                          const h = Math.round(e.currentTarget.offsetHeight);
                          if (h >= 80 && Math.abs(h - notesEditorHeights.registration) > 4) {
                            setNotesEditorHeights((prev) => ({ ...prev, registration: Math.min(520, h) }));
                          }
                        }}
                        style={{ height: `${notesEditorHeights.registration}px` }}
                        placeholder="e.g. 1 entry per account, raffle results announced 2 days before event"
                        className="w-full min-h-[88px] rounded-xl border border-emerald-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-[#1A3668] dark:text-white leading-relaxed focus:outline-none focus:border-emerald-500 resize-y"
                      />
                    </div>

                    {/* Registration Media Photos (Posters, Seating Charts, Flowcharts) */}
                    <div className="space-y-2 pt-2 border-t border-emerald-200/60 dark:border-emerald-800/60">
                      <div className="flex items-center justify-between">
                        <label className="block text-[11px] font-bold text-emerald-900 dark:text-emerald-200">
                          Registration Media & Seating Charts ({formRegMedias.length})
                        </label>
                        {formRegMedias.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setFormRegMedias([])}
                            className="text-[10px] text-rose-600 dark:text-rose-400 font-bold hover:underline cursor-pointer"
                          >
                            Clear All
                          </button>
                        )}
                      </div>

                      <div className="flex gap-2">
                        <input
                          type="url"
                          value={formNewRegMediaInput}
                          onChange={(e) => setFormNewRegMediaInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddRegMediaUrl();
                            }
                          }}
                          placeholder="Paste image link URL (e.g. seating chart or poster)"
                          className="flex-1 rounded-xl border border-emerald-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-emerald-500"
                        />
                        <button
                          type="button"
                          onClick={handleAddRegMediaUrl}
                          disabled={!formNewRegMediaInput.trim()}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-bold cursor-pointer shrink-0"
                        >
                          + Add URL
                        </button>
                        <input
                          type="file"
                          ref={regFileInputRef}
                          onChange={handleRegMediaFileUpload}
                          accept="image/*"
                          multiple
                          className="hidden"
                        />
                        <button
                          type="button"
                          disabled={isCompressingRegMedia}
                          onClick={() => regFileInputRef.current?.click()}
                          className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-bold cursor-pointer shrink-0 inline-flex items-center gap-1 shadow-2xs"
                        >
                          {isCompressingRegMedia ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Upload className="w-3 h-3" />
                          )}
                          <span>Upload</span>
                        </button>
                      </div>

                      {/* Registration Media Thumbnails Preview */}
                      {formRegMedias.length > 0 && (
                        <div className="flex items-center gap-2 overflow-x-auto py-1">
                          {formRegMedias.map((mUrl, mIdx) => (
                            <div key={mIdx} className="relative group shrink-0 w-16 h-16 rounded-xl overflow-hidden border border-emerald-300 dark:border-emerald-700 shadow-2xs bg-slate-100 dark:bg-slate-800">
                              <img
                                src={mUrl}
                                alt={`Registration Media ${mIdx + 1}`}
                                className="w-full h-full object-cover cursor-pointer"
                                onClick={() => setEnlargedPhoto({ url: mUrl, title: `Registration Media ${mIdx + 1}`, photos: formRegMedias, currentIndex: mIdx })}
                              />
                              <button
                                type="button"
                                onClick={() => handleRemoveRegMedia(mIdx)}
                                className="absolute top-1 right-1 w-5 h-5 rounded-full bg-rose-600/90 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer shadow-xs"
                                title="Remove photo"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Purchasing / Top Spender Period Section */}
              <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-50/70 via-orange-50/60 to-purple-50/50 dark:from-amber-950/40 dark:via-orange-950/30 dark:to-purple-950/30 border border-amber-200/80 dark:border-amber-800/80 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={formHasPurchasing}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setFormHasPurchasing(checked);
                        if (
                          checked &&
                          !formPurchasingEndDate &&
                          (/fan\s*meeting/i.test(formCategory) || /fan\s*meeting/i.test(formTitle))
                        ) {
                          setFormPurchasingEndDate(formEndDate || formDate || '');
                        }
                      }}
                      className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 border-amber-300 dark:border-slate-700 cursor-pointer"
                    />
                    <div className="flex items-center gap-1.5">
                      <ShoppingBag className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                      <span className="text-xs font-bold text-amber-950 dark:text-amber-200">
                        Include Purchasing / Top Spender Period
                      </span>
                    </div>
                  </label>
                  {formHasPurchasing && (
                    <span
                      className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                        formPurchasingAvailability === 'sold_out'
                          ? 'bg-red-100 dark:bg-red-950/80 text-red-700 dark:text-red-300 border-red-300 dark:border-red-700'
                          : 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700'
                      }`}
                    >
                      {formPurchasingAvailability === 'sold_out' ? 'Sold Out' : 'Available'}
                    </span>
                  )}
                </div>

                <p className="text-[11px] font-medium text-amber-900/90 dark:text-amber-300/80">
                  Specify product purchase period, stock availability, campaign store links, and mechanics for fans competing as Top Spenders or qualifying for benefits.
                </p>

                {formHasPurchasing && (
                  <div className="space-y-3 pt-2 border-t border-amber-200/60 dark:border-amber-800/60">
                    {/* Availability Status Toggle: Available vs Sold Out */}
                    <div>
                      <label className="block text-[11px] font-bold text-amber-950 dark:text-amber-200 mb-1.5">
                        Availability Status
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setFormPurchasingAvailability('available')}
                          className={`flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${
                            formPurchasingAvailability === 'available'
                              ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                              : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-amber-300/80 dark:border-slate-700 hover:bg-emerald-50 dark:hover:bg-slate-700'
                          }`}
                        >
                          <span className={`w-2 h-2 rounded-full ${formPurchasingAvailability === 'available' ? 'bg-white animate-pulse' : 'bg-emerald-500'}`} />
                          <span>Available</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormPurchasingAvailability('sold_out')}
                          className={`flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${
                            formPurchasingAvailability === 'sold_out'
                              ? 'bg-red-600 text-white border-red-600 shadow-xs'
                              : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-amber-300/80 dark:border-slate-700 hover:bg-red-50 dark:hover:bg-slate-700'
                          }`}
                        >
                          <span className={`w-2 h-2 rounded-full ${formPurchasingAvailability === 'sold_out' ? 'bg-white' : 'bg-red-500'}`} />
                          <span>Sold Out</span>
                        </button>
                      </div>
                      {formPurchasingAvailability === 'sold_out' && (
                        <p className="mt-1.5 text-[11px] font-semibold text-red-700 dark:text-red-300">
                          Fans will see a Sold Out badge and active calendar underlines will clear automatically.
                        </p>
                      )}
                    </div>

                    {/* Purchasing Start & End Dates */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-amber-950 dark:text-amber-200 mb-1">
                          Purchasing Starts (Start Date) *
                        </label>
                        <input
                          type="date"
                          required={formHasPurchasing}
                          value={formPurchasingStartDate}
                          onChange={(e) => {
                            setFormPurchasingStartDate(e.target.value);
                            if (formPurchasingEndDate && formPurchasingEndDate < e.target.value) {
                              setFormPurchasingEndDate(e.target.value);
                            }
                          }}
                          className="w-full rounded-xl border border-amber-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-amber-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-amber-950 dark:text-amber-200 mb-1">
                          Purchasing Deadline (End Date) *
                        </label>
                        <input
                          type="date"
                          required={formHasPurchasing}
                          min={formPurchasingStartDate}
                          value={formPurchasingEndDate}
                          onChange={(e) => setFormPurchasingEndDate(e.target.value)}
                          className="w-full rounded-xl border border-amber-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-amber-500"
                        />
                      </div>
                    </div>

                    {/* Purchasing Times & Timezone */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-bold text-amber-950 dark:text-amber-200 mb-1">
                          Start Time (Optional)
                        </label>
                        <input
                          type="text"
                          value={formPurchasingStartTime}
                          onChange={(e) => setFormPurchasingStartTime(e.target.value)}
                          placeholder={is12Hour ? 'e.g. 10:00 AM' : 'e.g. 10:00'}
                          className="w-full rounded-xl border border-amber-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-amber-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-amber-950 dark:text-amber-200 mb-1">
                          Cut-off / End Time (Optional)
                        </label>
                        <input
                          type="text"
                          value={formPurchasingEndTime}
                          onChange={(e) => setFormPurchasingEndTime(e.target.value)}
                          placeholder={is12Hour ? 'e.g. 11:59 PM' : 'e.g. 23:59'}
                          className="w-full rounded-xl border border-amber-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-amber-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-amber-950 dark:text-amber-200 mb-1">
                          Timezone
                        </label>
                        <select
                          value={formPurchasingTimezone}
                          onChange={(e) => setFormPurchasingTimezone(e.target.value)}
                          className="w-full rounded-xl border border-amber-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1.5 text-xs font-bold text-[#1A3668] dark:text-white focus:outline-none focus:border-amber-500 cursor-pointer"
                        >
                          {ALL_TIMEZONES.slice(0, 15).map((tz) => (
                            <option key={tz.code} value={tz.code}>
                              {tz.code} ({tz.offset})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Purchasing Links / Online Stores & Physical Counters */}
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <label className="block text-[11px] font-bold text-amber-950 dark:text-amber-200">
                          Online Store / Purchasing Channels ({formPurchasingLinks.length} added)
                        </label>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-semibold text-amber-800/80 dark:text-amber-300/80">
                            Apps, websites, LINE handles, or in-store counters (no URL needed)
                          </span>
                          {formPurchasingLinks.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setFormPurchasingLinks([])}
                              className="text-[10px] font-bold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                            >
                              Clear All
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Quick-Add Store / App / Physical Counter Presets */}
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[10px] font-bold text-amber-900/75 dark:text-amber-300/75">Quick store presets:</span>
                        {[
                          {
                            label: '7-Eleven Counter (TH)',
                            platform: 'seven_eleven',
                            hintUrl: '',
                            instantInStore: true,
                            defaultNote: 'Counter Service at 7-Eleven branches in Thailand'
                          },
                          { label: 'ALL TICKET', platform: 'allticket', hintUrl: 'https://www.allticket.com/' },
                          { label: 'LINE Shopping', platform: 'line', hintUrl: 'https://shop.line.me/' },
                          { label: 'LINE OA', platform: 'line', hintUrl: 'https://line.me/' },
                          { label: 'Shopee', platform: 'shopee', hintUrl: 'https://shopee.co.th/' },
                          { label: 'Lazada', platform: 'lazada', hintUrl: 'https://www.lazada.co.th/' },
                          { label: 'TikTok Shop', platform: 'tiktok', hintUrl: 'https://www.tiktok.com/' },
                          { label: 'GMMTV Shop', platform: 'gmmtv', hintUrl: 'https://www.gmm-tv.com/' },
                          { label: 'ThaiTicketMajor', platform: 'thaiticketmajor', hintUrl: 'https://www.thaiticketmajor.com/' },
                          { label: 'Official Website', platform: 'shop', hintUrl: '' }
                        ].map((preset) => {
                          const isAlreadyAdded =
                            Boolean(preset.instantInStore) &&
                            formPurchasingLinks.some(
                              (item) => item.label.trim().toLowerCase() === preset.label.toLowerCase()
                            );
                          return (
                            <button
                              key={preset.label}
                              type="button"
                              onClick={() => {
                                if (preset.instantInStore) {
                                  if (isAlreadyAdded) {
                                    showToast(`${preset.label} is already added!`);
                                  } else {
                                    addPurchasingItemsDeduped(
                                      [{ label: preset.label, url: '', note: preset.defaultNote }],
                                      `Added ${preset.label}!`
                                    );
                                  }
                                } else {
                                  setFormNewPurchasingLinkLabel(preset.label);
                                }
                              }}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border cursor-pointer transition-colors shadow-2xs ${
                                isAlreadyAdded
                                  ? 'bg-emerald-600 text-white border-emerald-700'
                                  : formNewPurchasingLinkLabel === preset.label
                                    ? 'bg-amber-600 text-white border-amber-700'
                                    : 'bg-white dark:bg-slate-800 border-amber-200/90 dark:border-slate-700 text-[#1A3668] dark:text-slate-200 hover:bg-amber-100/70 dark:hover:bg-slate-700'
                              }`}
                            >
                              <SocialPlatformIcon platform={preset.platform} url={preset.hintUrl} className="w-3 h-3 shrink-0 rounded-[3px]" />
                              <span>{isAlreadyAdded ? `✓ ${preset.label}` : preset.instantInStore ? `+ ${preset.label}` : preset.label}</span>
                            </button>
                          );
                        })}
                      </div>

                      {/* Editable List of Added Online Stores / Apps / Physical Counters */}
                      {formPurchasingLinks.length > 0 && (
                        <div className="space-y-1.5">
                          {formPurchasingLinks.map((storeItem, idx) => (
                            <div
                              key={`store-row-${idx}`}
                              className="flex flex-col sm:flex-row sm:items-center gap-1.5 px-2.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-amber-300/80 dark:border-slate-700 text-xs shadow-2xs"
                            >
                              <div className="flex items-center gap-1.5 sm:w-[34%] shrink-0">
                                <SocialPlatformIcon
                                  platform={storeItem.label || 'shop'}
                                  url={storeItem.url}
                                  className="w-4 h-4 shrink-0 rounded-[4px]"
                                />
                                <input
                                  type="text"
                                  value={storeItem.label}
                                  onChange={(e) => handleUpdatePurchasingLink(idx, { label: e.target.value })}
                                  placeholder="Store / Counter Name"
                                  className="w-full rounded-lg border border-amber-200/80 dark:border-slate-700 bg-amber-50/40 dark:bg-slate-900/60 px-2 py-1 text-xs font-bold text-[#1A3668] dark:text-white focus:outline-none focus:border-amber-500"
                                />
                              </div>
                              <input
                                type="text"
                                value={storeItem.url}
                                onChange={(e) => handleUpdatePurchasingLink(idx, { url: e.target.value })}
                                placeholder="Optional URL (leave blank for in-store / counter)"
                                className="flex-1 min-w-0 rounded-lg border border-amber-200/80 dark:border-slate-700 bg-amber-50/40 dark:bg-slate-900/60 px-2 py-1 text-[11px] font-semibold text-amber-900 dark:text-amber-200 placeholder:text-slate-400 focus:outline-none focus:border-amber-500"
                              />
                              <button
                                type="button"
                                onClick={() => handleRemovePurchasingLink(idx)}
                                className="self-end sm:self-auto p-1 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer shrink-0"
                                title="Remove store"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Add New Store Link / In-Store Counter Row */}
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                        <input
                          type="text"
                          value={formNewPurchasingLinkLabel}
                          onChange={(e) => setFormNewPurchasingLinkLabel(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddPurchasingLinks();
                            }
                          }}
                          placeholder="Store / Counter Name (e.g. 7-Eleven Counter)"
                          className="sm:col-span-4 rounded-xl border border-amber-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-amber-500"
                        />
                        <textarea
                          rows={2}
                          value={formNewPurchasingLinkInput}
                          onChange={(e) => setFormNewPurchasingLinkInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey && !formNewPurchasingLinkInput.includes('\n')) {
                              e.preventDefault();
                              handleAddPurchasingLinks();
                            }
                          }}
                          placeholder={"Paste a link, LINE @handle, or leave blank for physical/in-store:\n• Shopee: shopee.co.th/brand\n• Or add branch note (e.g. All branches in Thailand)"}
                          className="sm:col-span-6 rounded-xl border border-amber-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-amber-500 resize-y"
                        />
                        <button
                          type="button"
                          onClick={handleAddPurchasingLinks}
                          disabled={!formNewPurchasingLinkInput.trim() && !formNewPurchasingLinkLabel.trim()}
                          className="sm:col-span-2 px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-40 text-white text-xs font-bold cursor-pointer shrink-0 flex items-center justify-center shadow-2xs"
                        >
                          + Add Store
                        </button>
                      </div>
                    </div>

                    {/* Top Spender Rules / Notes */}
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1 flex-wrap">
                        <label className="block text-[11px] font-bold text-amber-950 dark:text-amber-200">
                          Top Spender Rules & Instructions (Optional)
                        </label>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-semibold text-amber-900/80 dark:text-amber-300/80">Box Size</span>
                          <input
                            type="range"
                            min={96}
                            max={440}
                            step={16}
                            value={notesEditorHeights.purchasing}
                            onChange={(e) => setNotesEditorHeights((prev) => ({ ...prev, purchasing: Number(e.target.value) }))}
                            className="w-20 h-1.5 accent-amber-600 cursor-pointer"
                            title="Slide to adjust editor height (or drag bottom-right corner)"
                          />
                          <button
                            type="button"
                            onClick={() => setNotesEditorHeights((prev) => ({ ...prev, purchasing: prev.purchasing > 220 ? 144 : 320 }))}
                            className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 text-amber-900 dark:text-amber-300 border border-amber-300/80 dark:border-amber-700 hover:bg-amber-50 cursor-pointer"
                          >
                            {notesEditorHeights.purchasing > 220 ? 'Compact' : 'Expand'}
                          </button>
                        </div>
                      </div>
                      <textarea
                        value={formPurchasingNotes}
                        onChange={(e) => setFormPurchasingNotes(e.target.value)}
                        onMouseUp={(e) => {
                          const h = Math.round(e.currentTarget.offsetHeight);
                          if (h >= 88 && Math.abs(h - notesEditorHeights.purchasing) > 4) {
                            setNotesEditorHeights((prev) => ({ ...prev, purchasing: Math.min(540, h) }));
                          }
                        }}
                        style={{ height: `${notesEditorHeights.purchasing}px` }}
                        placeholder="e.g. Top 10 Spenders get 1:1 photocard & front-row access. Keep receipts for verification."
                        className="w-full min-h-[96px] rounded-xl border border-amber-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-[#1A3668] dark:text-white leading-relaxed focus:outline-none focus:border-amber-500 resize-y"
                      />
                    </div>

                    {/* Purchasing & Top Spender Media Photos */}
                    <div className="space-y-2 pt-2 border-t border-amber-200/60 dark:border-amber-800/60">
                      <div className="flex items-center justify-between">
                        <label className="block text-[11px] font-bold text-amber-950 dark:text-amber-200">
                          Purchasing & Top Spender Media Photos ({formPurchasingMedias.length})
                        </label>
                        {formPurchasingMedias.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setFormPurchasingMedias([])}
                            className="text-[10px] text-rose-600 dark:text-rose-400 font-bold hover:underline cursor-pointer"
                          >
                            Clear All
                          </button>
                        )}
                      </div>

                      <div className="flex gap-2">
                        <input
                          type="url"
                          value={formNewPurchasingMediaInput}
                          onChange={(e) => setFormNewPurchasingMediaInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddPurchasingMediaUrl();
                            }
                          }}
                          placeholder="Paste image link URL (e.g. Top Spender rewards chart or merchandise poster)"
                          className="flex-1 rounded-xl border border-amber-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-amber-500"
                        />
                        <button
                          type="button"
                          onClick={handleAddPurchasingMediaUrl}
                          disabled={!formNewPurchasingMediaInput.trim()}
                          className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-40 text-white text-xs font-bold cursor-pointer shrink-0"
                        >
                          + Add URL
                        </button>
                        <input
                          type="file"
                          ref={purchasingFileInputRef}
                          onChange={handlePurchasingMediaFileUpload}
                          accept="image/*"
                          multiple
                          className="hidden"
                        />
                        <button
                          type="button"
                          disabled={isCompressingPurchasingMedia}
                          onClick={() => purchasingFileInputRef.current?.click()}
                          className="px-3 py-1.5 rounded-xl bg-amber-700 hover:bg-amber-800 disabled:opacity-50 text-white text-xs font-bold cursor-pointer shrink-0 inline-flex items-center gap-1 shadow-2xs"
                        >
                          {isCompressingPurchasingMedia ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Upload className="w-3 h-3" />
                          )}
                          <span>Upload</span>
                        </button>
                      </div>

                      {/* Purchasing Media Thumbnails Preview */}
                      {formPurchasingMedias.length > 0 && (
                        <div className="flex items-center gap-2 overflow-x-auto py-1">
                          {formPurchasingMedias.map((mUrl, mIdx) => (
                            <div key={mIdx} className="relative group shrink-0 w-16 h-16 rounded-xl overflow-hidden border border-amber-300 dark:border-amber-700 shadow-2xs bg-slate-100 dark:bg-slate-800">
                              <img
                                src={mUrl}
                                alt={`Purchasing Media ${mIdx + 1}`}
                                className="w-full h-full object-cover cursor-pointer"
                                onClick={() => setEnlargedPhoto({ url: mUrl, title: `Top Spender & Purchasing Media ${mIdx + 1}`, photos: formPurchasingMedias, currentIndex: mIdx })}
                              />
                              <button
                                type="button"
                                onClick={() => handleRemovePurchasingMedia(mIdx)}
                                className="absolute top-1 right-1 w-5 h-5 rounded-full bg-rose-600/90 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer shadow-xs"
                                title="Remove photo"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Winner Announcement Date Section */}
              <div className="p-4 rounded-2xl bg-gradient-to-br from-yellow-50/70 via-amber-50/60 to-sky-50/50 dark:from-yellow-950/40 dark:via-amber-950/30 dark:to-sky-950/30 border border-yellow-200/80 dark:border-yellow-800/80 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={formHasWinnerAnnouncement}
                      onChange={(e) => setFormHasWinnerAnnouncement(e.target.checked)}
                      className="w-4 h-4 rounded text-yellow-600 focus:ring-yellow-500 border-yellow-300 dark:border-slate-700 cursor-pointer"
                    />
                    <div className="flex items-center gap-1.5">
                      <Crown className="w-4 h-4 text-yellow-600 dark:text-yellow-400" />
                      <span className="text-xs font-bold text-yellow-950 dark:text-yellow-200">
                        Include Winner Announcement Date
                      </span>
                    </div>
                  </label>
                  {formHasWinnerAnnouncement && (
                    <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-yellow-200/80 dark:bg-yellow-900/80 text-yellow-950 dark:text-yellow-200">
                      Winners Date Set
                    </span>
                  )}
                </div>

                <p className="text-[11px] font-medium text-yellow-900/90 dark:text-yellow-300/80">
                  Set when Top Spenders or raffle prize winners will be revealed so fans can follow the announcement and set a reminder.
                </p>

                {formHasWinnerAnnouncement && (
                  <div className="space-y-3 pt-2 border-t border-yellow-200/60 dark:border-yellow-800/60">
                    {/* Announcement Date, Time & Timezone */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-bold text-yellow-950 dark:text-yellow-200 mb-1">
                          Announcement Date *
                        </label>
                        <input
                          type="date"
                          required={formHasWinnerAnnouncement}
                          value={formWinnerAnnouncementDate}
                          onChange={(e) => setFormWinnerAnnouncementDate(e.target.value)}
                          className="w-full rounded-xl border border-yellow-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-yellow-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-yellow-950 dark:text-yellow-200 mb-1">
                          Announcement Time (Optional)
                        </label>
                        <input
                          type="text"
                          value={formWinnerAnnouncementTime}
                          onChange={(e) => setFormWinnerAnnouncementTime(e.target.value)}
                          placeholder={is12Hour ? 'e.g. 6:00 PM' : 'e.g. 18:00'}
                          className="w-full rounded-xl border border-yellow-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-yellow-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-yellow-950 dark:text-yellow-200 mb-1">
                          Timezone
                        </label>
                        <select
                          value={formWinnerAnnouncementTimezone}
                          onChange={(e) => setFormWinnerAnnouncementTimezone(e.target.value)}
                          className="w-full rounded-xl border border-yellow-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1.5 text-xs font-bold text-[#1A3668] dark:text-white focus:outline-none focus:border-yellow-500 cursor-pointer"
                        >
                          {ALL_TIMEZONES.slice(0, 15).map((tz) => (
                            <option key={tz.code} value={tz.code}>
                              {tz.code} ({tz.offset})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Announcement Link */}
                    <div>
                      <label className="block text-[11px] font-bold text-yellow-950 dark:text-yellow-200 mb-1">
                        Announcement Link / Post URL (Optional)
                      </label>
                      <input
                        type="text"
                        value={formWinnerAnnouncementUrl}
                        onChange={(e) => setFormWinnerAnnouncementUrl(e.target.value)}
                        placeholder="https://x.com/... or domain (Official post, livestream or results webpage)"
                        className="w-full rounded-xl border border-yellow-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-yellow-500"
                      />
                    </div>

                    {/* Winner Notes / Claim Rules */}
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1 flex-wrap">
                        <label className="block text-[11px] font-bold text-yellow-950 dark:text-yellow-200">
                          Winner Guidelines & Claim Rules (Optional)
                        </label>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-semibold text-yellow-900/80 dark:text-yellow-300/80">Box Size</span>
                          <input
                            type="range"
                            min={88}
                            max={420}
                            step={16}
                            value={notesEditorHeights.winner}
                            onChange={(e) => setNotesEditorHeights((prev) => ({ ...prev, winner: Number(e.target.value) }))}
                            className="w-20 h-1.5 accent-yellow-600 cursor-pointer"
                            title="Slide to adjust editor height (or drag bottom-right corner)"
                          />
                          <button
                            type="button"
                            onClick={() => setNotesEditorHeights((prev) => ({ ...prev, winner: prev.winner > 200 ? 112 : 280 }))}
                            className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 text-yellow-900 dark:text-yellow-300 border border-yellow-300/80 dark:border-yellow-700 hover:bg-yellow-50 cursor-pointer"
                          >
                            {notesEditorHeights.winner > 200 ? 'Compact' : 'Expand'}
                          </button>
                        </div>
                      </div>
                      <textarea
                        value={formWinnerAnnouncementNotes}
                        onChange={(e) => setFormWinnerAnnouncementNotes(e.target.value)}
                        onMouseUp={(e) => {
                          const h = Math.round(e.currentTarget.offsetHeight);
                          if (h >= 80 && Math.abs(h - notesEditorHeights.winner) > 4) {
                            setNotesEditorHeights((prev) => ({ ...prev, winner: Math.min(520, h) }));
                          }
                        }}
                        style={{ height: `${notesEditorHeights.winner}px` }}
                        placeholder="e.g. Winners must confirm identification via DM within 48h to claim privileges"
                        className="w-full min-h-[88px] rounded-xl border border-yellow-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-[#1A3668] dark:text-white leading-relaxed focus:outline-none focus:border-yellow-500 resize-y"
                      />
                    </div>

                    {/* Winner Announcement Media Photos */}
                    <div className="space-y-2 pt-2 border-t border-yellow-200/60 dark:border-yellow-800/60">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div>
                          <label className="block text-[11px] font-bold text-yellow-950 dark:text-yellow-200">
                            Winner Announcement Media Photos ({formWinnerAnnouncementMedias.length})
                          </label>
                          <p className="text-[10px] font-semibold text-yellow-800/85 dark:text-yellow-300/80">
                            Automatically synced to Event Posters &amp; Photo Media as well
                          </p>
                        </div>
                        {formWinnerAnnouncementMedias.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setFormWinnerAnnouncementMedias([])}
                            className="text-[10px] text-rose-600 dark:text-rose-400 font-bold hover:underline cursor-pointer"
                          >
                            Clear All
                          </button>
                        )}
                      </div>

                      <div className="flex gap-2">
                        <input
                          type="url"
                          value={formNewWinnerMediaInput}
                          onChange={(e) => setFormNewWinnerMediaInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddWinnerMediaUrl();
                            }
                          }}
                          placeholder="Paste image link URL (e.g. Winner list announcement poster or seat chart)"
                          className="flex-1 rounded-xl border border-yellow-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-yellow-500"
                        />
                        <button
                          type="button"
                          onClick={handleAddWinnerMediaUrl}
                          disabled={!formNewWinnerMediaInput.trim()}
                          className="px-3 py-1.5 rounded-xl bg-yellow-600 hover:bg-yellow-700 disabled:opacity-40 text-white text-xs font-bold cursor-pointer shrink-0"
                        >
                          + Add URL
                        </button>
                        <input
                          type="file"
                          ref={winnerFileInputRef}
                          onChange={handleWinnerMediaFileUpload}
                          accept="image/*"
                          multiple
                          className="hidden"
                        />
                        <button
                          type="button"
                          disabled={isCompressingWinnerMedia}
                          onClick={() => winnerFileInputRef.current?.click()}
                          className="px-3 py-1.5 rounded-xl bg-yellow-700 hover:bg-yellow-800 disabled:opacity-50 text-white text-xs font-bold cursor-pointer shrink-0 inline-flex items-center gap-1 shadow-2xs"
                        >
                          {isCompressingWinnerMedia ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Upload className="w-3 h-3" />
                          )}
                          <span>Upload</span>
                        </button>
                      </div>

                      {/* Winner Media Thumbnails Preview */}
                      {formWinnerAnnouncementMedias.length > 0 && (
                        <div className="flex items-center gap-2 overflow-x-auto py-1">
                          {formWinnerAnnouncementMedias.map((mUrl, mIdx) => (
                            <div key={mIdx} className="relative group shrink-0 w-16 h-16 rounded-xl overflow-hidden border border-yellow-300 dark:border-yellow-700 shadow-2xs bg-slate-100 dark:bg-slate-800">
                              <img
                                src={mUrl}
                                alt={`Winner Media ${mIdx + 1}`}
                                className="w-full h-full object-cover cursor-pointer"
                                onClick={() => setEnlargedPhoto({ url: mUrl, title: `Winner Announcement Media ${mIdx + 1}`, photos: formWinnerAnnouncementMedias, currentIndex: mIdx })}
                              />
                              <button
                                type="button"
                                onClick={() => handleRemoveWinnerMedia(mIdx)}
                                className="absolute top-1 right-1 w-5 h-5 rounded-full bg-rose-600/90 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer shadow-xs"
                                title="Remove photo"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEventModalOpen(false)}
                  className="px-4 py-2 rounded-full text-xs font-bold text-[#526586] dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingEvent || isCompressingPoster}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold text-white bg-[#1A3668] dark:bg-purple-600 hover:bg-slate-800 disabled:opacity-50 shadow-xs cursor-pointer active:scale-95 transition-all"
                >
                  {isSavingEvent ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving to Cloud...</span>
                    </>
                  ) : isCompressingPoster ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Optimizing Photo...</span>
                    </>
                  ) : (
                    <span>{editingEvent ? 'Save Changes' : 'Add to Calendar'}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: SECURE EMAIL & PASSWORD LOGIN & ADMIN REGISTRATION       */}
      {/* ============================================================== */}
      {loginModalOpen && (
        <div
          onClick={() => {
            setLoginModalOpen(false);
            setLoginError('');
            setRegError('');
            setLoginPasswordInput('');
            setRegPasswordInput('');
            setRegConfirmPasswordInput('');
          }}
          className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4 cursor-pointer"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 rounded-[28px] shadow-2xl w-full max-w-xl sm:max-w-2xl max-h-[88vh] flex flex-col p-5 sm:p-6 animate-in fade-in zoom-in-95 duration-150 border border-slate-100 dark:border-slate-800 cursor-default overflow-hidden"
          >
            {/* Top Close & Header */}
            <div className="flex items-center justify-between mb-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <div
                  className={`w-9 h-9 rounded-2xl flex items-center justify-center ${
                    loginMode === 'register'
                      ? 'bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300'
                      : loginRoleTab === 'owner'
                      ? 'bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300'
                      : 'bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300'
                  }`}
                >
                  {loginMode === 'register' ? (
                    <Sparkles className="w-4 h-4" />
                  ) : loginRoleTab === 'owner' ? (
                    <Crown className="w-4 h-4" />
                  ) : (
                    <Shield className="w-4 h-4" />
                  )}
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#1A3668] dark:text-white">
                    {loginMode === 'register'
                      ? 'Create Admin Account'
                      : loginRoleTab === 'owner'
                      ? 'Owner Sign In'
                      : 'Admin Sign In'}
                  </h3>
                  <p className="text-[11px] font-semibold text-slate-400">
                    {loginMode === 'register'
                      ? 'Use your own email & passcode to join the admin team'
                      : 'Protected with Email & Password'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setLoginModalOpen(false);
                  setLoginError('');
                  setRegError('');
                  setLoginPasswordInput('');
                  setRegPasswordInput('');
                  setRegConfirmPasswordInput('');
                }}
                className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Mode Switcher Tabs: Sign In vs Create Admin Account */}
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800 mb-3 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setLoginMode('signin');
                  setLoginError('');
                  setRegError('');
                }}
                className={`py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  loginMode === 'signin'
                    ? 'bg-white dark:bg-slate-900 text-[#1A3668] dark:text-white shadow-xs'
                    : 'text-[#607494] dark:text-slate-400 hover:text-[#1A3668] dark:hover:text-white'
                }`}
              >
                <Key className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setLoginMode('register');
                  setLoginRoleTab('admin');
                  setLoginError('');
                  setRegError('');
                }}
                className={`py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  loginMode === 'register'
                    ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300 shadow-xs'
                    : 'text-[#607494] dark:text-slate-400 hover:text-[#1A3668] dark:hover:text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>Create Admin Account</span>
              </button>
            </div>

            {loginMode === 'signin' ? (
              <div className="flex-1 overflow-y-auto min-h-0 pr-1 max-w-md mx-auto w-full space-y-3.5">
                {/* Role Switcher Tabs for Sign In */}
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setLoginRoleTab('owner');
                      setLoginEmailInput('');
                      setLoginError('');
                    }}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      loginRoleTab === 'owner'
                        ? 'bg-white dark:bg-slate-900 text-purple-700 dark:text-purple-300 shadow-xs'
                        : 'text-[#607494] dark:text-slate-400 hover:text-[#1A3668] dark:hover:text-white'
                    }`}
                  >
                    <Crown className="w-3.5 h-3.5" />
                    <span>Owner</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setLoginRoleTab('admin');
                      setLoginEmailInput('');
                      setLoginError('');
                    }}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      loginRoleTab === 'admin'
                        ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300 shadow-xs'
                        : 'text-[#607494] dark:text-slate-400 hover:text-[#1A3668] dark:hover:text-white'
                    }`}
                  >
                    <Shield className="w-3.5 h-3.5" />
                    <span>Admin (Helpers)</span>
                  </button>
                </div>

                <form onSubmit={handleVerifyLogin} className="space-y-3">
                  {/* Email Address */}
                  <div>
                    <label className="block text-xs font-bold text-[#526586] dark:text-slate-400 mb-1">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      value={loginEmailInput}
                      onChange={(e) => {
                        setLoginEmailInput(e.target.value);
                        setLoginError('');
                      }}
                      placeholder={
                        loginRoleTab === 'owner'
                          ? 'Enter Owner email or username'
                          : 'Enter your registered admin email'
                      }
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                      autoFocus
                    />
                  </div>

                  {/* Password */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-bold text-[#526586] dark:text-slate-400">
                        Password / Passcode
                      </label>
                    </div>
                    <div className="relative">
                      <input
                        type={showLoginPassword ? 'text' : 'password'}
                        required
                        value={loginPasswordInput}
                        onChange={(e) => {
                          setLoginPasswordInput(e.target.value);
                          setLoginError('');
                        }}
                        placeholder="Enter your password / passcode"
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 pr-10 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPassword(!showLoginPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                      >
                        {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {loginError && (
                    <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-xs font-bold text-rose-600 dark:text-rose-300">
                      {loginError}
                    </div>
                  )}

                  {/* Admin Sign Up Callout */}
                  {loginRoleTab === 'admin' && (
                    <div className="p-3 rounded-2xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/50 flex items-center justify-between gap-2">
                      <div className="text-[11px] font-semibold text-blue-900 dark:text-blue-200">
                        New admin helper without an account?
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setLoginMode('register');
                          setLoginError('');
                          setRegError('');
                        }}
                        className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline shrink-0 cursor-pointer"
                      >
                        Create one here →
                      </button>
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => {
                        setLoginModalOpen(false);
                        setLoginError('');
                        setLoginPasswordInput('');
                      }}
                      className="px-3.5 py-2 rounded-full text-xs font-bold text-[#526586] dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={loginLoading}
                      className={`inline-flex items-center gap-1.5 px-5 py-2 rounded-full text-xs font-bold text-white shadow-xs cursor-pointer active:scale-95 transition-all ${
                        loginRoleTab === 'owner'
                          ? 'bg-[#7C3AED] hover:bg-[#6D28D9]'
                          : 'bg-blue-600 hover:bg-blue-700'
                      }`}
                    >
                      {loginLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>{loginRoleTab === 'owner' ? 'Sign In as Owner' : 'Sign In as Admin'}</span>
                    </button>
                  </div>
                </form>
              </div>
            ) : (
              /* CREATE ADMIN ACCOUNT REGISTRATION FORM */
              <form onSubmit={handleRegisterAdmin} className="flex-1 flex flex-col min-h-0 overflow-hidden">
                <div className="flex-1 overflow-y-auto min-h-0 pr-1.5 space-y-3">
                  {/* Admin Category Selection */}
                  <div>
                    <label className="block text-xs font-bold text-[#526586] dark:text-slate-400 mb-1.5">
                      Admin Category / Role Type <span className="text-rose-500">*</span>
                    </label>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setRegCategory('general')}
                        className={`p-3 rounded-2xl border text-left cursor-pointer transition-all ${
                          regCategory === 'general'
                            ? 'bg-blue-50 dark:bg-blue-950/70 border-blue-400 dark:border-blue-600 ring-2 ring-blue-400/30'
                            : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 font-bold text-xs text-[#1A3668] dark:text-white">
                          <span>🛡️</span>
                          <span>General Admin</span>
                        </div>
                        <p className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-1 leading-tight">
                          Can edit calendar events, career projects & messages.
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => setRegCategory('fanclub')}
                        className={`p-3 rounded-2xl border text-left cursor-pointer transition-all ${
                          regCategory === 'fanclub'
                            ? 'bg-amber-50 dark:bg-amber-950/70 border-amber-400 dark:border-amber-600 ring-2 ring-amber-400/30'
                            : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 font-bold text-xs text-amber-900 dark:text-amber-200">
                          <span>🌟</span>
                          <span>Fan Club Admin</span>
                        </div>
                        <p className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-1 leading-tight">
                          Can edit your assigned fan club(s) & its events.
                        </p>
                      </button>
                    </div>
                  </div>

                  {/* If Fan Club Admin, select or specify Fan Club */}
                  {regCategory === 'fanclub' && (
                    <div className="p-3 rounded-2xl bg-amber-50/70 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 space-y-2 animate-in fade-in duration-150">
                      <div className="flex items-center justify-between">
                        <label className="block text-xs font-bold text-amber-900 dark:text-amber-200">
                          Select Your Fan Club <span className="text-rose-500">*</span>
                        </label>
                        <span className="text-[10.5px] text-amber-700 dark:text-amber-300 font-semibold">
                          (Owner can assign more clubs later)
                        </span>
                      </div>
                      <select
                        value={regAssignedClubId}
                        onChange={(e) => {
                          const id = e.target.value;
                          setRegAssignedClubId(id);
                          if (id === 'custom') {
                            setRegAssignedClubName('');
                          } else {
                            const found = fanClubs.find((c) => c.id === id);
                            if (found) {
                              setRegAssignedClubName(found.name);
                              setRegCustomClubName('');
                            }
                          }
                        }}
                        className="w-full rounded-xl border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none cursor-pointer"
                      >
                        <option value="">-- Choose from existing Fan Clubs --</option>
                        {fanClubs.map((club) => (
                          <option key={club.id} value={club.id}>
                            {club.countryName ? `${club.countryName}: ` : ''}{club.name}
                          </option>
                        ))}
                        <option value="custom">✍️ Other / New Fan Club Name</option>
                      </select>

                      {(regAssignedClubId === 'custom' || (!regAssignedClubId && fanClubs.length === 0)) && (
                        <input
                          type="text"
                          value={regCustomClubName}
                          onChange={(e) => setRegCustomClubName(e.target.value)}
                          placeholder="Type your official fan club name"
                          className="w-full rounded-xl border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none"
                        />
                      )}
                    </div>
                  )}

                  {/* 2-Column Responsive Row: Email Address & Display Name */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Admin's Own Email Address */}
                    <div>
                      <label className="block text-xs font-bold text-[#526586] dark:text-slate-400 mb-1">
                        Your Email Address <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="email"
                        required
                        value={regEmailInput}
                        onChange={(e) => {
                          setRegEmailInput(e.target.value);
                          setRegError('');
                        }}
                        placeholder="e.g. name@gmail.com"
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-blue-400"
                        autoFocus
                      />
                    </div>

                    {/* Admin Display Name */}
                    <div>
                      <label className="block text-xs font-bold text-[#526586] dark:text-slate-400 mb-1">
                        Your Name / Display Name
                      </label>
                      <input
                        type="text"
                        value={regDisplayNameInput}
                        onChange={(e) => setRegDisplayNameInput(e.target.value)}
                        placeholder="e.g. Sarah (PH Admin)"
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-blue-400"
                      />
                    </div>
                  </div>

                  {/* 2-Column Responsive Row: Passcode & Confirm Passcode */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Chosen Admin Passcode / Password */}
                    <div>
                      <label className="block text-xs font-bold text-[#526586] dark:text-slate-400 mb-1">
                        Passcode / Password <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <input
                          type={showRegPassword ? 'text' : 'password'}
                          required
                          value={regPasswordInput}
                          onChange={(e) => {
                            setRegPasswordInput(e.target.value);
                            setRegError('');
                          }}
                          placeholder="Min. 6 characters"
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 pr-10 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-blue-400"
                        />
                        <button
                          type="button"
                          onClick={() => setShowRegPassword(!showRegPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                        >
                          {showRegPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {/* Confirm Chosen Passcode */}
                    <div>
                      <label className="block text-xs font-bold text-[#526586] dark:text-slate-400 mb-1">
                        Confirm Passcode <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type={showRegPassword ? 'text' : 'password'}
                        required
                        value={regConfirmPasswordInput}
                        onChange={(e) => {
                          setRegConfirmPasswordInput(e.target.value);
                          setRegError('');
                        }}
                        placeholder="Repeat your passcode"
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-blue-400"
                      />
                    </div>
                  </div>

                  {/* Private Admin Authorization Code (Masked, not shown) */}
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-1">
                    <label className="block text-xs font-bold text-[#1A3668] dark:text-slate-200">
                      Private Admin Authorization Code <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type={showRegAuthCode ? 'text' : 'password'}
                        required
                        value={regAdminPasscodeInput}
                        onChange={(e) => {
                          setRegAdminPasscodeInput(e.target.value);
                          setRegError('');
                        }}
                        placeholder="Enter the secret authorization code provided by the Owner"
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 pr-10 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-blue-400"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegAuthCode(!showRegAuthCode)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                      >
                        {showRegAuthCode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    <p className="text-[10.5px] font-medium text-[#607494] dark:text-slate-400">
                      🔒 Enter the authorization code given to you directly by the Hub Owner.
                    </p>
                  </div>

                  {/* Owner Approval Notice */}
                  <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200/90 dark:border-amber-800 text-[11px] font-medium text-amber-900 dark:text-amber-200 flex items-start gap-2">
                    <span className="text-xs shrink-0">👑</span>
                    <span>
                      <strong>Owner Approval Required:</strong> Submitting sends an application to the Hub Owner (Ernest). Once approved, you can log in immediately.
                    </span>
                  </div>

                  {regError && (
                    <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-xs font-bold text-rose-600 dark:text-rose-300">
                      {regError}
                    </div>
                  )}
                </div>

                {/* Sticky Footer Buttons */}
                <div className="shrink-0 pt-3 mt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between bg-white dark:bg-slate-900">
                  <button
                    type="button"
                    onClick={() => {
                      setLoginMode('signin');
                      setLoginRoleTab('admin');
                      setRegError('');
                      setLoginError('');
                    }}
                    className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    ← Back to Sign In
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setLoginModalOpen(false)}
                      className="px-3.5 py-2 rounded-full text-xs font-bold text-[#526586] dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={regLoading}
                      className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-xs cursor-pointer active:scale-95 transition-all"
                    >
                      {regLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>Submit Admin Request</span>
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: CHANGE PASSWORD (ADMIN & OWNER)                         */}
      {/* ============================================================== */}
      {changePasswordModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-[28px] shadow-2xl w-full max-w-md p-6 animate-in fade-in zoom-in-95 duration-150 border border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-purple-100 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 flex items-center justify-center">
                  <Key className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#1A3668] dark:text-white">
                    Change Password
                  </h3>
                  <p className="text-xs font-semibold text-[#607494] dark:text-slate-400">
                    Set your own personal password to keep your account safe
                  </p>
                </div>
              </div>
              <button
                onClick={() => setChangePasswordModalOpen(false)}
                className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitChangePassword} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-[#526586] dark:text-slate-400 mb-1">
                  Account Email
                </label>
                <input
                  type="email"
                  required
                  value={changePassEmail}
                  onChange={(e) => setChangePassEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-[#1A3668] dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#526586] dark:text-slate-400 mb-1">
                  Current Password
                </label>
                <div className="relative">
                  <input
                    type={showPasswordField ? 'text' : 'password'}
                    required
                    value={currentPasswordInput}
                    onChange={(e) => {
                      setCurrentPasswordInput(e.target.value);
                      setPasswordError('');
                    }}
                    placeholder="Enter current password"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 pr-10 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasswordField(!showPasswordField)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {showPasswordField ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#526586] dark:text-slate-400 mb-1">
                  New Password
                </label>
                <input
                  type={showPasswordField ? 'text' : 'password'}
                  required
                  value={newPasswordInput}
                  onChange={(e) => {
                    setNewPasswordInput(e.target.value);
                    setPasswordError('');
                  }}
                  placeholder="Enter new password (at least 6 characters)"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#526586] dark:text-slate-400 mb-1">
                  Confirm New Password
                </label>
                <input
                  type={showPasswordField ? 'text' : 'password'}
                  required
                  value={confirmPasswordInput}
                  onChange={(e) => {
                    setConfirmPasswordInput(e.target.value);
                    setPasswordError('');
                  }}
                  placeholder="Confirm new password"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                />
              </div>

              {passwordError && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-xs font-bold text-rose-600 dark:text-rose-300">
                  {passwordError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setChangePasswordModalOpen(false)}
                  className="px-4 py-2 rounded-full text-xs font-bold text-[#526586] dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUpdatingPassword}
                  style={{ backgroundColor: currentAccent.colorHex }}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-xs font-bold text-white shadow-xs cursor-pointer active:scale-95 transition-all"
                >
                  {isUpdatingPassword && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save New Password</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: REGISTERED ADMIN ACCOUNTS MANAGEMENT (OWNER ONLY)       */}
      {/* ============================================================== */}
      {adminAccountsModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-[28px] shadow-2xl w-full max-w-2xl p-6 max-h-[90vh] flex flex-col animate-in fade-in zoom-in-95 duration-150 border border-slate-100 dark:border-slate-800">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/80 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 flex items-center justify-center">
                  <Users className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#1A3668] dark:text-white">
                    Admin Team Management
                  </h3>
                  <p className="text-xs font-semibold text-[#607494] dark:text-slate-400">
                    Separate General Admins (Schedule/Projects) and Fan Club Admins (Club-only)
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setAdminAccountsModalOpen(false);
                  setIsDirectCreateOpen(false);
                  setEditingAdminScope(null);
                }}
                className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Filter Tabs & Search Bar */}
            {(() => {
              const nonOwner = registeredAdmins.filter((acc) => acc.role !== 'owner');
              const pendingCount = nonOwner.filter((acc) => acc.status === 'pending').length;
              const generalCount = nonOwner.filter((acc) => (acc.adminCategory === 'general' || !acc.adminCategory) && acc.status !== 'pending' && acc.status !== 'rejected').length;
              const fanClubCount = nonOwner.filter((acc) => acc.adminCategory === 'fanclub' && acc.status !== 'pending' && acc.status !== 'rejected').length;

              return (
                <div className="pt-3 pb-2 space-y-2.5">
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs font-bold">
                    <button
                      type="button"
                      onClick={() => setAdminTabFilter('all')}
                      className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                        adminTabFilter === 'all'
                          ? 'bg-[#1A3668] text-white shadow-2xs'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                      }`}
                    >
                      All Admins ({nonOwner.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setAdminTabFilter('general')}
                      className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer whitespace-nowrap flex items-center gap-1 ${
                        adminTabFilter === 'general'
                          ? 'bg-blue-600 text-white shadow-2xs'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                      }`}
                    >
                      <span>🛡️ General Admins</span>
                      <span className="opacity-80">({generalCount})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setAdminTabFilter('fanclub')}
                      className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer whitespace-nowrap flex items-center gap-1 ${
                        adminTabFilter === 'fanclub'
                          ? 'bg-amber-600 text-white shadow-2xs'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                      }`}
                    >
                      <span>🌟 Fan Club Admins</span>
                      <span className="opacity-80">({fanClubCount})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setAdminTabFilter('pending')}
                      className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer whitespace-nowrap flex items-center gap-1 ${
                        adminTabFilter === 'pending'
                          ? 'bg-amber-500 text-white shadow-2xs'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                      }`}
                    >
                      <span>⏳ Pending</span>
                      {pendingCount > 0 && (
                        <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-white text-[9.5px] font-black animate-pulse">
                          {pendingCount}
                        </span>
                      )}
                    </button>
                  </div>

                  {/* Search and Direct Create Toggle */}
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={adminSearchQuery}
                        onChange={(e) => setAdminSearchQuery(e.target.value)}
                        placeholder="Search by name, email, or assigned fan club..."
                        className="w-full pl-9 pr-7 py-2 rounded-xl text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[#1A3668] dark:text-white focus:outline-none"
                      />
                      {adminSearchQuery && (
                        <button
                          type="button"
                          onClick={() => setAdminSearchQuery('')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsDirectCreateOpen(!isDirectCreateOpen)}
                      className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
                        isDirectCreateOpen
                          ? 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                          : 'bg-blue-600 hover:bg-blue-700 text-white shadow-xs'
                      }`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{isDirectCreateOpen ? 'Close Form' : '+ Add Admin Directly'}</span>
                    </button>
                  </div>
                </div>
              );
            })()}

            {/* Direct Create Admin Form (Owner only) */}
            {isDirectCreateOpen && (
              <form onSubmit={handleDirectCreateAdmin} className="p-4 mb-3 rounded-2xl bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 space-y-3 animate-in fade-in duration-150">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-bold text-blue-900 dark:text-blue-200 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                    <span>Create Pre-Approved Admin Account Directly</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsDirectCreateOpen(false)}
                    className="text-xs text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Category Radio */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDirectCategory('general')}
                    className={`p-2 rounded-xl border text-left cursor-pointer transition-all ${
                      directCategory === 'general'
                        ? 'bg-white dark:bg-slate-900 border-blue-500 shadow-xs ring-2 ring-blue-400/20'
                        : 'bg-blue-100/40 dark:bg-blue-900/20 border-transparent text-slate-500'
                    }`}
                  >
                    <span className="block text-xs font-bold text-[#1A3668] dark:text-white">🛡️ General Admin</span>
                    <span className="text-[10px] text-slate-500 block">Calendar, Career Projects, Messages</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDirectCategory('fanclub')}
                    className={`p-2 rounded-xl border text-left cursor-pointer transition-all ${
                      directCategory === 'fanclub'
                        ? 'bg-white dark:bg-slate-900 border-amber-500 shadow-xs ring-2 ring-amber-400/20'
                        : 'bg-blue-100/40 dark:bg-blue-900/20 border-transparent text-slate-500'
                    }`}
                  >
                    <span className="block text-xs font-bold text-amber-900 dark:text-amber-200">🌟 Fan Club Admin</span>
                    <span className="text-[10px] text-slate-500 block">Edit specific fan club & events only</span>
                  </button>
                </div>

                {/* If Fan Club Admin, select club(s) */}
                {directCategory === 'fanclub' && (
                  <div className="space-y-2 p-3 rounded-2xl bg-amber-50/70 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-bold text-amber-900 dark:text-amber-200">
                        Assign Fan Clubs <span className="text-[11px] font-medium text-slate-500">({directSelectedClubNames.length} selected)</span>
                      </label>
                      {directSelectedClubNames.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setDirectSelectedClubIds([]);
                            setDirectSelectedClubNames([]);
                          }}
                          className="text-[11px] font-semibold text-rose-500 hover:underline cursor-pointer"
                        >
                          Clear all
                        </button>
                      )}
                    </div>

                    {/* Selected club badges */}
                    {directSelectedClubNames.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5 p-2 rounded-xl bg-white/80 dark:bg-slate-900 border border-amber-200 dark:border-amber-900">
                        {directSelectedClubNames.map((cName) => {
                          const matchingClub = fanClubs.find((fc) => fc.name.trim().toLowerCase() === cName.trim().toLowerCase());
                          return (
                            <span
                              key={cName}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-200/90 dark:bg-amber-800 text-amber-950 dark:text-amber-100 shadow-2xs"
                            >
                              <span>{matchingClub?.flagEmoji || '🌟'}</span>
                              <span>{cName}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  setDirectSelectedClubNames(directSelectedClubNames.filter((n) => n !== cName));
                                  if (matchingClub) {
                                    setDirectSelectedClubIds(directSelectedClubIds.filter((id) => id !== matchingClub.id));
                                  }
                                }}
                                className="text-amber-800 dark:text-amber-200 hover:text-rose-600 ml-0.5 cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </span>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="text-[11px] text-amber-800/80 dark:text-amber-300 italic px-1">
                        Select one or more fan clubs below that this admin can manage.
                      </div>
                    )}

                    {/* Scrollable multi-select checklist of existing fan clubs */}
                    <div className="max-h-36 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-1.5 space-y-1">
                      {fanClubs.length === 0 ? (
                        <div className="text-xs text-slate-400 p-2">No fan clubs registered in directory yet.</div>
                      ) : (
                        fanClubs.map((club) => {
                          const isChecked =
                            directSelectedClubIds.includes(club.id) ||
                            directSelectedClubNames.some((n) => n.trim().toLowerCase() === club.name.trim().toLowerCase());

                          return (
                            <label
                              key={club.id}
                              className={`flex items-center gap-2.5 p-1.5 rounded-lg cursor-pointer transition-colors text-xs font-semibold ${
                                isChecked
                                  ? 'bg-amber-100/80 dark:bg-amber-900/40 text-amber-950 dark:text-amber-100 font-bold'
                                  : 'hover:bg-slate-50 dark:hover:bg-slate-755 text-[#1A3668] dark:text-slate-200'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setDirectSelectedClubIds((prev) => prev.includes(club.id) ? prev : [...prev, club.id]);
                                    setDirectSelectedClubNames((prev) =>
                                      prev.some((n) => n.trim().toLowerCase() === club.name.trim().toLowerCase())
                                        ? prev
                                        : [...prev, club.name]
                                    );
                                  } else {
                                    setDirectSelectedClubIds((prev) => prev.filter((id) => id !== club.id));
                                    setDirectSelectedClubNames((prev) =>
                                      prev.filter((n) => n.trim().toLowerCase() !== club.name.trim().toLowerCase())
                                    );
                                  }
                                }}
                                className="w-4 h-4 rounded text-amber-600 focus:ring-amber-400 cursor-pointer"
                              />
                              <span className="text-sm shrink-0">{club.flagEmoji || '🚩'}</span>
                              <span className="flex-1 truncate">
                                {club.name}
                                {club.countryName ? ` (${club.countryName})` : ''}
                              </span>
                            </label>
                          );
                        })
                      )}
                    </div>

                    {/* Write-in to add extra / custom fan club name */}
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="text"
                        value={directCustomClubName}
                        onChange={(e) => setDirectCustomClubName(e.target.value)}
                        placeholder="Type another fan club name..."
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            const val = directCustomClubName.trim();
                            if (val && !directSelectedClubNames.includes(val)) {
                              setDirectSelectedClubNames([...directSelectedClubNames, val]);
                              setDirectCustomClubName('');
                            }
                          }
                        }}
                        className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const val = directCustomClubName.trim();
                          if (val && !directSelectedClubNames.includes(val)) {
                            setDirectSelectedClubNames([...directSelectedClubNames, val]);
                            setDirectCustomClubName('');
                          }
                        }}
                        className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer shrink-0"
                      >
                        + Add Club
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="email"
                    required
                    value={directEmail}
                    onChange={(e) => setDirectEmail(e.target.value)}
                    placeholder="Admin Email (e.g. name@gmail.com)"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none"
                  />
                  <input
                    type="text"
                    value={directDisplayName}
                    onChange={(e) => setDirectDisplayName(e.target.value)}
                    placeholder="Display Name (e.g. PH Team Lead)"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none"
                  />
                </div>

                <div>
                  <input
                    type="password"
                    required
                    value={directPassword}
                    onChange={(e) => setDirectPassword(e.target.value)}
                    placeholder="Assign Password / Passcode (min 6 chars)"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none"
                  />
                </div>

                {directError && (
                  <div className="p-2 rounded-xl bg-rose-50 text-rose-600 text-xs font-bold">
                    {directError}
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setIsDirectCreateOpen(false)}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={directLoading}
                    className="px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs cursor-pointer"
                  >
                    {directLoading ? 'Creating...' : 'Create Admin Account'}
                  </button>
                </div>
              </form>
            )}

            {/* Scope Edit Inline Subform */}
            {editingAdminScope && (
              <form onSubmit={handleSaveAdminScope} className="p-4 mb-3 rounded-2xl bg-amber-50/90 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 space-y-3 animate-in fade-in duration-150">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-amber-900 dark:text-amber-200">
                      Edit Scope & Permissions for: <span className="font-extrabold">{editingAdminScope.displayName || editingAdminScope.email}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Switch this admin between General Admin and Fan Club Admin
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingAdminScope(null)}
                    className="text-xs text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Category Radio */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setScopeCategoryEdit('general')}
                    className={`p-2 rounded-xl border text-left cursor-pointer transition-all ${
                      scopeCategoryEdit === 'general'
                        ? 'bg-white dark:bg-slate-900 border-blue-500 shadow-xs ring-2 ring-blue-400/20'
                        : 'bg-amber-100/40 dark:bg-amber-900/20 border-transparent text-slate-500'
                    }`}
                  >
                    <span className="block text-xs font-bold text-[#1A3668] dark:text-white">🛡️ General Admin</span>
                    <span className="text-[10px] text-slate-500 block">Edit Calendar Events, Career Projects & Messages</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setScopeCategoryEdit('fanclub')}
                    className={`p-2 rounded-xl border text-left cursor-pointer transition-all ${
                      scopeCategoryEdit === 'fanclub'
                        ? 'bg-white dark:bg-slate-900 border-amber-500 shadow-xs ring-2 ring-amber-400/20'
                        : 'bg-amber-100/40 dark:bg-amber-900/20 border-transparent text-slate-500'
                    }`}
                  >
                    <span className="block text-xs font-bold text-amber-900 dark:text-amber-200">🌟 Fan Club Admin</span>
                    <span className="text-[10px] text-slate-500 block">Edit specific assigned fan club only</span>
                  </button>
                </div>

                {/* If Fan Club Admin, select assigned club(s) */}
                {scopeCategoryEdit === 'fanclub' && (
                  <div className="space-y-2 p-3 rounded-2xl bg-white/90 dark:bg-slate-900 border border-amber-200 dark:border-amber-800">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-bold text-amber-900 dark:text-amber-200">
                        Assign Fan Clubs <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">({scopeSelectedClubNames.length} selected - admin can edit all checked clubs)</span>
                      </label>
                      {scopeSelectedClubNames.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setScopeSelectedClubIds([]);
                            setScopeSelectedClubNames([]);
                          }}
                          className="text-[11px] font-semibold text-rose-500 hover:underline cursor-pointer"
                        >
                          Clear all
                        </button>
                      )}
                    </div>

                    {/* Selected club badges */}
                    {scopeSelectedClubNames.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5 p-2 rounded-xl bg-amber-50/60 dark:bg-amber-950/40 border border-amber-100 dark:border-amber-900">
                        {scopeSelectedClubNames.map((cName) => {
                          const matchingClub = fanClubs.find((fc) => fc.name.trim().toLowerCase() === cName.trim().toLowerCase());
                          return (
                            <span
                              key={cName}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-200/90 dark:bg-amber-800 text-amber-950 dark:text-amber-100 shadow-2xs"
                            >
                              <span>{matchingClub?.flagEmoji || '🌟'}</span>
                              <span>{cName}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  setScopeSelectedClubNames(scopeSelectedClubNames.filter((n) => n !== cName));
                                  if (matchingClub) {
                                    setScopeSelectedClubIds(scopeSelectedClubIds.filter((id) => id !== matchingClub.id));
                                  }
                                }}
                                className="text-amber-800 dark:text-amber-200 hover:text-rose-600 ml-0.5 cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </span>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="text-[11px] text-amber-800/80 dark:text-amber-300 italic px-1">
                        No fan clubs selected yet. Check the clubs below or type a custom name.
                      </div>
                    )}

                    {/* Scrollable multi-select checklist of existing fan clubs */}
                    <div className="max-h-44 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 p-2 space-y-1">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1 mb-1">
                        Directory Fan Clubs (Click to check / uncheck)
                      </div>
                      {fanClubs.length === 0 ? (
                        <div className="text-xs text-slate-400 p-2">No fan clubs registered in directory yet.</div>
                      ) : (
                        fanClubs.map((club) => {
                          const isChecked =
                            scopeSelectedClubIds.includes(club.id) ||
                            scopeSelectedClubNames.some((n) => n.trim().toLowerCase() === club.name.trim().toLowerCase());

                          return (
                            <label
                              key={club.id}
                              className={`flex items-center gap-2.5 p-2 rounded-lg cursor-pointer transition-colors text-xs font-semibold ${
                                isChecked
                                  ? 'bg-amber-100/70 dark:bg-amber-900/40 text-amber-950 dark:text-amber-100 font-bold'
                                  : 'hover:bg-slate-50 dark:hover:bg-slate-750 text-[#1A3668] dark:text-slate-200'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setScopeSelectedClubIds((prev) => prev.includes(club.id) ? prev : [...prev, club.id]);
                                    setScopeSelectedClubNames((prev) =>
                                      prev.some((n) => n.trim().toLowerCase() === club.name.trim().toLowerCase())
                                        ? prev
                                        : [...prev, club.name]
                                    );
                                  } else {
                                    setScopeSelectedClubIds((prev) => prev.filter((id) => id !== club.id));
                                    setScopeSelectedClubNames((prev) =>
                                      prev.filter((n) => n.trim().toLowerCase() !== club.name.trim().toLowerCase())
                                    );
                                  }
                                }}
                                className="w-4 h-4 rounded text-amber-600 focus:ring-amber-400 cursor-pointer"
                              />
                              <span className="text-sm shrink-0">{club.flagEmoji || '🚩'}</span>
                              <span className="flex-1 truncate">
                                {club.name}
                                {club.countryName ? ` (${club.countryName})` : ''}
                              </span>
                            </label>
                          );
                        })
                      )}
                    </div>

                    {/* Write-in to add extra / custom fan club name */}
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="text"
                        value={scopeCustomClubName}
                        onChange={(e) => setScopeCustomClubName(e.target.value)}
                        placeholder="Type another fan club name..."
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            const val = scopeCustomClubName.trim();
                            if (val && !scopeSelectedClubNames.includes(val)) {
                              setScopeSelectedClubNames([...scopeSelectedClubNames, val]);
                              setScopeCustomClubName('');
                            }
                          }
                        }}
                        className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const val = scopeCustomClubName.trim();
                          if (val && !scopeSelectedClubNames.includes(val)) {
                            setScopeSelectedClubNames([...scopeSelectedClubNames, val]);
                            setScopeCustomClubName('');
                          }
                        }}
                        className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer shrink-0"
                      >
                        + Add Club
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setEditingAdminScope(null)}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-xs cursor-pointer"
                  >
                    Save Scope Changes
                  </button>
                </div>
              </form>
            )}

            {/* List of Admins (Filtered) */}
            <div className="flex-1 overflow-y-auto py-2 space-y-3 min-h-[160px] max-h-[55vh] pr-1">
              {(() => {
                const nonOwnerAdmins = registeredAdmins.filter((acc) => acc.role !== 'owner');

                const filtered = nonOwnerAdmins.filter((acc) => {
                  const isPending = acc.status === 'pending';
                  const isFanClub = acc.adminCategory === 'fanclub';
                  const isGeneral = !acc.adminCategory || acc.adminCategory === 'general';

                  if (adminTabFilter === 'pending' && !isPending) return false;
                  if (adminTabFilter === 'fanclub' && (isPending || !isFanClub)) return false;
                  if (adminTabFilter === 'general' && (isPending || !isGeneral)) return false;

                  if (adminSearchQuery.trim()) {
                    const q = adminSearchQuery.toLowerCase();
                    const name = (acc.displayName || '').toLowerCase();
                    const email = acc.email.toLowerCase();
                    const club = (acc.assignedClubName || '').toLowerCase();
                    if (!name.includes(q) && !email.includes(q) && !club.includes(q)) return false;
                  }
                  return true;
                });

                if (filtered.length === 0) {
                  return (
                    <div className="text-center py-8 px-4 text-slate-400 text-xs">
                      <Shield className="w-8 h-8 mx-auto mb-2 opacity-40 text-blue-500" />
                      <p className="font-semibold text-slate-500 dark:text-slate-400">
                        {adminSearchQuery ? 'No matching admin accounts found.' : 'No admins in this category.'}
                      </p>
                      <p className="mt-1 text-[11px]">Click "+ Add Admin Directly" above to create an admin account immediately.</p>
                    </div>
                  );
                }

                return (
                  <div className="space-y-2.5">
                    {filtered.map((acc) => {
                      const isPending = acc.status === 'pending';
                      const isFanClub = acc.adminCategory === 'fanclub';

                      return (
                        <div
                          key={acc.id}
                          className={`p-3.5 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs ${
                            isPending
                              ? 'bg-amber-50/80 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800'
                              : isFanClub
                              ? 'bg-amber-50/40 dark:bg-amber-950/20 border-amber-200/80 dark:border-amber-900/60'
                              : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200/80 dark:border-slate-700'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className={`w-9 h-9 rounded-2xl flex items-center justify-center font-bold text-sm shrink-0 shadow-2xs ${
                                isPending
                                  ? 'bg-amber-100 dark:bg-amber-900/60 text-amber-700'
                                  : isFanClub
                                  ? 'bg-amber-200 dark:bg-amber-900 text-amber-800 dark:text-amber-200'
                                  : 'bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300'
                              }`}
                            >
                              {isPending ? '⏳' : isFanClub ? '🌟' : '🛡️'}
                            </div>

                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs font-bold text-[#1A3668] dark:text-white truncate">
                                  {acc.displayName || acc.email.split('@')[0]}
                                </span>

                                {/* Scope / Category Badge */}
                                {isPending ? (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-200 dark:bg-amber-900 text-amber-900 dark:text-amber-200">
                                    Pending Approval
                                  </span>
                                ) : isFanClub ? (
                                  <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-amber-200 dark:bg-amber-900 text-amber-900 dark:text-amber-200 flex items-center gap-1 max-w-[280px] sm:max-w-none">
                                    <span>🌟 Fan Club Admin:</span>
                                    <span className="underline decoration-amber-400 truncate">
                                      {acc.assignedClubNames?.join(', ') || acc.assignedClubName || 'Assigned Club'}
                                    </span>
                                  </span>
                                ) : (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
                                    🛡️ General Admin
                                  </span>
                                )}
                              </div>

                              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                                {acc.email}
                              </div>

                              <div className="text-[10px] text-slate-400 mt-0.5">
                                {isPending
                                  ? `Requested: ${new Date(acc.createdAt).toLocaleDateString()}`
                                  : acc.lastLoginAt
                                  ? `Last active: ${new Date(acc.lastLoginAt).toLocaleDateString()}`
                                  : `Approved: ${new Date(acc.approvedAt || acc.createdAt).toLocaleDateString()}`}
                                {isFanClub && (acc.assignedClubNames?.length || acc.assignedClubName) && (
                                  <span className="ml-1 text-amber-600 dark:text-amber-400 font-semibold">
                                    • Assigned to {acc.assignedClubNames?.join(', ') || acc.assignedClubName}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Action Buttons for Hub Owner */}
                          {isOwner && (
                            <div className="flex items-center gap-1.5 self-end sm:self-auto shrink-0">
                              {isPending ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleApproveAdmin(acc.email)}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs cursor-pointer active:scale-95 transition-all"
                                    title={`Approve admin access for ${acc.email}`}
                                  >
                                    <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                                    <span>Approve</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleRejectAdmin(acc.email)}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-rose-50 text-slate-600 hover:text-rose-600 text-xs font-bold border border-slate-200 dark:border-slate-700 cursor-pointer transition-all"
                                    title={`Decline admin request for ${acc.email}`}
                                  >
                                    <X className="w-3.5 h-3.5" />
                                    <span>Decline</span>
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const initialIds = acc.assignedClubIds && acc.assignedClubIds.length > 0
                                        ? [...acc.assignedClubIds]
                                        : acc.assignedClubId ? [acc.assignedClubId] : [];
                                      const initialNames = acc.assignedClubNames && acc.assignedClubNames.length > 0
                                        ? [...acc.assignedClubNames]
                                        : acc.assignedClubName ? acc.assignedClubName.split(',').map((s) => s.trim()).filter(Boolean) : [];

                                      setEditingAdminScope(acc);
                                      setScopeCategoryEdit(acc.adminCategory || 'general');
                                      setScopeClubIdEdit(acc.assignedClubId || '');
                                      setScopeClubNameEdit(acc.assignedClubName || '');
                                      setScopeSelectedClubIds(initialIds);
                                      setScopeSelectedClubNames(initialNames);
                                      setScopeCustomClubName('');
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-amber-50 dark:hover:bg-amber-950/50 text-slate-700 dark:text-slate-300 hover:text-amber-700 border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer transition-colors shadow-2xs"
                                    title="Edit admin category or reassign fan club(s)"
                                  >
                                    <Edit2 className="w-3.5 h-3.5 text-amber-500" />
                                    <span>Edit Scope</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleDeleteAdmin(acc.email)}
                                    className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                                    title={`Revoke admin access for ${acc.email}`}
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>

            {/* Footer Buttons */}
            <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setAdminAccountsModalOpen(false);
                  openLoginModal('admin', 'register');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 cursor-pointer transition-all"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Open Registration Form</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setAdminAccountsModalOpen(false);
                  setIsDirectCreateOpen(false);
                  setEditingAdminScope(null);
                }}
                className="px-5 py-2 rounded-full text-xs font-bold text-white bg-[#1A3668] dark:bg-slate-700 hover:bg-slate-800 cursor-pointer shadow-xs"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: LOG IN & ACTIVITY AUDIT HISTORY (OWNER & ADMIN)         */}
      {/* ============================================================== */}
      {auditModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-[28px] shadow-2xl w-full max-w-2xl p-6 max-h-[90vh] flex flex-col animate-in fade-in zoom-in-95 duration-150 border border-slate-100 dark:border-slate-800">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/80 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-purple-100 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 flex items-center justify-center">
                  <ClipboardList className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#1A3668] dark:text-white">
                    Log In & Activity History
                  </h3>
                  <p className="text-xs font-semibold text-[#607494] dark:text-slate-400">
                    Real-time cross-device audit history of who logged in and what was edited
                  </p>
                </div>
              </div>
              <button
                onClick={() => setAuditModalOpen(false)}
                className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Filter Tabs & Search */}
            <div className="py-3 space-y-2.5">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs font-bold">
                {[
                  { id: 'all', label: 'All Activities' },
                  { id: 'logins', label: '🔑 Logins & Auth' },
                  { id: 'events', label: '📅 Events' },
                  { id: 'fanhub', label: '🥑 Fan Hub & Projects' },
                  { id: 'settings', label: '⚙️ Settings' }
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setAuditFilterTab(tab.id as any)}
                    className={`px-3 py-1.5 rounded-full shrink-0 transition-all cursor-pointer ${
                      auditFilterTab === tab.id
                        ? 'bg-[#1A3668] dark:bg-purple-600 text-white shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={auditSearchQuery}
                  onChange={(e) => setAuditSearchQuery(e.target.value)}
                  placeholder="Filter logs by email, event name, or detail..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-8 pr-3 py-1.5 text-xs text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                />
              </div>
            </div>

            {/* Logs List */}
            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 min-h-[250px]">
              {(() => {
                const filtered = auditLogs.filter((log) => {
                  // Tab filter
                  if (auditFilterTab === 'logins' && !['login', 'login_failed', 'logout', 'password_changed'].includes(log.actionType)) {
                    return false;
                  }
                  if (auditFilterTab === 'events' && !['create_event', 'edit_event', 'delete_event'].includes(log.actionType)) {
                    return false;
                  }
                  if (auditFilterTab === 'fanhub' && !['edit_fan_club', 'delete_fan_club', 'edit_food_project', 'delete_food_project'].includes(log.actionType)) {
                    return false;
                  }
                  if (auditFilterTab === 'settings' && !['update_settings'].includes(log.actionType)) {
                    return false;
                  }

                  // Search filter
                  if (auditSearchQuery.trim()) {
                    const q = auditSearchQuery.toLowerCase();
                    const matchEmail = (log.userEmail || '').toLowerCase().includes(q);
                    const matchDetails = (log.details || '').toLowerCase().includes(q);
                    const matchAction = (log.actionType || '').toLowerCase().includes(q);
                    return matchEmail || matchDetails || matchAction;
                  }
                  return true;
                });

                if (filtered.length === 0) {
                  return (
                    <div className="py-12 text-center text-xs text-slate-400 flex flex-col items-center justify-center gap-1.5">
                      <ClipboardList className="w-8 h-8 opacity-30 text-purple-600 mb-1" />
                      <span className="font-bold text-[#1A3668] dark:text-slate-300">No activity logs recorded yet</span>
                      <span>Logins, edits, and schedule updates will be logged here in real-time.</span>
                    </div>
                  );
                }

                return filtered.map((entry) => {
                  const isLogin = entry.actionType === 'login';
                  const isLoginFailed = entry.actionType === 'login_failed';
                  const isDelete = entry.actionType.includes('delete');
                  const isPassword = entry.actionType === 'password_changed';

                  const badgeClass = isLogin
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                    : isLoginFailed || isDelete
                    ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                    : isPassword
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                    : 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 border-purple-200 dark:border-purple-800';

                  // Format timestamp in Bangkok time and local time
                  const dateObj = new Date(entry.timestamp);
                  const bkkTime = new Intl.DateTimeFormat('en-GB', {
                    timeZone: 'Asia/Bangkok',
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: true
                  }).format(dateObj);

                  return (
                    <div
                      key={entry.id}
                      className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/80 flex flex-col gap-1.5 text-xs"
                    >
                      <div className="flex items-center justify-between flex-wrap gap-1.5">
                        <div className="flex items-center gap-2">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${badgeClass}`}>
                            {entry.actionType.replace('_', ' ')}
                          </span>
                          <span className="font-bold text-[#1A3668] dark:text-white">
                            {entry.role === 'owner' ? 'Hub Owner' : entry.userEmail}
                          </span>
                          <span className="text-[10px] font-semibold text-slate-400">
                            ({entry.role === 'owner' ? '👑 Owner' : '🛡️ Admin'})
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 font-medium">
                          <span>{bkkTime} BKK</span>
                        </div>
                      </div>

                      <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-medium">
                        {entry.details.replace(/ernestthestan@gmail\.com/gi, 'Hub Owner')}
                      </p>

                      {entry.deviceInfo && (
                        <div className="text-[10px] text-slate-400 flex items-center gap-1 pt-0.5">
                          <span>Device:</span>
                          <span className="font-mono">{entry.deviceInfo}</span>
                        </div>
                      )}
                    </div>
                  );
                });
              })()}
            </div>

            {/* Footer */}
            <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between text-xs text-slate-400">
              <span>{auditLogs.length} total logged activities</span>
              <button
                onClick={() => setAuditModalOpen(false)}
                style={{ backgroundColor: currentAccent.colorHex }}
                className="px-4 py-1.5 rounded-full text-xs font-bold text-white shadow-xs cursor-pointer"
              >
                Close History
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 2: CUSTOMIZE BANNER, GREETING & MEMBER PILLS (OWNER)     */}
      {/* ============================================================== */}
      {settingsModalOpen && (
        <div
          onClick={() => setSettingsModalOpen(false)}
          className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4 cursor-pointer"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 rounded-[28px] shadow-xl w-full max-w-md p-6 max-h-[90vh] overflow-y-auto border border-slate-100 dark:border-slate-800 cursor-default"
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-[#1A3668] dark:text-white">
                Customize Banner, Header & Members
              </h3>
              <button
                onClick={() => setSettingsModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSettings} className="space-y-4">
              {/* Account Security & Password Management Shortcut */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-1.5 text-xs font-bold text-[#1A3668] dark:text-white">
                    <Key className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                    <span>Account Security & Passwords</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setSettingsModalOpen(false);
                      openChangePasswordModal();
                    }}
                    className="text-xs font-bold text-purple-600 dark:text-purple-400 hover:underline cursor-pointer"
                  >
                    Change Password →
                  </button>
                </div>
                <p className="text-[11px] font-medium text-[#607494] dark:text-slate-400">
                  Manage your private Owner login password and administrator security.
                </p>
              </div>

              {/* Default Time Format Selection */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 space-y-2">
                <label className="flex items-center gap-1.5 text-xs font-bold text-[#1A3668] dark:text-white">
                  <Clock className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                  <span>Time Display Format</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDraftTimeFormat('12h')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition-all border cursor-pointer flex items-center justify-center gap-1.5 ${
                      draftTimeFormat === '12h'
                        ? 'bg-[#1A3668] dark:bg-purple-600 text-white border-[#1A3668] dark:border-purple-600 shadow-xs'
                        : 'bg-white dark:bg-slate-900 text-[#526586] dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span>12-Hour (6:00 PM)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDraftTimeFormat('24h')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition-all border cursor-pointer flex items-center justify-center gap-1.5 ${
                      draftTimeFormat === '24h'
                        ? 'bg-[#1A3668] dark:bg-purple-600 text-white border-[#1A3668] dark:border-purple-600 shadow-xs'
                        : 'bg-white dark:bg-slate-900 text-[#526586] dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span>24-Hour (18:00)</span>
                  </button>
                </div>
              </div>

              {/* Website Icon & Browser Favicon Selection */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-1.5 text-xs font-bold text-[#1A3668] dark:text-white">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Website Icon & Browser Favicon</span>
                  </label>
                  <span className="text-[10.5px] font-semibold text-purple-700 dark:text-purple-300 bg-purple-100 dark:bg-purple-950/80 px-2 py-0.5 rounded-full">
                    Live Tab Icon
                  </span>
                </div>
                <p className="text-[11px] text-[#607494] dark:text-slate-400">
                  This icon appears on your browser tab, bookmarks bar, and when saved as a mobile home screen shortcut.
                </p>

                {/* Preset Options */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={() => setDraftWebsiteIcon('trio')}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all flex flex-col items-center text-center gap-1.5 ${
                      draftWebsiteIcon === 'trio' || !draftWebsiteIcon
                        ? 'bg-purple-50 dark:bg-purple-950/60 border-purple-500 text-purple-900 dark:text-purple-200 ring-2 ring-purple-400/30 font-bold'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-[#526586] dark:text-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center justify-center -space-x-1 py-1">
                      <span className="w-5 h-5 rounded-full bg-purple-600 flex items-center justify-center text-[10px] text-white shadow-xs">🥑</span>
                      <span className="w-5 h-5 rounded-full bg-sky-500 flex items-center justify-center text-[10px] text-white shadow-xs">🌊</span>
                      <span className="w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center text-[10px] text-white shadow-xs">💚</span>
                    </div>
                    <span className="text-[11px] font-bold">Official Trio</span>
                    <span className="text-[9.5px] text-slate-400">Default SVG</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDraftWebsiteIcon('jimmy')}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all flex flex-col items-center text-center gap-1.5 ${
                      draftWebsiteIcon === 'jimmy'
                        ? 'bg-purple-50 dark:bg-purple-950/60 border-purple-500 text-purple-900 dark:text-purple-200 ring-2 ring-purple-400/30 font-bold'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-[#526586] dark:text-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    <div className="w-7 h-7 rounded-full bg-purple-600 flex items-center justify-center text-sm shadow-xs text-white">
                      🥑
                    </div>
                    <span className="text-[11px] font-bold">Jimmy</span>
                    <span className="text-[9.5px] text-slate-400">Avocado Violet</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDraftWebsiteIcon('sea')}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all flex flex-col items-center text-center gap-1.5 ${
                      draftWebsiteIcon === 'sea'
                        ? 'bg-sky-50 dark:bg-sky-950/60 border-sky-500 text-sky-900 dark:text-sky-200 ring-2 ring-sky-400/30 font-bold'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-[#526586] dark:text-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    <div className="w-7 h-7 rounded-full bg-sky-600 flex items-center justify-center text-sm shadow-xs text-white">
                      🌊
                    </div>
                    <span className="text-[11px] font-bold">Sea</span>
                    <span className="text-[9.5px] text-slate-400">Ocean Azure</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDraftWebsiteIcon('avocean')}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all flex flex-col items-center text-center gap-1.5 ${
                      draftWebsiteIcon === 'avocean'
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 text-emerald-900 dark:text-emerald-200 ring-2 ring-emerald-400/30 font-bold'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-[#526586] dark:text-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    <div className="w-7 h-7 rounded-full bg-emerald-600 flex items-center justify-center text-sm shadow-xs text-white">
                      💚
                    </div>
                    <span className="text-[11px] font-bold">Avocean</span>
                    <span className="text-[9.5px] text-slate-400">Fan Heart</span>
                  </button>
                </div>

                {/* Custom Icon / Emoji / Image Input */}
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-[#526586] dark:text-slate-400">
                      Or use custom emoji or image URL:
                    </label>
                    {draftWebsiteIcon && !['trio', 'jimmy', 'sea', 'avocean'].includes(draftWebsiteIcon) && (
                      <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">Custom Active</span>
                    )}
                  </div>
                  <input
                    type="text"
                    value={draftWebsiteIcon === 'trio' || draftWebsiteIcon === 'jimmy' || draftWebsiteIcon === 'sea' || draftWebsiteIcon === 'avocean' ? '' : draftWebsiteIcon}
                    onChange={(e) => setDraftWebsiteIcon(e.target.value.trim() || 'trio')}
                    placeholder="Enter custom emoji (e.g. 🥑, 🌊, 🫶, 🐬) or image URL"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-[#1A3668] dark:text-white placeholder:text-slate-400"
                  />
                </div>

                {/* Live Tab Preview Box */}
                <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Live Browser Tab Preview
                  </span>
                  <div className="flex items-center gap-2 max-w-[220px] bg-white dark:bg-slate-800 py-1.5 px-3 rounded-lg border border-slate-200 dark:border-slate-700 shadow-xs">
                    <span className="text-sm shrink-0">
                      {draftWebsiteIcon === 'jimmy'
                        ? '🥑'
                        : draftWebsiteIcon === 'sea'
                        ? '🌊'
                        : draftWebsiteIcon === 'avocean'
                        ? '💚'
                        : draftWebsiteIcon && !['trio', 'jimmy', 'sea', 'avocean'].includes(draftWebsiteIcon)
                        ? draftWebsiteIcon.length <= 4 ? draftWebsiteIcon : '🌐'
                        : '🥑'}
                    </span>
                    <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 truncate">
                      JIMMY SEA AVOCEAN HUB
                    </span>
                    <span className="text-slate-400 text-[10px] ml-auto">✕</span>
                  </div>
                </div>

                {/* Website Social Share & Link Preview Card (OpenGraph 1200x630) */}
                <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Website Social Share & Link Preview (1200 × 630)
                    </span>
                    <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                      Live
                    </span>
                  </div>
                  <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 shadow-xs bg-white dark:bg-slate-800">
                    <img
                      src="/og-image.jpg"
                      alt="Website Social Share Preview"
                      className="w-full h-auto max-h-44 object-cover"
                    />
                    <div className="p-2.5 bg-slate-50 dark:bg-slate-800/90 border-t border-slate-100 dark:border-slate-700 space-y-0.5">
                      <span className="text-[9.5px] font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400 block truncate">
                        {typeof window !== 'undefined' ? window.location.host : 'jimmy-sea-hub'}
                      </span>
                      <p className="text-xs font-black text-[#1A3668] dark:text-white truncate">
                        JIMMY SEA AVOCEAN HUB
                      </p>
                      <p className="text-[10.5px] text-[#607494] dark:text-slate-400 truncate">
                        Official Fan Schedule, Live Streams, Appearances & Trending Projects for Jimmy, Sea, and Avocean 🥑🌊💚
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Dedicated Banner Photos Manager (Never a single confusing long line!) */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 space-y-3.5">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="block text-xs font-bold uppercase tracking-wider text-purple-700 dark:text-purple-400">
                      Banner Photos ({draftBannerPhotos.length})
                    </span>
                    <p className="text-[11px] text-[#607494] dark:text-slate-400">
                      Individual photo cards with thumbnails & instant delete buttons
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => bannerFileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-purple-700 dark:text-purple-300 hover:underline cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Upload Image</span>
                  </button>
                </div>

                {/* List of Banner Photos - Each is an individual item, NEVER one long line */}
                {draftBannerPhotos.length === 0 ? (
                  <div className="py-5 px-3 text-center text-xs text-slate-400 bg-white dark:bg-slate-900 rounded-xl border border-dashed border-slate-300 dark:border-slate-700">
                    No custom banner photos yet. Add photo URLs below or upload from device.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {draftBannerPhotos.map((photoUrl, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3 shadow-xs"
                      >
                        {/* Thumbnail & Order */}
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <img
                            src={photoUrl}
                            alt={`Banner photo ${idx + 1}`}
                            className="w-14 h-10 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0 bg-slate-100"
                            onError={(e) => {
                              (e.currentTarget as HTMLElement).style.opacity = '0.5';
                            }}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 mb-0.5">
                              <span className="text-xs font-bold text-[#1A3668] dark:text-white">
                                Photo #{idx + 1}
                              </span>
                              {idx === 0 && (
                                <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300">
                                  Primary
                                </span>
                              )}
                            </div>
                            {/* Distinct, readable URL preview */}
                            <div className="flex items-center gap-1.5">
                              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate max-w-[180px] sm:max-w-[260px] block">
                                {photoUrl.startsWith('data:') ? 'Local file uploaded' : photoUrl}
                              </span>
                              {!photoUrl.startsWith('data:') && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard.writeText(photoUrl);
                                    setCopiedBannerUrlIdx(idx);
                                    showToast('Photo URL copied!');
                                    setTimeout(() => setCopiedBannerUrlIdx(null), 2000);
                                  }}
                                  className="text-slate-400 hover:text-purple-600 p-0.5 cursor-pointer"
                                  title="Copy URL"
                                >
                                  {copiedBannerUrlIdx === idx ? (
                                    <Check className="w-3 h-3 text-emerald-600" />
                                  ) : (
                                    <Copy className="w-3 h-3" />
                                  )}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Reorder and Red Delete Button */}
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleDraftMovePhoto(idx, idx - 1)}
                            disabled={idx === 0}
                            className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-20 cursor-pointer"
                            title="Move Up"
                          >
                            <ChevronUp className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDraftMovePhoto(idx, idx + 1)}
                            disabled={idx === draftBannerPhotos.length - 1}
                            className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-20 cursor-pointer"
                            title="Move Down"
                          >
                            <ChevronDown className="w-4 h-4" />
                          </button>
                          {/* Distinct Red Delete Button with text and trash icon */}
                          <button
                            type="button"
                            onClick={() => handleDraftRemovePhoto(idx)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 text-rose-600 dark:text-rose-400 text-xs font-bold transition-all cursor-pointer border border-rose-200 dark:border-rose-900"
                            title={`Delete Photo #${idx + 1}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Add Photo Input / Batch Paste */}
                <div className="pt-1 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-[#526586] dark:text-slate-400">
                      {showBatchUrlInput ? 'Paste Multiple URLs (One per line)' : 'Add Photo URL'}
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowBatchUrlInput(!showBatchUrlInput)}
                      className="text-[11px] font-bold text-purple-600 dark:text-purple-400 hover:underline cursor-pointer"
                    >
                      {showBatchUrlInput ? '← Single URL Mode' : '+ Paste Multiple URLs'}
                    </button>
                  </div>

                  {showBatchUrlInput ? (
                    <div className="space-y-2">
                      <textarea
                        rows={3}
                        value={draftBatchBannerUrls}
                        onChange={(e) => setDraftBatchBannerUrls(e.target.value)}
                        placeholder="https://example.com/photo1.jpg&#10;https://example.com/photo2.jpg&#10;https://example.com/photo3.jpg"
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-xs font-mono text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                      />
                      <button
                        type="button"
                        onClick={() => handleDraftAddPhoto(draftBatchBannerUrls)}
                        disabled={!draftBatchBannerUrls.trim()}
                        style={{ backgroundColor: currentAccent.colorHex }}
                        className="w-full py-2 rounded-xl text-xs font-bold text-white disabled:opacity-40 cursor-pointer shadow-xs"
                      >
                        Add All URLs to Collection
                      </button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <input
                        type="url"
                        value={draftNewBannerUrl}
                        onChange={(e) => setDraftNewBannerUrl(e.target.value)}
                        placeholder="Paste image URL (https://...)"
                        className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleDraftAddPhoto(draftNewBannerUrl);
                          }
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => handleDraftAddPhoto(draftNewBannerUrl)}
                        disabled={!draftNewBannerUrl.trim()}
                        style={{ backgroundColor: currentAccent.colorHex }}
                        className="px-4 py-2 rounded-xl text-xs font-bold text-white disabled:opacity-40 cursor-pointer shrink-0 shadow-xs"
                      >
                        + Add Photo
                      </button>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#526586] dark:text-slate-400 mb-1">
                    Banner Fallback Theme (If no photo URL)
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {BANNER_PRESETS.map((preset) => (
                      <button
                        type="button"
                        key={preset.id}
                        onClick={() => setDraftBannerPreset(preset.id)}
                        style={{ background: preset.gradient }}
                        className={`py-2 px-2 rounded-xl text-[11px] font-bold text-[#1A3668] border-2 cursor-pointer ${
                          draftBannerPreset === preset.id
                            ? 'border-[#1A3668] dark:border-white'
                            : 'border-white dark:border-slate-800'
                        }`}
                      >
                        {preset.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Hub Title & Size (Owner Only) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-[#526586] dark:text-slate-400">
                    Hub Title (JIMMY SEA AVOCEAN HUB)
                  </label>
                  <span className="text-[11px] font-semibold text-purple-600 dark:text-purple-400">
                    Owner Editable
                  </span>
                </div>
                <input
                  type="text"
                  value={draftBannerTitle}
                  onChange={(e) => setDraftBannerTitle(e.target.value)}
                  placeholder="JIMMY SEA AVOCEAN HUB"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm font-bold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-500"
                />
                <div>
                  <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                    Title Font Size
                  </span>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(
                      [
                        { id: 'compact', label: 'Compact', sub: '26px' },
                        { id: 'medium', label: 'Medium', sub: '32px' },
                        { id: 'large', label: 'Large', sub: '42px' },
                        { id: 'xlarge', label: 'X-Large', sub: '54px' }
                      ] as const
                    ).map((opt) => (
                      <button
                        type="button"
                        key={opt.id}
                        onClick={() => setDraftBannerTitleSize(opt.id)}
                        className={`py-1.5 px-1 rounded-xl text-center text-xs font-bold cursor-pointer transition-all border ${
                          draftBannerTitleSize === opt.id
                            ? 'bg-[#1A3668] dark:bg-purple-600 text-white border-transparent shadow-xs'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                      >
                        <div className="leading-tight">{opt.label}</div>
                        <div className="text-[9px] opacity-75">{opt.sub}</div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Header Subtitle Text & Size (Owner Only) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-[#526586] dark:text-slate-400">
                    Header Subtitle
                  </label>
                  <span className="text-[11px] font-semibold text-purple-600 dark:text-purple-400">
                    Owner Editable
                  </span>
                </div>
                <input
                  type="text"
                  value={draftBannerSubtitle}
                  onChange={(e) => setDraftBannerSubtitle(e.target.value)}
                  placeholder="Official Fan Schedule, Appearances & Trending Projects 🥑🌊💚"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-500"
                />
                <div>
                  <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                    Subtitle Font Size
                  </span>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(
                      [
                        { id: 'small', label: 'Small', sub: '11px' },
                        { id: 'medium', label: 'Medium', sub: '13px' },
                        { id: 'large', label: 'Large', sub: '15px' },
                        { id: 'xlarge', label: 'X-Large', sub: '17px' }
                      ] as const
                    ).map((opt) => (
                      <button
                        type="button"
                        key={opt.id}
                        onClick={() => setDraftBannerSubtitleSize(opt.id)}
                        className={`py-1.5 px-1 rounded-xl text-center text-xs font-bold cursor-pointer transition-all border ${
                          draftBannerSubtitleSize === opt.id
                            ? 'bg-[#1A3668] dark:bg-purple-600 text-white border-transparent shadow-xs'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                      >
                        <div className="leading-tight">{opt.label}</div>
                        <div className="text-[9px] opacity-75">{opt.sub}</div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Hub Title & Header Alignment (Owner Only: Left, Center, Right) */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-1.5 text-xs font-bold text-[#1A3668] dark:text-white">
                    <AlignLeft className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                    <span>Hub Title & Header Alignment</span>
                  </label>
                  <span className="text-[11px] font-semibold text-purple-600 dark:text-purple-400">
                    Owner Editable
                  </span>
                </div>
                <p className="text-[11px] text-[#607494] dark:text-slate-400">
                  Align Hub Title, Header Subtitle & Top Greeting to the left, center, or right.
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'left', label: 'Left', icon: AlignLeft },
                      { id: 'center', label: 'Center', icon: AlignCenter },
                      { id: 'right', label: 'Right', icon: AlignRight }
                    ] as const
                  ).map((opt) => {
                    const Icon = opt.icon;
                    const isSelected = draftHeaderAlignment === opt.id;
                    return (
                      <button
                        type="button"
                        key={opt.id}
                        onClick={() => setDraftHeaderAlignment(opt.id)}
                        className={`py-2 px-3 rounded-xl text-xs font-bold transition-all border cursor-pointer flex items-center justify-center gap-1.5 ${
                          isSelected
                            ? 'bg-[#1A3668] dark:bg-purple-600 text-white border-[#1A3668] dark:border-purple-600 shadow-xs'
                            : 'bg-white dark:bg-slate-900 text-[#526586] dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Screen Display Width & Screen Auto-Fit (Owner Only) */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-1.5 text-xs font-bold text-[#1A3668] dark:text-white">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                    <span>Screen Sizing & Display Width</span>
                  </label>
                  <span className="text-[11px] font-semibold text-purple-600 dark:text-purple-400">
                    Owner Editable
                  </span>
                </div>
                <p className="text-[11px] text-[#607494] dark:text-slate-400">
                  Automatically adjusts content, banner, and project cards to fit your computer monitor or phone smoothly.
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {(
                    [
                      { id: 'auto', label: 'Auto Fit Screen', sub: 'Responsive' },
                      { id: 'wide', label: 'Wide (1800px)', sub: 'Desktop' },
                      { id: 'ultra', label: 'Ultra (2160px)', sub: 'Large 4K' },
                      { id: 'compact', label: 'Compact (1340px)', sub: 'Classic Box' }
                    ] as const
                  ).map((w) => {
                    const isSelected = draftContainerWidth === w.id;
                    return (
                      <button
                        type="button"
                        key={w.id}
                        onClick={() => setDraftContainerWidth(w.id)}
                        className={`py-2 px-1.5 rounded-xl text-center text-xs font-bold transition-all border cursor-pointer ${
                          isSelected
                            ? 'bg-[#1A3668] dark:bg-purple-600 text-white border-[#1A3668] dark:border-purple-600 shadow-xs'
                            : 'bg-white dark:bg-slate-900 text-[#526586] dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <div className="leading-tight">{w.label}</div>
                        <div className="text-[9px] opacity-75 font-normal mt-0.5">{w.sub}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Top Greeting Subtitle & Font Size (Owner Only) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-[#526586] dark:text-slate-400">
                    Top Greeting Subtitle
                  </label>
                  <span className="text-[11px] font-semibold text-purple-600 dark:text-purple-400">
                    Owner Editable
                  </span>
                </div>
                <input
                  type="text"
                  value={draftGreeting}
                  onChange={(e) => setDraftGreeting(e.target.value)}
                  placeholder="Hey ErnestTheStan!"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-500"
                />
                <div>
                  <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                    Greeting Font Size
                  </span>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(
                      [
                        { id: 'small', label: 'Small', sub: '11px' },
                        { id: 'medium', label: 'Medium', sub: '13px' },
                        { id: 'large', label: 'Large', sub: '15px' },
                        { id: 'xlarge', label: 'X-Large', sub: '17px' }
                      ] as const
                    ).map((opt) => (
                      <button
                        type="button"
                        key={opt.id}
                        onClick={() => setDraftGreetingSize(opt.id)}
                        className={`py-1.5 px-1 rounded-xl text-center text-xs font-bold cursor-pointer transition-all border ${
                          draftGreetingSize === opt.id
                            ? 'bg-[#1A3668] dark:bg-purple-600 text-white border-transparent shadow-xs'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                      >
                        <div className="leading-tight">{opt.label}</div>
                        <div className="text-[9px] opacity-75">{opt.sub}</div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Members */}
              <div className="space-y-3">
                <label className="block text-xs font-bold text-[#526586] dark:text-slate-400">
                  Member Filter Pills (Name, Icon/Emoji & Badge Color)
                </label>
                {draftMembers.map((m, idx) => (
                  <div
                    key={m.id}
                    className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 flex items-center gap-2.5"
                  >
                    <input
                      type="text"
                      value={m.emoji}
                      onChange={(e) => {
                        const updated = [...draftMembers];
                        updated[idx].emoji = e.target.value;
                        setDraftMembers(updated);
                      }}
                      className="w-11 h-10 text-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-base text-[#1A3668] dark:text-white"
                      title="Emoji / Icon"
                    />
                    <input
                      type="text"
                      value={m.name}
                      onChange={(e) => {
                        const updated = [...draftMembers];
                        updated[idx].name = e.target.value;
                        setDraftMembers(updated);
                      }}
                      className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-bold text-[#1A3668] dark:text-white"
                      placeholder="Member name"
                    />
                    <input
                      type="color"
                      value={m.circleBg}
                      onChange={(e) => {
                        const updated = [...draftMembers];
                        updated[idx].circleBg = e.target.value;
                        setDraftMembers(updated);
                      }}
                      className="w-9 h-9 rounded-lg cursor-pointer border-0 bg-transparent"
                      title="Badge Circle Color"
                    />
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSettingsModalOpen(false)}
                  className="px-4 py-2 rounded-full text-xs font-bold text-[#526586] dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-full text-xs font-bold text-white bg-[#1A3668] dark:bg-purple-600 hover:bg-slate-800 cursor-pointer"
                >
                  Save Customizations
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* OWNER-ONLY MODAL: AUTO SCHEDULE SCANNER & APPROVAL QUEUE       */}
      {/* ============================================================== */}
      {isOwner && scheduleScannerModalOpen && (
        <OwnerScheduleScannerModal
          isOpen={scheduleScannerModalOpen}
          onClose={() => setScheduleScannerModalOpen(false)}
          ownerEmail={currentAccount?.email || currentUserEmail}
          ownerPassword={currentAccount?.password}
          initialSection={scannerInitialSection}
          currentMonthDate={currentMonthDate}
          existingEvents={events}
          existingProjects={careerProjects}
          existingFanClubs={fanClubs}
          existingFoodProjects={foodProjects}
          onApproveCandidate={handleApproveScannedEvent}
          onEditCandidate={openAddEventModalWithDraft}
          onApproveProject={handleApproveScannedProject}
          onApproveFanClub={handleApproveScannedFanClub}
          onApproveFoodSupport={handleApproveScannedFoodSupport}
        />
      )}

      {/* ============================================================== */}
      {/* MODAL 3: BACKUP / EXPORT / IMPORT JSON                         */}
      {/* ============================================================== */}
      {backupModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-[28px] shadow-xl w-full max-w-md p-6 max-h-[90vh] overflow-y-auto border border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-bold text-[#1A3668] dark:text-white">
                Backup & Restore Schedule
              </h3>
              <button
                onClick={() => setBackupModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs font-medium text-[#607494] dark:text-slate-400 mb-4">
              Your edits are stored safely in your browser. You can export a JSON backup file, import an existing backup, or reset back to default samples.
            </p>

            <div className="space-y-2 mb-4">
              <button
                onClick={handleDownloadBackup}
                className="w-full py-2.5 px-4 rounded-xl bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 text-sky-900 dark:text-sky-200 font-bold text-xs flex items-center justify-center gap-2 border border-sky-200 dark:border-sky-800 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Export Current Schedule (.json)</span>
              </button>

              <button
                onClick={handleResetToDefaults}
                className="w-full py-2 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/60 hover:text-rose-700 text-slate-600 dark:text-slate-300 font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset to Sample Schedule</span>
              </button>
            </div>

            <div className="border-t border-slate-100 dark:border-slate-800 pt-3">
              <label className="block text-xs font-bold text-[#526586] dark:text-slate-400 mb-1.5">
                Import Schedule JSON
              </label>
              <textarea
                rows={4}
                value={importJsonText}
                onChange={(e) => setImportJsonText(e.target.value)}
                placeholder="Paste backup JSON here..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 text-xs font-mono text-[#1A3668] dark:text-white mb-3 focus:outline-none focus:border-purple-400"
              />
              <button
                onClick={handleImportBackup}
                disabled={!importJsonText.trim()}
                className="w-full py-2.5 px-4 rounded-xl bg-[#1A3668] dark:bg-purple-600 disabled:opacity-40 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>Restore from JSON</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 4: LEAVE A MESSAGE (VIEWERS & FANS)                       */}
      {/* ============================================================== */}
      {leaveMessageModalOpen && (
        <div
          onClick={() => setLeaveMessageModalOpen(false)}
          className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4 cursor-pointer"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 rounded-[32px] shadow-2xl w-full max-w-2xl sm:max-w-3xl p-6 sm:p-8 max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-150 border border-slate-100 dark:border-slate-800 cursor-default"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between mb-4 pb-3.5 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div
                  style={{
                    backgroundColor:
                      msgCategory === 'thanks'
                        ? '#FFE4E6'
                        : msgCategory === 'project'
                        ? '#F3E8FF'
                        : msgCategory === 'fanclub'
                        ? '#E0F2FE'
                        : msgCategory === 'foodsupport'
                        ? '#DCFCE7'
                        : '#EDE9FE'
                  }}
                  className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-2xs"
                >
                  {msgCategory === 'thanks' ? (
                    <Heart className="w-6 h-6 text-rose-600 dark:text-rose-300 fill-rose-500" />
                  ) : msgCategory === 'project' ? (
                    <Film className="w-6 h-6 text-purple-700 dark:text-purple-300" />
                  ) : msgCategory === 'fanclub' ? (
                    <Users className="w-6 h-6 text-sky-700 dark:text-sky-300" />
                  ) : msgCategory === 'foodsupport' ? (
                    <HeartHandshake className="w-6 h-6 text-emerald-700 dark:text-emerald-300" />
                  ) : (
                    <MessageSquare className="w-6 h-6 text-purple-700 dark:text-purple-300" />
                  )}
                </div>
                <div>
                  <h3 className="text-lg sm:text-xl font-black text-[#1A3668] dark:text-white tracking-tight">
                    {msgCategory === 'thanks'
                      ? 'Thank You Messages 💖'
                      : msgCategory === 'project'
                      ? 'Suggest a Career Project'
                      : msgCategory === 'fanclub'
                      ? 'Submit a Fan Club'
                      : msgCategory === 'foodsupport'
                      ? 'Submit Food Support'
                      : 'Leave a Message'}
                  </h3>
                  <p className="text-xs sm:text-sm font-semibold text-[#607494] dark:text-slate-400 mt-0.5">
                    {msgCategory === 'thanks'
                      ? 'Send your love, heartfelt appreciation, or cheering message to Jimmy, Sea, Avocean, or the admins!'
                      : msgCategory === 'project'
                      ? 'Propose a drama, movie, MV, or endorsement for Jimmy, Sea, or Avocean'
                      : msgCategory === 'fanclub'
                      ? 'Submit your fan club for the global Avocean directory'
                      : msgCategory === 'foodsupport'
                      ? 'Propose a food truck, catering, or charity campaign'
                      : 'Notify admins or owner about upcoming events & appearances'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setLeaveMessageModalOpen(false)}
                className="p-2 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Category Selector Tabs */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 mb-5 p-1.5 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200/60 dark:border-slate-700/60">
              <button
                type="button"
                onClick={() => setMsgCategory('calendar')}
                className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  msgCategory === 'calendar'
                    ? 'bg-white dark:bg-slate-700 text-[#1A3668] dark:text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
                }`}
              >
                <span>📅</span>
                <span>Calendar</span>
              </button>

              <button
                type="button"
                onClick={() => setMsgCategory('project')}
                className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  msgCategory === 'project'
                    ? 'bg-white dark:bg-slate-700 text-purple-700 dark:text-purple-300 shadow-xs'
                    : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
                }`}
              >
                <span>🎬</span>
                <span>Projects</span>
              </button>

              <button
                type="button"
                onClick={() => setMsgCategory('fanclub')}
                className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  msgCategory === 'fanclub'
                    ? 'bg-white dark:bg-slate-700 text-sky-700 dark:text-sky-300 shadow-xs'
                    : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
                }`}
              >
                <span>🌍</span>
                <span>Fan Clubs</span>
              </button>

              <button
                type="button"
                onClick={() => setMsgCategory('foodsupport')}
                className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  msgCategory === 'foodsupport'
                    ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-xs'
                    : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
                }`}
              >
                <span>🍱</span>
                <span>Food Support</span>
              </button>

              <button
                type="button"
                onClick={() => setMsgCategory('thanks')}
                className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer col-span-2 sm:col-span-1 ${
                  msgCategory === 'thanks'
                    ? 'bg-rose-500 text-white shadow-xs font-black'
                    : 'text-rose-700 dark:text-rose-300 bg-rose-50/70 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/40'
                }`}
              >
                <span>💖</span>
                <span>Thank You</span>
              </button>
            </div>

            {messageSubmitted ? (
              <div className="py-8 flex flex-col items-center text-center gap-3">
                <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <h4 className="text-base font-bold text-[#1A3668] dark:text-white">
                  Message Sent in Real Time!
                </h4>
                <p className="text-xs font-medium text-[#607494] dark:text-slate-400 max-w-xs">
                  {msgCategory === 'thanks'
                    ? 'Thank you! Your heartfelt message has been received in real time and will appear on the Appreciation Wall once approved.'
                    : msgCategory === 'project'
                    ? 'Thank you! Admins and owner have received your career project suggestion and will review it.'
                    : msgCategory === 'fanclub'
                    ? 'Thank you! Admins have received your fan club submission to review for the directory.'
                    : msgCategory === 'foodsupport'
                    ? 'Thank you! Your food support proposal has been submitted to the team.'
                    : 'Thank you! The schedule admins and owner have received your note and will review the event details.'}
                </p>
              </div>
            ) : (
              <form onSubmit={handleSendFanMessage} className="space-y-3.5">
                {/* Contextual Banner Note */}
                <div
                  className={`p-3 rounded-2xl text-xs leading-relaxed border ${
                    msgCategory === 'thanks'
                      ? 'bg-rose-50/80 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900 text-rose-950 dark:text-rose-200'
                      : msgCategory === 'project'
                      ? 'bg-purple-50/70 dark:bg-purple-950/40 border-purple-100 dark:border-purple-900 text-purple-900 dark:text-purple-200'
                      : msgCategory === 'fanclub'
                      ? 'bg-sky-50/70 dark:bg-sky-950/40 border-sky-100 dark:border-sky-900 text-sky-900 dark:text-sky-200'
                      : msgCategory === 'foodsupport'
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-100 dark:border-emerald-900 text-emerald-900 dark:text-emerald-200'
                      : 'bg-purple-50/70 dark:bg-purple-950/40 border-purple-100 dark:border-purple-900 text-purple-900 dark:text-purple-200'
                  }`}
                >
                  {msgCategory === 'thanks'
                    ? '💖 Leave a Thank You message! Share what Jimmy, Sea, Avocean, or this hub means to you—send cheering words, appreciate the creators, or share love with the fandom. Once approved, your message will appear on the Appreciation Wall for everyone to read—no links required!'
                    : msgCategory === 'project'
                    ? '🎬 Missing a drama, movie, music video, brand endorsement or owned brand? Suggest it below and include character names (e.g. Jimmy as Pongpeun, Sea as Pepper)!'
                    : msgCategory === 'fanclub'
                    ? '🌍 Want your country, city, or regional fan club listed in the global Avocean directory? Share your handle and links below!'
                    : msgCategory === 'foodsupport'
                    ? '🍱 Running or organizing food support, a catering truck, or fan gifts for Jimmy, Sea, or Avocean? Propose details and donation link below!'
                    : '📅 Did we forget to list an upcoming schedule, interview, or appearance? Let us know below so we can keep the calendar complete!'}
                </div>

                {/* Sender Name / Handle */}
                <div>
                  <label className="block text-xs sm:text-sm font-bold text-[#526586] dark:text-slate-300 mb-1.5">
                    Your Name or Social Handle *
                  </label>
                  <input
                    type="text"
                    required
                    value={msgSenderName}
                    onChange={(e) => setMsgSenderName(e.target.value)}
                    placeholder="e.g. AvoceanFan_BKK or @twitterhandle"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-sm font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                  />
                </div>

                {/* 1. CALENDAR FIELDS */}
                {msgCategory === 'calendar' && (
                  <>
                    <div>
                      <label className="block text-xs sm:text-sm font-bold text-[#526586] dark:text-slate-300 mb-1.5">
                        Event Title / Topic *
                      </label>
                      <input
                        type="text"
                        required
                        value={msgEventTitle}
                        onChange={(e) => setMsgEventTitle(e.target.value)}
                        placeholder="e.g. JimmySea live shopping on GMMTV"
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-sm font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs sm:text-sm font-bold text-[#526586] dark:text-slate-300 mb-1.5">
                          Event Date (Optional)
                        </label>
                        <input
                          type="date"
                          value={msgEventDate}
                          onChange={(e) => setMsgEventDate(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-sm font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                        />
                      </div>
                      <div>
                        <label className="block text-xs sm:text-sm font-bold text-[#526586] dark:text-slate-300 mb-1.5">
                          Source / Official Link *
                        </label>
                        <input
                          type="url"
                          required
                          value={msgSourceUrl}
                          onChange={(e) => setMsgSourceUrl(e.target.value)}
                          placeholder="https://x.com/... or official link"
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-sm font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs sm:text-sm font-bold text-[#526586] dark:text-slate-300 mb-1.5">
                        Details / Schedule Information *
                      </label>
                      <textarea
                        rows={4}
                        required
                        value={msgContent}
                        onChange={(e) => setMsgContent(e.target.value)}
                        placeholder="Describe time, venue, channel or any extra info..."
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-3 text-sm font-medium text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                      />
                    </div>
                  </>
                )}

                {/* 2. CAREER PROJECT FIELDS */}
                {msgCategory === 'project' && (
                  <>
                    <div>
                      <label className="block text-xs font-bold text-[#526586] dark:text-slate-400 mb-1">
                        Project / Show / Brand Title *
                      </label>
                      <input
                        type="text"
                        required
                        value={msgEventTitle}
                        onChange={(e) => setMsgEventTitle(e.target.value)}
                        placeholder="e.g. Vice Versa, Last Twilight, Doctor Jimmy Clinic, or Pond's"
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-[#526586] dark:text-slate-400 mb-1">
                          Category *
                        </label>
                        <select
                          value={msgProjectCategory}
                          onChange={(e) => setMsgProjectCategory(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                        >
                          <option value="Series">Series / Drama</option>
                          <option value="Movie">Movie / Film</option>
                          <option value="Music Video">Music Video</option>
                          <option value="Brand Endorsement">Brand Endorsement</option>
                          <option value="Owned Brand">Owned Brand</option>
                          <option value="Other">Other Project</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#526586] dark:text-slate-400 mb-1">
                          Artist *
                        </label>
                        <select
                          value={msgProjectArtist}
                          onChange={(e) => setMsgProjectArtist(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                        >
                          <option value="Jimmy & Sea">Jimmy & Sea</option>
                          <option value="Jimmy">Jimmy</option>
                          <option value="Sea">Sea</option>
                          <option value="Avocean">Avocean</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#526586] dark:text-slate-400 mb-1">
                          Release Year / Status
                        </label>
                        <input
                          type="text"
                          value={msgProjectYear}
                          onChange={(e) => setMsgProjectYear(e.target.value)}
                          placeholder="e.g. 2026 or Filming"
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#526586] dark:text-slate-400 mb-1">
                        Character Names (Jimmy as ..., Sea as ...)
                      </label>
                      <input
                        type="text"
                        value={msgCharacterNames}
                        onChange={(e) => setMsgCharacterNames(e.target.value)}
                        placeholder="e.g. Jimmy as Pongpeun, Sea as Pepper"
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#526586] dark:text-slate-400 mb-1">
                        Watch URL / Trailer / Official Announcement Link *
                      </label>
                      <input
                        type="url"
                        required
                        value={msgSourceUrl}
                        onChange={(e) => setMsgSourceUrl(e.target.value)}
                        placeholder="https://youtube.com/watch?... or https://x.com/..."
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#526586] dark:text-slate-400 mb-1">
                        Project Synopsis / Brand Description *
                      </label>
                      <textarea
                        rows={3}
                        required
                        value={msgContent}
                        onChange={(e) => setMsgContent(e.target.value)}
                        placeholder="Provide synopsis, character role details, official broadcast station, or brand info..."
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                      />
                    </div>
                  </>
                )}

                {/* 3. FAN CLUB DIRECTORY FIELDS */}
                {msgCategory === 'fanclub' && (
                  <>
                    <div>
                      <label className="block text-xs font-bold text-[#526586] dark:text-slate-400 mb-1">
                        Fan Club Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={msgEventTitle}
                        onChange={(e) => setMsgEventTitle(e.target.value)}
                        placeholder="e.g. JimmySea Philippines, Avocean Vietnam, TinySea LATAM"
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-[#526586] dark:text-slate-400 mb-1">
                          Country / Region *
                        </label>
                        <input
                          type="text"
                          required
                          value={msgFanClubCountry}
                          onChange={(e) => setMsgFanClubCountry(e.target.value)}
                          placeholder="e.g. Philippines, Vietnam, Brazil, Worldwide"
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#526586] dark:text-slate-400 mb-1">
                          City / Area (Optional)
                        </label>
                        <input
                          type="text"
                          value={msgFanClubCity}
                          onChange={(e) => setMsgFanClubCity(e.target.value)}
                          placeholder="e.g. Manila, Ho Chi Minh City"
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#526586] dark:text-slate-400 mb-1">
                        Official Social Media URL *
                      </label>
                      <input
                        type="url"
                        required
                        value={msgSourceUrl}
                        onChange={(e) => setMsgSourceUrl(e.target.value)}
                        placeholder="https://x.com/jimmysea_ph or https://instagram.com/..."
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#526586] dark:text-slate-400 mb-1">
                        About the Fan Club / Fandom Bio *
                      </label>
                      <textarea
                        rows={3}
                        required
                        value={msgContent}
                        onChange={(e) => setMsgContent(e.target.value)}
                        placeholder="Describe your fan club, year established, activities, contact admins..."
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400 resize-y min-h-[85px]"
                      />
                    </div>

                    {/* Optional Fan Club Upcoming Event */}
                    <div className="p-3.5 rounded-2xl bg-purple-50/70 dark:bg-purple-950/40 border border-purple-200/80 dark:border-purple-800/60 space-y-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-purple-800 dark:text-purple-300">
                        <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                        <span>Upcoming Fan Club Event / Cafe Project (Optional)</span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Does your club have an upcoming birthday cup sleeve, watch party, or gathering? Tell us so admins can feature it in the directory!
                      </p>
                      <input
                        type="text"
                        value={msgFanClubEventTitle}
                        onChange={(e) => setMsgFanClubEventTitle(e.target.value)}
                        placeholder="Event Title (e.g. Sea 27th Birthday Cafe & Gallery)"
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="date"
                          value={msgFanClubEventDate}
                          onChange={(e) => setMsgFanClubEventDate(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                        />
                        <input
                          type="text"
                          value={msgFanClubEventLocation}
                          onChange={(e) => setMsgFanClubEventLocation(e.target.value)}
                          placeholder="Venue / City (e.g. Siam Square, Bangkok)"
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                        />
                      </div>
                      <input
                        type="url"
                        value={msgFanClubEventLink}
                        onChange={(e) => setMsgFanClubEventLink(e.target.value)}
                        placeholder="Announcement or RSVP link (https://...)"
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                      />
                    </div>
                  </>
                )}

                {/* 4. FOOD SUPPORT FIELDS */}
                {msgCategory === 'foodsupport' && (
                  <>
                    <div>
                      <label className="block text-xs font-bold text-[#526586] dark:text-slate-400 mb-1">
                        Food Support / Project Title *
                      </label>
                      <input
                        type="text"
                        required
                        value={msgEventTitle}
                        onChange={(e) => setMsgEventTitle(e.target.value)}
                        placeholder="e.g. Food Support for GMMTV Starlympics 2026 or Birthday Food Truck"
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-[#526586] dark:text-slate-400 mb-1">
                          Organizing Fan Club / Team *
                        </label>
                        <input
                          type="text"
                          required
                          value={msgFoodSupportOrganizer}
                          onChange={(e) => setMsgFoodSupportOrganizer(e.target.value)}
                          placeholder="e.g. Avocean Inter Fans & PH FC"
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#526586] dark:text-slate-400 mb-1">
                          Fundraising Goal / Target (Optional)
                        </label>
                        <input
                          type="text"
                          value={msgFoodSupportTarget}
                          onChange={(e) => setMsgFoodSupportTarget(e.target.value)}
                          placeholder="e.g. 25,000 THB or 500 USD"
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-[#526586] dark:text-slate-400 mb-1">
                          Delivery / Event Date (Optional)
                        </label>
                        <input
                          type="date"
                          value={msgEventDate}
                          onChange={(e) => setMsgEventDate(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#526586] dark:text-slate-400 mb-1">
                          Campaign / Form / Info Link *
                        </label>
                        <input
                          type="url"
                          required
                          value={msgSourceUrl}
                          onChange={(e) => setMsgSourceUrl(e.target.value)}
                          placeholder="https://x.com/... or Google Form link"
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#526586] dark:text-slate-400 mb-1">
                        Catering & Food Project Details *
                      </label>
                      <textarea
                        rows={3}
                        required
                        value={msgContent}
                        onChange={(e) => setMsgContent(e.target.value)}
                        placeholder="Detail planned items (lunch boxes, coffee truck, snack bags), venue delivery, beneficiary..."
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                      />
                    </div>
                  </>
                )}

                {/* 5. WANNA SAY THANKS FIELDS */}
                {msgCategory === 'thanks' && (
                  <>
                    {/* Native Language Encouragement Banner */}
                    <div className="p-3 sm:p-3.5 rounded-2xl bg-gradient-to-r from-purple-500/10 via-pink-500/10 to-emerald-500/10 dark:from-purple-950/40 dark:via-pink-950/40 dark:to-emerald-950/40 border border-pink-200/80 dark:border-pink-900/60 flex items-start gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-pink-100 dark:bg-pink-950/80 text-pink-600 dark:text-pink-300 flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
                        <Languages className="w-4 h-4" />
                      </div>
                      <div className="flex-1 text-xs">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-black text-[#1A3668] dark:text-white">
                            🌏 Feel Free to Post in Your Native Language!
                          </span>
                          <span className="text-[10px] font-black px-1.5 py-0.5 rounded-full bg-pink-500 text-white">
                            Auto-Translatable
                          </span>
                        </div>
                        <p className="text-[11px] font-semibold text-[#526586] dark:text-slate-300 mt-1 leading-relaxed">
                          NomNoms and fans worldwide can write in Thai (ไทย), English, Español, 中文, 日本語, Tagalog, Bahasa, or your mother tongue. Once approved, visitors can translate your note into their chosen language with 1 click! 🥑🌊💚
                        </p>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs sm:text-sm font-bold text-[#526586] dark:text-slate-300 mb-2">
                        Who is your Thank You message for? 💖
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {[
                          { id: 'JimmySea', label: '🥑🌊 JimmySea' },
                          { id: 'Jimmy', label: '🥑 Jimmy' },
                          { id: 'Sea', label: '🌊 Sea' },
                          { id: 'Avocean', label: '💚 Avocean' },
                          { id: 'JimmySea Avocean Family', label: '🥑🌊💚 JimmySea Avocean Family' },
                          { id: 'Admins & Hub Team', label: '🛠️ Admins & Hub Team' }
                        ].map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setMsgThanksTo(item.id)}
                            className={`py-2 px-3 rounded-xl text-xs sm:text-sm font-bold border transition-all text-center cursor-pointer ${
                              msgThanksTo === item.id
                                ? 'bg-rose-500 text-white border-rose-600 shadow-xs font-black scale-[1.02]'
                                : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-rose-300'
                            }`}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs sm:text-sm font-bold text-[#526586] dark:text-slate-300">
                          Your Heartfelt Thank You Message *
                        </label>
                        <span className="text-xs font-bold text-pink-600 dark:text-pink-400">
                          🌐 Any Language Welcome
                        </span>
                      </div>
                      <textarea
                        rows={5}
                        required
                        value={msgContent}
                        onChange={(e) => setMsgContent(e.target.value)}
                        placeholder="Write in your native language (English, ไทย, Español, 中文, 日本語, Tagalog, Bahasa, etc.)! Words of gratitude, appreciation, encouragement, or love... 🥑🌊💚"
                        className="w-full rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/20 dark:bg-slate-800 px-4 py-3 text-sm sm:text-[15px] font-medium text-[#1A3668] dark:text-white leading-relaxed focus:outline-none focus:border-rose-400"
                      />
                      <p className="text-xs text-slate-400 mt-1.5">
                        Tip: You can use emojis and write in whichever language you express yourself best!
                      </p>
                    </div>

                    <div>
                      <label className="block text-xs sm:text-sm font-bold text-[#526586] dark:text-slate-300 mb-1.5">
                        Topic / Title (Optional)
                      </label>
                      <input
                        type="text"
                        value={msgEventTitle}
                        onChange={(e) => setMsgEventTitle(e.target.value)}
                        placeholder="e.g. Thank you for this schedule! or Always cheering for Jimmy, Sea & Avocean"
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-sm font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-rose-400"
                      />
                    </div>

                    <div>
                      <label className="block text-xs sm:text-sm font-bold text-[#526586] dark:text-slate-300 mb-1.5">
                        Optional Fan Art / Tweet / Social Post Link
                      </label>
                      <input
                        type="url"
                        value={msgSourceUrl}
                        onChange={(e) => setMsgSourceUrl(e.target.value)}
                        placeholder="https://x.com/... (optional)"
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-sm font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-rose-400"
                      />
                    </div>
                  </>
                )}

                {/* Form Buttons */}
                <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setLeaveMessageModalOpen(false)}
                    className="px-4 py-2.5 rounded-full text-xs sm:text-sm font-bold text-[#526586] dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSendingMessage}
                    style={{ backgroundColor: currentAccent.colorHex }}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full text-xs sm:text-sm font-bold text-white shadow-xs cursor-pointer active:scale-95 transition-all hover:opacity-90 disabled:opacity-50"
                  >
                    {isSendingMessage ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Sending in real time...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        <span>
                          {msgCategory === 'thanks'
                            ? 'Send Thank You Note 💖'
                            : msgCategory === 'project'
                            ? 'Submit Project Suggestion'
                            : msgCategory === 'fanclub'
                            ? 'Submit Fan Club'
                            : msgCategory === 'foodsupport'
                            ? 'Submit Food Support'
                            : 'Send Message'}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 5: INBOX (ADMINS & OWNER ONLY)                           */}
      {/* ============================================================== */}
      {inboxModalOpen && canEditEvents && (
        <div
          onClick={() => setInboxModalOpen(false)}
          className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4 cursor-pointer"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 rounded-[32px] shadow-2xl w-full max-w-4xl lg:max-w-5xl p-6 sm:p-8 max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-150 border border-slate-100 dark:border-slate-800 cursor-default"
          >
            <div className="flex items-center justify-between mb-5 flex-wrap gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0 shadow-2xs">
                  <Inbox className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h3 className="text-xl sm:text-2xl font-black text-[#1A3668] dark:text-white tracking-tight">
                      Viewer Messages & Suggestions
                    </h3>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                      <span>Live Cloud Sync</span>
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm font-semibold text-[#607494] dark:text-slate-400 mt-1">
                    Visible only to Admins and Owner ({fanMessages.length} total · {unreadMessageCount} unread)
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleRefreshInbox}
                  disabled={isRefreshingInbox}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[#1A3668] dark:text-slate-200 text-xs sm:text-sm font-bold transition-all cursor-pointer border border-slate-200/80 dark:border-slate-700"
                  title="Force re-sync inbox with cloud database"
                >
                  <RotateCcw className={`w-4 h-4 text-purple-600 dark:text-purple-400 ${isRefreshingInbox ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
                <button
                  onClick={() => setInboxModalOpen(false)}
                  className="p-2 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Category Filter Pills */}
            <div className="flex items-center gap-2 mb-5 pb-2 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setInboxFilterCategory('all')}
                className={`px-4 py-2 rounded-full text-xs sm:text-sm font-bold transition-all shrink-0 cursor-pointer ${
                  inboxFilterCategory === 'all'
                    ? 'bg-[#1A3668] dark:bg-purple-600 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                All ({fanMessages.length})
              </button>
              <button
                type="button"
                onClick={() => setInboxFilterCategory('calendar')}
                className={`px-4 py-2 rounded-full text-xs sm:text-sm font-bold transition-all shrink-0 cursor-pointer ${
                  inboxFilterCategory === 'calendar'
                    ? 'bg-purple-600 text-white shadow-xs'
                    : 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 hover:bg-purple-100'
                }`}
              >
                📅 Events ({fanMessages.filter((m) => !m.category || m.category === 'calendar').length})
              </button>
              <button
                type="button"
                onClick={() => setInboxFilterCategory('project')}
                className={`px-4 py-2 rounded-full text-xs sm:text-sm font-bold transition-all shrink-0 cursor-pointer ${
                  inboxFilterCategory === 'project'
                    ? 'bg-purple-600 text-white shadow-xs'
                    : 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 hover:bg-purple-100'
                }`}
              >
                🎬 Projects ({fanMessages.filter((m) => m.category === 'project').length})
              </button>
              <button
                type="button"
                onClick={() => setInboxFilterCategory('fanclub')}
                className={`px-4 py-2 rounded-full text-xs sm:text-sm font-bold transition-all shrink-0 cursor-pointer ${
                  inboxFilterCategory === 'fanclub'
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 hover:bg-sky-100'
                }`}
              >
                🌍 Fan Clubs ({fanMessages.filter((m) => m.category === 'fanclub').length})
              </button>
              <button
                type="button"
                onClick={() => setInboxFilterCategory('foodsupport')}
                className={`px-4 py-2 rounded-full text-xs sm:text-sm font-bold transition-all shrink-0 cursor-pointer ${
                  inboxFilterCategory === 'foodsupport'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100'
                }`}
              >
                🍱 Food Support ({fanMessages.filter((m) => m.category === 'foodsupport').length})
              </button>
              <button
                type="button"
                onClick={() => setInboxFilterCategory('thanks')}
                className={`px-4 py-2 rounded-full text-xs sm:text-sm font-bold transition-all shrink-0 cursor-pointer ${
                  inboxFilterCategory === 'thanks'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 hover:bg-rose-100'
                }`}
              >
                💖 Thank You Messages ({fanMessages.filter((m) => m.category === 'thanks').length})
              </button>
            </div>

            {fanMessages.length === 0 ? (
              <div className="py-14 flex flex-col items-center justify-center text-center">
                <Inbox className="w-12 h-12 text-slate-300 dark:text-slate-600 mb-3" />
                <span className="text-base font-bold text-[#1A3668] dark:text-white">
                  Inbox is empty
                </span>
                <span className="text-xs sm:text-sm text-slate-400 max-w-sm mt-1">
                  When viewers submit events, project suggestions, fan club tips, or thank you notes, they will appear here.
                </span>
              </div>
            ) : (
              <div className="space-y-4">
                {fanMessages
                  .filter((msg) => {
                    if (inboxFilterCategory === 'all') return true;
                    if (inboxFilterCategory === 'calendar') return !msg.category || msg.category === 'calendar';
                    return msg.category === inboxFilterCategory;
                  })
                  .map((msg) => {
                    const isThanks = msg.category === 'thanks';
                    const isProject = msg.category === 'project';
                    const isFanClub = msg.category === 'fanclub';
                    const isFoodSupport = msg.category === 'foodsupport';
                    const isCalendar = !msg.category || msg.category === 'calendar';

                    return (
                      <div
                        key={msg.id}
                        className={`p-5 sm:p-6 rounded-[26px] border transition-all ${
                          msg.isRead
                            ? 'bg-slate-50/70 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700'
                            : isThanks
                            ? 'bg-gradient-to-br from-rose-50/90 via-pink-50/80 to-purple-50/70 dark:from-rose-950/40 dark:via-pink-950/30 dark:to-purple-950/40 border-rose-200 dark:border-rose-800 shadow-2xs'
                            : isProject
                            ? 'bg-purple-50/70 dark:bg-purple-950/40 border-purple-200 dark:border-purple-800 shadow-2xs'
                            : isFanClub
                            ? 'bg-sky-50/70 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800 shadow-2xs'
                            : isFoodSupport
                            ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 shadow-2xs'
                            : 'bg-purple-50/70 dark:bg-purple-950/40 border-purple-200 dark:border-purple-800 shadow-2xs'
                        }`}
                      >
                        {/* Header Row: Title, Category Badge, Status, Date */}
                        <div className="flex items-start justify-between gap-3 mb-2.5">
                          <div className="flex items-center gap-2.5 flex-wrap">
                            <span className="text-sm sm:text-base font-black text-[#1A3668] dark:text-white">
                              {msg.eventTitle}
                            </span>

                            {/* Category Pill Badge */}
                            <span
                              className={`text-xs font-bold px-3 py-1 rounded-full border ${
                                isThanks
                                  ? 'bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800 flex items-center gap-1'
                                  : isProject
                                  ? 'bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800'
                                  : isFanClub
                                  ? 'bg-sky-100 dark:bg-sky-900/60 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800'
                                  : isFoodSupport
                                  ? 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                                  : 'bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800'
                              }`}
                            >
                              {isThanks
                                ? `💖 Thank You Message · To: ${msg.thanksTo || 'JimmySea'}`
                                : isProject
                                ? `🎬 Project · ${msg.projectCategory || 'Work'}`
                                : isFanClub
                                ? `🌍 Fan Club · ${msg.fanClubCountry || 'Global'}`
                                : isFoodSupport
                                ? '🍱 Food Support'
                                : '📅 Event'}
                            </span>

                            {!msg.isRead && (
                              <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-rose-500 text-white shadow-2xs">
                                New
                              </span>
                            )}

                            {msg.eventDate && (
                              <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-white dark:bg-slate-700 text-purple-700 dark:text-purple-300 border border-slate-200 dark:border-slate-600">
                                🗓️ {msg.eventDate}
                              </span>
                            )}
                          </div>
                          <span className="text-xs font-semibold text-slate-400 shrink-0">
                            {new Date(msg.createdAt).toLocaleDateString()}
                          </span>
                        </div>

                        {/* Extra Context Badges */}
                        {(isProject || isFanClub || isFoodSupport || isThanks) && (
                          <div className="flex items-center gap-2 flex-wrap mb-3 text-xs sm:text-[13px]">
                            {isThanks && (
                              <span className="font-semibold px-2.5 py-1 rounded-lg bg-rose-100/80 dark:bg-rose-950/70 text-rose-800 dark:text-rose-200 flex items-center gap-1.5">
                                💌 Appreciation for: <strong className="font-bold">{msg.thanksTo || 'JimmySea'}</strong>
                              </span>
                            )}

                            {isProject && (
                              <>
                                {msg.projectArtist && (
                                  <span className="font-semibold px-2.5 py-1 rounded-lg bg-purple-100/70 dark:bg-purple-950/70 text-purple-800 dark:text-purple-200">
                                    ⭐ {msg.projectArtist}
                                  </span>
                                )}
                                {msg.characterNames && (
                                  <span className="font-semibold px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-700/80 text-slate-700 dark:text-slate-200">
                                    🎭 {msg.characterNames}
                                  </span>
                                )}
                                {msg.projectYear && (
                                  <span className="font-semibold px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-700/80 text-slate-600 dark:text-slate-300">
                                    📅 {msg.projectYear}
                                  </span>
                                )}
                              </>
                            )}

                            {isFanClub && (
                              <>
                                {msg.fanClubCountry && (
                                  <span className="font-semibold px-2.5 py-1 rounded-lg bg-sky-100/70 dark:bg-sky-950/70 text-sky-800 dark:text-sky-200">
                                    📍 {msg.fanClubCountry} {msg.fanClubCity ? `(${msg.fanClubCity})` : ''}
                                  </span>
                                )}
                                {msg.fanClubEventTitle && (
                                  <span className="font-semibold px-2.5 py-1 rounded-lg bg-amber-100/80 dark:bg-amber-950/80 text-amber-800 dark:text-amber-200">
                                    🎉 Event: {msg.fanClubEventTitle}
                                    {msg.fanClubEventDate ? ` (${msg.fanClubEventDate})` : ''}
                                    {msg.fanClubEventLocation ? ` • ${msg.fanClubEventLocation}` : ''}
                                  </span>
                                )}
                              </>
                            )}

                            {isFoodSupport && (
                              <>
                                {msg.foodSupportOrganizer && (
                                  <span className="font-semibold px-2.5 py-1 rounded-lg bg-emerald-100/70 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-200">
                                    🤝 Organized by: {msg.foodSupportOrganizer}
                                  </span>
                                )}
                                {msg.foodSupportTarget && (
                                  <span className="font-semibold px-2.5 py-1 rounded-lg bg-amber-100/70 dark:bg-amber-950/70 text-amber-800 dark:text-amber-200">
                                    🎯 Target: {msg.foodSupportTarget}
                                  </span>
                                )}
                              </>
                            )}
                          </div>
                        )}

                        {/* Message / Description Body */}
                        {isThanks ? (
                          <div className="p-4 sm:p-5 rounded-2xl bg-white/85 dark:bg-slate-900/85 border border-rose-200/80 dark:border-rose-900/70 shadow-xs mb-3.5">
                            <p className="text-sm sm:text-[15.5px] text-rose-950 dark:text-rose-100 leading-relaxed whitespace-pre-wrap font-medium italic">
                              "{msg.message}"
                            </p>
                          </div>
                        ) : (
                          <div className="p-4 sm:p-5 rounded-2xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-700/70 shadow-xs mb-3.5">
                            <p className="text-sm sm:text-[15px] text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap font-medium">
                              "{msg.message}"
                            </p>
                          </div>
                        )}

                        {/* Footer row: Sender, Link, Action buttons */}
                        <div className="flex items-center justify-between text-xs sm:text-sm pt-3 border-t border-slate-200/60 dark:border-slate-700/60 flex-wrap gap-2.5">
                          <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                            From: <span className="font-bold text-[#1A3668] dark:text-white">{msg.senderName}</span>
                            {msg.sourceUrl && (
                              <a
                                href={msg.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="ml-2.5 text-purple-600 dark:text-purple-400 underline inline-flex items-center gap-1 font-bold"
                              >
                                <span>Official Link</span>
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}
                          </div>

                          <div className="flex items-center gap-2 flex-wrap">
                            {/* Action based on category */}
                            {isCalendar && (
                              <button
                                onClick={() => handlePrefillEventFromMessage(msg)}
                                style={{ backgroundColor: currentAccent.colorHex }}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold text-white shadow-2xs hover:opacity-90 cursor-pointer"
                                title="Pre-fill Add Event Form"
                              >
                                <Sparkles className="w-3.5 h-3.5" />
                                <span>+ Add to Calendar</span>
                              </button>
                            )}

                            {isProject && (
                              <button
                                onClick={() => {
                                  setInboxModalOpen(false);
                                  setActiveTab('projects');
                                  handleMarkMessageRead(msg.id);
                                  showToast(`Switched to Projects Hub! You can now add "${msg.eventTitle}".`);
                                }}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 shadow-2xs cursor-pointer"
                                title="Switch to Projects Tab"
                              >
                                <Film className="w-3.5 h-3.5" />
                                <span>Go to Projects</span>
                              </button>
                            )}

                            {isFanClub && (
                              <button
                                onClick={() => {
                                  setInboxModalOpen(false);
                                  setActiveTab('fanhub');
                                  setFanHubSubTab('directory');
                                  handleMarkMessageRead(msg.id);
                                  showToast(`Switched to Fan Clubs Directory! You can add "${msg.eventTitle}".`);
                                }}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 shadow-2xs cursor-pointer"
                                title="Switch to Fan Clubs Directory"
                              >
                                <Users className="w-3.5 h-3.5" />
                                <span>Go to Fan Clubs</span>
                              </button>
                            )}

                            {isFoodSupport && (
                              <button
                                onClick={() => {
                                  setInboxModalOpen(false);
                                  setActiveTab('fanhub');
                                  setFanHubSubTab('foodsupport');
                                  handleMarkMessageRead(msg.id);
                                  showToast(`Switched to Food Support! You can add "${msg.eventTitle}".`);
                                }}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-2xs cursor-pointer"
                                title="Switch to Food Support Projects"
                              >
                                <HeartHandshake className="w-3.5 h-3.5" />
                                <span>Go to Food Support</span>
                              </button>
                            )}

                            {isThanks && (
                              <button
                                type="button"
                                onClick={() => handleToggleApproveForWall(msg, !msg.approvedForWall)}
                                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all active:scale-95 cursor-pointer shadow-xs ${
                                  msg.approvedForWall
                                    ? 'bg-rose-100 hover:bg-rose-200 text-rose-800 dark:bg-rose-950/70 dark:text-rose-200 border border-rose-300 dark:border-rose-700'
                                    : 'bg-gradient-to-r from-purple-600 via-pink-500 to-rose-500 hover:opacity-95 text-white'
                                }`}
                                title={msg.approvedForWall ? 'Remove from Appreciation Wall' : 'Approve and publish to public Appreciation Wall'}
                              >
                                <Heart className={`w-3.5 h-3.5 ${msg.approvedForWall ? 'fill-rose-500 text-rose-500' : 'fill-white text-white'}`} />
                                <span>{msg.approvedForWall ? '⭐ Posted on Wall (Unpost)' : 'Post to Appreciation Wall'}</span>
                              </button>
                            )}

                            {/* Copy Full Info Helper */}
                            <button
                              onClick={() => handleCopyMessageDetails(msg)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 cursor-pointer shadow-2xs"
                              title="Copy all details to clipboard"
                            >
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copy</span>
                            </button>

                            {/* Read / Unread toggle */}
                            <button
                              onClick={() => handleMarkMessageRead(msg.id)}
                              className="px-3 py-1.5 rounded-full text-xs font-bold text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 cursor-pointer shadow-2xs"
                            >
                              {msg.isRead ? 'Mark Unread' : 'Mark Read'}
                            </button>

                            {/* Delete button */}
                            <button
                              onClick={() => handleDeleteMessage(msg.id)}
                              className="p-1.5 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer"
                              title="Delete message"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 6: BANNER PHOTOS & SIZING MANAGER (ADMIN & OWNER)         */}
      {/* ============================================================== */}
      {bannerPhotosModalOpen && canEditEvents && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-[28px] shadow-2xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-150 border border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-purple-100 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 flex items-center justify-center">
                  <SlidersHorizontal className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#1A3668] dark:text-white">
                    Banner Slot & Photo Collection
                  </h3>
                  <p className="text-xs font-semibold text-[#607494] dark:text-slate-400">
                    Adjust photo sizing, fit, and rotate multiple banner photos
                  </p>
                </div>
              </div>
              <button
                onClick={() => setBannerPhotosModalOpen(false)}
                className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Photo Fit Control (Cover vs Contain) */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 space-y-2">
                <label className="flex items-center gap-1.5 text-xs font-bold text-[#1A3668] dark:text-white">
                  <Maximize2 className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                  <span>Photo Fit Style</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleUpdateBannerFit('cover')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition-all border cursor-pointer flex flex-col items-center gap-0.5 ${
                      settings.bannerFit !== 'contain'
                        ? 'bg-[#1A3668] dark:bg-purple-600 text-white border-[#1A3668] dark:border-purple-600 shadow-xs'
                        : 'bg-white dark:bg-slate-900 text-[#526586] dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span>Fill Area (Cover)</span>
                    <span className="text-[10px] opacity-80 font-normal">Crops to fill slot completely</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdateBannerFit('contain')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition-all border cursor-pointer flex flex-col items-center gap-0.5 ${
                      settings.bannerFit === 'contain'
                        ? 'bg-[#1A3668] dark:bg-purple-600 text-white border-[#1A3668] dark:border-purple-600 shadow-xs'
                        : 'bg-white dark:bg-slate-900 text-[#526586] dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span>Fit Entire Photo (Contain)</span>
                    <span className="text-[10px] opacity-80 font-normal">Shows 100% without cropping</span>
                  </button>
                </div>
              </div>

              {/* Slot Height Sizing Control */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 space-y-2">
                <label className="flex items-center gap-1.5 text-xs font-bold text-[#1A3668] dark:text-white">
                  <Layers className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                  <span>Banner Slot Height</span>
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {(['compact', 'medium', 'tall', 'auto'] as const).map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => handleUpdateBannerHeight(h)}
                      className={`py-2 px-2 rounded-xl text-xs font-bold capitalize transition-all border cursor-pointer ${
                        (settings.bannerHeight || 'medium') === h
                          ? 'bg-[#1A3668] dark:bg-purple-600 text-white border-[#1A3668] dark:border-purple-600 shadow-xs'
                          : 'bg-white dark:bg-slate-900 text-[#526586] dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {h}
                    </button>
                  ))}
                </div>
              </div>

              {/* Screen Display Width & Screen Auto-Fit Control */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-1.5 text-xs font-bold text-[#1A3668] dark:text-white">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                    <span>Screen Sizing & Display Width</span>
                  </label>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                    {(settings.containerWidth || 'auto') === 'auto' ? '⚡ Auto-Fit Active' : settings.containerWidth}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Automatically adjusts banner and page layout to fill your computer screen without large blank margins.
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {(
                    [
                      { id: 'auto', label: 'Auto Fit Screen', sub: 'Responsive' },
                      { id: 'wide', label: 'Wide (1800px)', sub: 'Desktop' },
                      { id: 'ultra', label: 'Ultra (2160px)', sub: 'Large 4K' },
                      { id: 'compact', label: 'Compact (1340px)', sub: 'Classic Box' }
                    ] as const
                  ).map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => handleUpdateContainerWidth(w.id)}
                      className={`py-2 px-1.5 rounded-xl text-center text-xs font-bold transition-all border cursor-pointer ${
                        (settings.containerWidth || 'auto') === w.id
                          ? 'bg-[#1A3668] dark:bg-purple-600 text-white border-[#1A3668] dark:border-purple-600 shadow-xs'
                          : 'bg-white dark:bg-slate-900 text-[#526586] dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <div className="leading-tight">{w.label}</div>
                      <div className="text-[9px] opacity-75 font-normal mt-0.5">{w.sub}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Add New Photo */}
              <div className="p-3.5 rounded-2xl bg-purple-50/60 dark:bg-purple-950/40 border border-purple-100 dark:border-purple-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-purple-900 dark:text-purple-200 flex items-center gap-1.5">
                    <Camera className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                    <span>Add Photo to Banner Collection</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => bannerFileInputRef.current?.click()}
                    className="text-[11px] font-bold text-purple-700 dark:text-purple-300 underline cursor-pointer"
                  >
                    Upload from device
                  </button>
                </div>

                <div className="flex gap-2">
                  <input
                    type="url"
                    value={newBannerUrlInput}
                    onChange={(e) => setNewBannerUrlInput(e.target.value)}
                    placeholder="Paste image URL (https://...)"
                    className="flex-1 rounded-xl border border-purple-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-[#1A3668] dark:text-white focus:outline-none focus:border-purple-400"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddBannerPhoto(newBannerUrlInput)}
                    disabled={!newBannerUrlInput.trim()}
                    style={{ backgroundColor: currentAccent.colorHex }}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-white disabled:opacity-40 cursor-pointer shrink-0 shadow-xs"
                  >
                    + Add
                  </button>
                </div>
              </div>

              {/* Photos Collection Carousel List */}
              <div>
                <label className="block text-xs font-bold text-[#526586] dark:text-slate-400 mb-2">
                  Active Banner Photos ({activeBannerPhotos.length})
                </label>
                {activeBannerPhotos.length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-400 bg-slate-50 dark:bg-slate-800 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700">
                    No custom photos added yet. Upload or paste a URL above to showcase Jimmy & Sea artwork!
                  </div>
                ) : (
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {activeBannerPhotos.map((photo, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <img
                            src={photo}
                            alt={`Banner ${idx + 1}`}
                            className="w-14 h-10 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0 bg-slate-100"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 mb-0.5">
                              <span className="text-xs font-bold text-[#1A3668] dark:text-white">
                                Photo #{idx + 1}
                              </span>
                              {idx === currentBannerIndex % activeBannerPhotos.length && (
                                <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300">
                                  Current
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] font-mono text-slate-400 block truncate max-w-[190px] sm:max-w-[240px]">
                              {photo.startsWith('data:') ? 'Local file uploaded' : photo}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setCurrentBannerIndex(idx)}
                            className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-700 text-[11px] font-bold text-[#1A3668] dark:text-white border border-slate-200 dark:border-slate-600 hover:bg-purple-50 cursor-pointer"
                          >
                            Preview
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveBannerPhoto(idx)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 text-rose-600 dark:text-rose-400 text-xs font-bold transition-all cursor-pointer border border-rose-200 dark:border-rose-900"
                            title={`Delete Photo #${idx + 1}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="mt-5 pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end">
              <button
                type="button"
                onClick={() => setBannerPhotosModalOpen(false)}
                style={{ backgroundColor: currentAccent.colorHex }}
                className="px-5 py-2 rounded-full text-xs font-bold text-white shadow-xs cursor-pointer hover:opacity-90"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* BANNER PHOTOS GALLERY MODAL (GRID OVERVIEW OF BANNER PHOTOS)   */}
      {/* ============================================================== */}
      {bannerGalleryViewOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-3 sm:p-5 overflow-y-auto animate-in fade-in duration-200"
          onClick={() => setBannerGalleryViewOpen(false)}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-[32px] shadow-2xl w-full max-w-4xl p-5 sm:p-7 max-h-[90vh] overflow-y-auto border border-slate-200 dark:border-slate-800 animate-in zoom-in-95 duration-150 flex flex-col justify-between"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div>
              <div className="flex items-start justify-between pb-4 border-b border-slate-100 dark:border-slate-800 gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-purple-600 via-indigo-600 to-sky-500 text-white flex items-center justify-center shadow-md">
                    <Images className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base sm:text-lg font-extrabold text-[#1A3668] dark:text-white leading-tight">
                        Main Banner Gallery
                      </h3>
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-purple-100 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                        {activeBannerPhotos.length} {activeBannerPhotos.length === 1 ? 'Artwork' : 'Artworks'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Official header artwork and rotating promotional banners. Click any image to enlarge in high resolution.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setBannerGalleryViewOpen(false)}
                  className="p-2 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  title="Close gallery"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Photos Grid */}
              <div className="py-5">
                {activeBannerPhotos.length === 0 ? (
                  <div className="text-center py-12 px-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-dashed border-slate-200 dark:border-slate-700">
                    <ImageIcon className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
                    <h4 className="text-sm font-bold text-[#1A3668] dark:text-white mb-1">
                      No Banner Photos Configured
                    </h4>
                    <p className="text-xs text-slate-400">
                      The top banner is currently using a default gradient preset.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5 sm:gap-4">
                    {activeBannerPhotos.map((photo, idx) => {
                      const isActive = idx === currentBannerIndex % activeBannerPhotos.length;
                      return (
                        <div
                          key={idx}
                          onClick={() => {
                            setEnlargedPhoto({
                              url: photo,
                              title: `${settings.bannerTitle || 'Main Hub Banner'} — Photo ${idx + 1} of ${activeBannerPhotos.length}`,
                              photos: activeBannerPhotos,
                              currentIndex: idx
                            });
                          }}
                          className={`group relative rounded-2xl overflow-hidden border-2 transition-all cursor-pointer bg-slate-950 shadow-xs hover:shadow-lg hover:-translate-y-0.5 ${
                            isActive
                              ? 'border-purple-500 ring-2 ring-purple-400/40'
                              : 'border-slate-200 dark:border-slate-700 hover:border-purple-400'
                          }`}
                        >
                          {/* Photo Thumbnail */}
                          <div className="w-full aspect-[16/9] relative overflow-hidden bg-slate-900 flex items-center justify-center">
                            <img
                              src={photo}
                              alt={`Banner photo ${idx + 1}`}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              onError={(e) => ((e.target as HTMLElement).style.display = 'none')}
                            />

                            {/* Hover Overlay with Enlarge badge */}
                            <div className="absolute inset-0 bg-black/30 group-hover:bg-black/55 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/95 text-slate-900 text-xs font-bold shadow-lg scale-90 group-hover:scale-100 transition-transform">
                                <Maximize2 className="w-3.5 h-3.5 text-purple-600" />
                                <span>Click to Enlarge</span>
                              </span>
                            </div>

                            {/* Top Badges */}
                            <div className="absolute top-2 left-2 flex items-center gap-1">
                              <span className="px-2 py-0.5 rounded-md bg-black/70 text-white text-[10px] font-mono font-bold">
                                #{idx + 1}
                              </span>
                              {isActive && (
                                <span className="px-2 py-0.5 rounded-md bg-purple-600 text-white text-[10px] font-bold flex items-center gap-1 shadow-xs">
                                  <span>Active Now</span>
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Card Footer */}
                          <div className="p-2.5 bg-white dark:bg-slate-800/90 flex items-center justify-between text-xs font-semibold text-[#1A3668] dark:text-slate-200">
                            <span className="truncate">Banner Artwork {idx + 1}</span>
                            <span className="text-[11px] text-purple-600 dark:text-purple-400 font-bold group-hover:underline flex items-center gap-1">
                              <span>Enlarge</span>
                              <Maximize2 className="w-2.5 h-2.5" />
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between flex-wrap gap-2 text-xs">
              <span className="text-slate-400 dark:text-slate-500 font-medium">
                💡 Tip: When enlarged, press <kbd className="px-1 py-0.5 bg-slate-100 dark:bg-slate-800 rounded font-mono">←</kbd> / <kbd className="px-1 py-0.5 bg-slate-100 dark:bg-slate-800 rounded font-mono">→</kbd> or use arrow buttons to flip through photos.
              </span>

              <div className="flex items-center gap-2">
                {activeBannerPhotos.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setEnlargedPhoto({
                        url: activeBannerPhotos[currentBannerIndex % activeBannerPhotos.length],
                        title: `${settings.bannerTitle || 'Main Hub Banner'} — Photo ${(currentBannerIndex % activeBannerPhotos.length) + 1} of ${activeBannerPhotos.length}`,
                        photos: activeBannerPhotos,
                        currentIndex: currentBannerIndex % activeBannerPhotos.length
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-purple-50 dark:bg-purple-950/60 hover:bg-purple-100 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 transition-colors cursor-pointer"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>View Slideshow Fullscreen</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setBannerGalleryViewOpen(false)}
                  style={{ backgroundColor: currentAccent.colorHex }}
                  className="px-5 py-2 rounded-xl text-xs font-bold text-white shadow-xs hover:opacity-95 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* PHOTO LIGHTBOX MODAL (Full Resolution Event Photo Popup)      */}
      {/* ============================================================== */}
      {enlargedPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[70] bg-black/92 flex flex-col items-center justify-between p-3 sm:p-5 animate-in fade-in duration-200 select-none"
          onClick={() => setEnlargedPhoto(null)}
        >
          {/* Top Bar: Title, Multi-photo counter, Open Original & Close */}
          <div
            className="w-full max-w-5xl flex items-center justify-between gap-3 text-white z-10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 truncate pr-2">
              <span className="w-2.5 h-2.5 rounded-full bg-purple-400 shrink-0 animate-pulse" />
              <span className="text-sm sm:text-base font-extrabold truncate text-white tracking-tight">
                {enlargedPhoto.title || 'Event Photo'}
              </span>
              {enlargedPhoto.photos && enlargedPhoto.photos.length > 1 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/15 text-white text-xs font-bold shrink-0">
                  <ImageIcon className="w-3 h-3 text-purple-300" />
                  <span>
                    {(enlargedPhoto.currentIndex ?? 0) + 1} / {enlargedPhoto.photos.length}
                  </span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Open Image in New Tab */}
              <a
                href={enlargedPhoto.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-bold border border-white/20 transition-all cursor-pointer"
                title="Open photo in new tab"
                onClick={(e) => e.stopPropagation()}
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Open Original</span>
              </a>

              {/* Close Button */}
              <button
                onClick={() => setEnlargedPhoto(null)}
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/25 text-white flex items-center justify-center border border-white/20 transition-all cursor-pointer active:scale-95"
                title="Close (Esc)"
              >
                <X className="w-5 h-5 stroke-[2.5]" />
              </button>
            </div>
          </div>

          {/* Centered Image Container with Navigation Arrows */}
          <div className="relative flex-1 flex items-center justify-center my-2 max-h-[75vh] max-w-[95vw] w-full cursor-pointer">
            {/* Previous Photo Button */}
            {enlargedPhoto.photos && enlargedPhoto.photos.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  const prev = ((enlargedPhoto.currentIndex ?? 0) - 1 + enlargedPhoto.photos!.length) % enlargedPhoto.photos!.length;
                  setEnlargedPhoto({
                    ...enlargedPhoto,
                    url: enlargedPhoto.photos![prev],
                    currentIndex: prev
                  });
                }}
                className="absolute left-2 sm:left-6 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/60 hover:bg-black/90 text-white flex items-center justify-center border border-white/20 transition-all shadow-xl z-20 cursor-pointer active:scale-95"
                title="Previous photo (←)"
              >
                <ChevronLeft className="w-6 h-6 stroke-[2.5]" />
              </button>
            )}

            <img
              src={enlargedPhoto.url}
              alt={enlargedPhoto.title || 'Full resolution photo'}
              className="max-h-[75vh] max-w-[88vw] object-contain rounded-2xl shadow-2xl border border-white/15 animate-in zoom-in-95 duration-200 cursor-default"
              onClick={(e) => e.stopPropagation()}
            />

            {/* Next Photo Button */}
            {enlargedPhoto.photos && enlargedPhoto.photos.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  const next = ((enlargedPhoto.currentIndex ?? 0) + 1) % enlargedPhoto.photos!.length;
                  setEnlargedPhoto({
                    ...enlargedPhoto,
                    url: enlargedPhoto.photos![next],
                    currentIndex: next
                  });
                }}
                className="absolute right-2 sm:right-6 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/60 hover:bg-black/90 text-white flex items-center justify-center border border-white/20 transition-all shadow-xl z-20 cursor-pointer active:scale-95"
                title="Next photo (→)"
              >
                <ChevronRight className="w-6 h-6 stroke-[2.5]" />
              </button>
            )}
          </div>

          {/* Bottom Bar: Thumbnails (if multi-photo) & Instructions */}
          <div
            className="flex flex-col items-center gap-2 z-10 w-full max-w-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            {enlargedPhoto.photos && enlargedPhoto.photos.length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto max-w-full px-2 py-1 bg-black/40 rounded-2xl border border-white/10">
                {enlargedPhoto.photos.map((pUrl, pIdx) => (
                  <button
                    key={pIdx}
                    type="button"
                    onClick={() => setEnlargedPhoto({
                      ...enlargedPhoto,
                      url: pUrl,
                      currentIndex: pIdx
                    })}
                    className={`relative w-12 h-12 rounded-xl overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                      pIdx === (enlargedPhoto.currentIndex ?? 0)
                        ? 'border-purple-400 ring-2 ring-purple-400/50 scale-105 opacity-100 shadow-md'
                        : 'border-white/20 opacity-50 hover:opacity-90'
                    }`}
                    title={`View photo #${pIdx + 1}`}
                  >
                    <img src={pUrl} alt={`Thumb #${pIdx + 1}`} className="w-full h-full object-cover" />
                    {pIdx === 0 && (
                      <span className="absolute bottom-0 inset-x-0 bg-purple-700/80 text-[7px] text-white font-bold text-center leading-tight">
                        Cover
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}

            <div className="text-white/60 text-xs font-medium select-none flex items-center gap-2 pointer-events-none">
              <span>Click open space or press</span>
              <kbd className="px-2 py-0.5 rounded bg-white/15 text-white font-mono text-[11px] font-bold">
                Esc
              </kbd>
              <span>to close</span>
              {enlargedPhoto.photos && enlargedPhoto.photos.length > 1 && (
                <>
                  <span className="opacity-40">·</span>
                  <span>Use</span>
                  <kbd className="px-1.5 py-0.5 rounded bg-white/15 text-white font-mono text-[11px] font-bold">
                    ←
                  </kbd>
                  <kbd className="px-1.5 py-0.5 rounded bg-white/15 text-white font-mono text-[11px] font-bold">
                    →
                  </kbd>
                  <span>to browse</span>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: FULLSCREEN DESCRIPTION & ANNOUNCEMENT EDITOR            */}
      {/* ============================================================== */}
      {showFullDescEditorModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-200"
          onClick={() => setShowFullDescEditorModal(false)}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-[28px] shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col border border-slate-200 dark:border-slate-800 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Bar: Title, Counters, Presets & Actions */}
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between flex-wrap gap-3 bg-slate-50/70 dark:bg-slate-800/50">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-purple-100 dark:bg-purple-950/70 text-purple-700 dark:text-purple-300 flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-[#1A3668] dark:text-white leading-tight">
                    Extended Description & Announcement Editor
                  </h3>
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-400 mt-0.5">
                    <span>{formDescription.split('\n').filter(Boolean).length} lines</span>
                    <span>·</span>
                    <span>{formDescription.length} characters</span>
                    <span>·</span>
                    <span>{formTitle || 'Schedule Event'}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {/* Mobile Tab Switcher */}
                <div className="inline-flex md:hidden items-center p-1 rounded-xl bg-slate-200/80 dark:bg-slate-800 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setFullEditorTab('editor')}
                    className={`px-3 py-1 rounded-lg transition-all ${
                      fullEditorTab === 'editor'
                        ? 'bg-white dark:bg-slate-700 text-[#1A3668] dark:text-white shadow-xs'
                        : 'text-slate-500'
                    }`}
                  >
                    Editor
                  </button>
                  <button
                    type="button"
                    onClick={() => setFullEditorTab('preview')}
                    className={`px-3 py-1 rounded-lg transition-all ${
                      fullEditorTab === 'preview'
                        ? 'bg-white dark:bg-slate-700 text-[#1A3668] dark:text-white shadow-xs'
                        : 'text-slate-500'
                    }`}
                  >
                    Live Preview
                  </button>
                </div>

                {/* Done & Apply Button */}
                <button
                  type="button"
                  onClick={() => setShowFullDescEditorModal(false)}
                  style={{ backgroundColor: currentAccent.colorHex }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold text-white shadow-xs hover:opacity-95 cursor-pointer active:scale-95 transition-all"
                >
                  <Check className="w-4 h-4" />
                  <span>Apply & Return</span>
                </button>

                {/* Close Button */}
                <button
                  type="button"
                  onClick={() => setShowFullDescEditorModal(false)}
                  className="w-9 h-9 rounded-full hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 flex items-center justify-center cursor-pointer transition-colors"
                  title="Close (Esc)"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Quick Insert Snippets Toolbar */}
            <div className="px-4 py-2 bg-purple-50/50 dark:bg-purple-950/30 border-b border-purple-100 dark:border-purple-900/50 flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] font-bold text-purple-900 dark:text-purple-300">Quick inserts:</span>
              {[
                { label: 'Online Reg Section', snippet: '\n[🚨 รอบ Online Registration]\n📌 เงื่อนไข:\n🔗 https://...\n📅 ระยะเวลาซื้อสินค้าและลงทะเบียน: \n🎁 สิทธิพิเศษ: \n🎁 ผู้โชคดีทั้งหมด: \n' },
                { label: 'On-Site Reg Section', snippet: '\n[🚨 รอบ On-Site Registration]\n📌 เงื่อนไข:\n📍 สถานที่: \n📅 ระยะเวลา: \n🎁 สิทธิพิเศษ: \n🎁 ผู้โชคดี: \n' },
                { label: 'Terms & Conditions', snippet: '\n📌 เงื่อนไขและกติกา:\n- \n- \n' },
                { label: 'Privileges / Perks', snippet: '\n🎁 สิทธิพิเศษ:\n- \n' },
                { label: 'Winner Announcement', snippet: '\n📅 ประกาศรายชื่อผู้โชคดี:\n' },
                { label: 'Notice & Remarks', snippet: '\n⚠️ หมายเหตุ:\n- \n' }
              ].map((preset, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setFormDescription((prev) => (prev ? `${prev.trimEnd()}${preset.snippet}` : preset.snippet.trimStart()))}
                  className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 hover:bg-purple-100 dark:hover:bg-purple-900 text-[#1A3668] dark:text-slate-200 border border-purple-200/60 dark:border-slate-700 transition-colors cursor-pointer"
                >
                  + {preset.label}
                </button>
              ))}
            </div>

            {/* Main Editor Body: Split View (Side-by-Side on Desktop) */}
            <div className="flex-1 overflow-hidden p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Left Column: Full-Height Textarea */}
              <div className={`flex flex-col h-full ${fullEditorTab === 'preview' ? 'hidden md:flex' : 'flex'}`}>
                <div className="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400 mb-1.5 px-1">
                  <span>Text Editor (Preserves formatting & links)</span>
                  {formDescription && (
                    <button
                      type="button"
                      onClick={() => setFormDescription('')}
                      className="text-rose-500 hover:text-rose-700 underline cursor-pointer text-[11px]"
                    >
                      Clear all text
                    </button>
                  )}
                </div>
                <textarea
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Paste or write detailed announcement here... Full paragraph text, bullet points, tier rules, hashtags, and registration links are fully preserved."
                  className="flex-1 w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 p-4 text-sm font-medium text-[#1A3668] dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-400/50 focus:border-purple-500 resize-none leading-relaxed min-h-[380px] overflow-y-auto"
                />
              </div>

              {/* Right Column: Live Announcement Preview */}
              <div className={`flex flex-col h-full ${fullEditorTab === 'editor' ? 'hidden md:flex' : 'flex'}`}>
                <div className="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400 mb-1.5 px-1">
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                    <span>Live Fan View Preview</span>
                  </span>
                  <span className="text-[11px] font-semibold text-purple-600 dark:text-purple-400">
                    Auto-links active
                  </span>
                </div>
                <div className="flex-1 w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-5 overflow-y-auto min-h-[380px]">
                  {formDescription.trim() ? (
                    <div className="text-sm font-medium text-[#334155] dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                      {renderDescriptionTextWithLinks(formDescription)}
                    </div>
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 p-6">
                      <FileText className="w-10 h-10 mb-2 opacity-30 text-purple-500" />
                      <p className="text-xs font-semibold">Start typing in the editor to see your announcement formatted live.</p>
                      <p className="text-[11px] opacity-70 mt-1">Links like https://... will automatically become clickable buttons.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Bottom Footer Bar */}
            <div className="p-3.5 sm:p-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between flex-wrap gap-2 text-xs font-medium text-slate-400 bg-slate-50/70 dark:bg-slate-800/50">
              <span>Press <kbd className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 font-mono text-[11px] font-bold text-slate-700 dark:text-slate-300">Esc</kbd> or click Apply & Return when done</span>
              <button
                type="button"
                onClick={() => setShowFullDescEditorModal(false)}
                style={{ backgroundColor: currentAccent.colorHex }}
                className="px-5 py-2 rounded-full text-xs font-bold text-white shadow-xs hover:opacity-95 cursor-pointer"
              >
                Done Editing
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: EXTENDED EVENT ANNOUNCEMENT & DESCRIPTION READER         */}
      {/* ============================================================== */}
      {descriptionModalEvent && (() => {
        const ev = descriptionModalEvent;
        const isTranslating = translatingEventId === ev.id;
        const currentChecksum = computeEventTranslationChecksum(ev);
        const eventCache = translationsCache[ev.id];
        const isCacheValid = Boolean(eventCache && eventCache._sourceChecksum === currentChecksum);

        const rawCachedDesc = isCacheValid ? eventCache?.[preferredTranslationLang] : undefined;
        const cachedDescription = isValidCachedTranslationText(rawCachedDesc) ? rawCachedDesc : undefined;

        const rawCachedReg = isCacheValid ? eventCache?.[`${preferredTranslationLang}__registration`] : undefined;
        const cachedRegNotes = isValidCachedTranslationText(rawCachedReg) ? rawCachedReg : undefined;

        const rawCachedPurchasing = isCacheValid ? eventCache?.[`${preferredTranslationLang}__purchasing`] : undefined;
        const cachedPurchasingNotes = isValidCachedTranslationText(rawCachedPurchasing) ? rawCachedPurchasing : undefined;

        const rawCachedWinner = isCacheValid ? eventCache?.[`${preferredTranslationLang}__winner`] : undefined;
        const cachedWinnerNotes = isValidCachedTranslationText(rawCachedWinner) ? rawCachedWinner : undefined;

        const hasAllRequiredTranslations = Boolean(
          isCacheValid &&
          (!(ev.description || '').trim() || cachedDescription) &&
          (!(ev.registrationNotes || '').trim() || cachedRegNotes) &&
          (!(ev.purchasingNotes || '').trim() || cachedPurchasingNotes) &&
          (!(ev.winnerAnnouncementNotes || '').trim() || cachedWinnerNotes)
        );
        const hasAnyCachedTranslation = Boolean(cachedDescription || cachedRegNotes || cachedPurchasingNotes || cachedWinnerNotes);
        const isShowingTranslated = Boolean(activeTranslationViews[ev.id] && hasAnyCachedTranslation);

        const currentDisplayDescription = isShowingTranslated && cachedDescription ? cachedDescription : ev.description;
        const currentDisplayRegNotes = isShowingTranslated && cachedRegNotes ? cachedRegNotes : ev.registrationNotes;
        const currentDisplayPurchasingNotes = isShowingTranslated && cachedPurchasingNotes ? cachedPurchasingNotes : ev.purchasingNotes;
        const currentDisplayWinnerNotes = isShowingTranslated && cachedWinnerNotes ? cachedWinnerNotes : ev.winnerAnnouncementNotes;
        const currentLangObj = TRANSLATION_LANGUAGES.find((l) => l.code === preferredTranslationLang);

        const copyableTextParts: string[] = [];
        if (currentDisplayDescription) copyableTextParts.push(currentDisplayDescription);
        if (currentDisplayRegNotes) copyableTextParts.push(`Registration / Ticket Instructions:\n${currentDisplayRegNotes}`);
        if (currentDisplayPurchasingNotes) copyableTextParts.push(`Purchasing / Top Spender Rules:\n${currentDisplayPurchasingNotes}`);
        if (currentDisplayWinnerNotes) copyableTextParts.push(`Winner Guidelines:\n${currentDisplayWinnerNotes}`);
        const copyableReaderText = copyableTextParts.join('\n\n');

        const regInfo = getRegistrationStatusInfo(ev, todayDateStr, nowMs);
        const purchasingInfo = getPurchasingStatusInfo(ev, todayDateStr, nowMs);
        const winnerInfo = getWinnerAnnouncementStatusInfo(ev, todayDateStr, nowMs);

        const fontSizeClasses = {
          sm: 'text-xs sm:text-[13px] leading-normal',
          base: 'text-xs sm:text-sm leading-relaxed',
          lg: 'text-sm sm:text-base leading-relaxed',
          xl: 'text-base sm:text-lg leading-loose'
        };

        return (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200"
            onClick={() => setDescriptionModalEvent(null)}
          >
            <div
              className="bg-white dark:bg-slate-900 rounded-[28px] shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col border border-slate-200 dark:border-slate-800 overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header: Title, Category, Members, Close */}
              <div className="p-5 sm:p-6 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-col gap-1.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      {ev.category && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-slate-200 dark:border-slate-700 text-[10.5px] font-bold text-[#475569] dark:text-slate-300 uppercase tracking-wider bg-white dark:bg-slate-800">
                          <MapPin className="w-3 h-3 text-purple-600 dark:text-purple-400" />
                          <span>{ev.category}</span>
                        </span>
                      )}
                      {(ev.members || []).map((mId) => {
                        const m = getMemberById(mId);
                        return (
                          <span
                            key={mId}
                            style={{
                              backgroundColor: isDarkMode ? '#1E293B' : m.pillBg,
                              borderColor: m.pillBorder
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[10.5px] font-bold text-[#1A3668] dark:text-white"
                          >
                            <span>{m.emoji}</span>
                            <span>{m.name}</span>
                          </span>
                        );
                      })}
                    </div>

                    <h2 className="text-lg sm:text-xl font-extrabold text-[#1A3668] dark:text-white leading-snug tracking-tight">
                      {ev.title}
                    </h2>

                    <div className="flex items-center gap-3 text-xs font-semibold text-[#607494] dark:text-slate-400 flex-wrap">
                      <span className="flex items-center gap-1">
                        <CalendarIcon className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                        <span>{formatEventFullDateRange(ev.date, ev.endDate)}</span>
                      </span>
                      {ev.time && (
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                          <span>{ev.isAllDay ? 'All-Day' : formatEventTime(ev, is12Hour)}</span>
                        </span>
                      )}
                      {ev.location && (
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                          <span>{ev.location}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setDescriptionModalEvent(null)}
                    className="w-9 h-9 rounded-full hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 flex items-center justify-center cursor-pointer transition-colors shrink-0"
                    title="Close (Esc)"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Reader Controls Toolbar: Font Size, Translation & Copy */}
                <div className="flex items-center justify-between flex-wrap gap-2 pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
                  {/* Font Size Adjuster */}
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-bold text-slate-400">Size:</span>
                    {(['sm', 'base', 'lg', 'xl'] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setDescriptionModalFontSize(sz)}
                        className={`px-2 py-0.5 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                          descriptionModalFontSize === sz
                            ? 'bg-[#1A3668] dark:bg-purple-600 text-white shadow-2xs'
                            : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {sz === 'sm' ? 'A-' : sz === 'base' ? 'A' : sz === 'lg' ? 'A+' : 'A++'}
                      </button>
                    ))}
                  </div>

                  {/* Copy Action */}
                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Copy Announcement Button */}
                    <button
                      onClick={() => {
                        handleCopyTranslatedDescription(ev.id, copyableReaderText);
                        setDescriptionModalCopied(true);
                        setTimeout(() => setDescriptionModalCopied(false), 2000);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 cursor-pointer shadow-2xs"
                    >
                      {descriptionModalCopied ? (
                        <>
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          <span>Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copy Announcement</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Scrollable Announcement Body — Description FIRST, then Registration, Purchasing & Winner below */}
              <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-5 bg-white dark:bg-slate-900">
                {/* 1. Formatted Announcement Text with Clickable Links */}
                {currentDisplayDescription && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-400">About Event</span>
                      {isShowingTranslated && cachedDescription && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 dark:bg-purple-950/70 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                          <Sparkles className="w-2.5 h-2.5" />
                          <span>{currentLangObj?.flag} {currentLangObj?.name}</span>
                        </span>
                      )}
                    </div>
                    <div className={`font-medium text-[#334155] dark:text-slate-200 whitespace-pre-wrap ${fontSizeClasses[descriptionModalFontSize]}`}>
                      {renderDescriptionTextWithLinks(currentDisplayDescription)}
                    </div>
                  </div>
                )}

                {(regInfo.hasReg || purchasingInfo.hasPurchasing || winnerInfo.hasWinner) && (
                  <div className="flex flex-col gap-5">
                {/* 2. Registration Callout if applicable */}
                {regInfo.hasReg && (
                  <div id="extended-reader-registration" className={`${regInfo.status === 'closed' ? 'order-6' : 'order-2'} p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-950/40 dark:to-teal-950/30 border border-emerald-200/80 dark:border-emerald-800 space-y-3`}>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${regInfo.badgeBg} ${regInfo.badgeText} border ${regInfo.badgeBorder}`}>
                            {regInfo.statusLabel}
                          </span>
                          <span className="text-xs font-bold text-[#1A3668] dark:text-white">🎟️ Registration & Ticket Schedule</span>
                        </div>
                        <p className="text-xs font-semibold text-[#607494] dark:text-slate-300">
                          {formatRegistrationSchedule(ev, is12Hour)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => {
                            setDescriptionModalEvent(null);
                            openReminderModal(ev, 'registration');
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-white dark:bg-slate-800 text-emerald-800 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700 hover:bg-emerald-50 shadow-2xs cursor-pointer"
                        >
                          <Bell className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span>Remind Me (Tickets)</span>
                        </button>
                        {ev.registrationUrl && (
                          <a
                            href={ev.registrationUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-xs shrink-0 cursor-pointer"
                          >
                            {resolveOfficialPlatformKey('', ev.registrationUrl) !== 'web' && (
                              <SocialPlatformIcon platform="" url={ev.registrationUrl} className="w-4 h-4 shrink-0 rounded-[4px]" />
                            )}
                            <span>Open Official Registration</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </div>

                    {currentDisplayRegNotes && (
                      <div className={`p-3.5 rounded-xl bg-white/85 dark:bg-slate-800/85 border border-emerald-200/70 dark:border-emerald-700/60 font-medium text-[#334155] dark:text-slate-200 whitespace-pre-wrap ${fontSizeClasses[descriptionModalFontSize]}`}>
                        <span>📌 </span>
                        {renderDescriptionTextWithLinks(currentDisplayRegNotes)}
                        {isShowingTranslated && cachedRegNotes && (
                          <div className="mt-2.5 pt-2 border-t border-purple-100 dark:border-slate-700/60 flex items-center justify-between text-[11px] text-purple-700 dark:text-purple-300 font-semibold">
                            <span className="flex items-center gap-1">
                              <Sparkles className="w-3 h-3 text-purple-500" />
                              <span>AI Translation ({currentLangObj?.name})</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => handleToggleTranslationView(ev.id)}
                              className="underline hover:text-purple-900 dark:hover:text-purple-200 cursor-pointer"
                            >
                              View original text
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Registration Medias in Reader */}
                    {ev.registrationMedias && ev.registrationMedias.length > 0 && (
                      <div className="pt-2 border-t border-emerald-200/60 dark:border-emerald-800/60 flex items-center gap-2 overflow-x-auto py-1">
                        <span className="text-[11px] font-bold text-emerald-900 dark:text-emerald-200 shrink-0">
                          Seating & Info Graphics:
                        </span>
                        {ev.registrationMedias.map((mUrl, mIdx) => (
                          <img
                            key={mIdx}
                            src={mUrl}
                            alt={`Registration Graphic ${mIdx + 1}`}
                            onClick={() => setEnlargedPhoto({ url: mUrl, title: `${ev.title} - Registration Graphic ${mIdx + 1}`, photos: ev.registrationMedias!, currentIndex: mIdx })}
                            className="w-12 h-12 object-cover rounded-lg border border-emerald-300 dark:border-emerald-700 cursor-pointer shadow-2xs hover:scale-105 transition-transform"
                          />
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* 3. Purchasing / Top Spender Callout if applicable */}
                {purchasingInfo.hasPurchasing && (() => {
                  const isPurchasingInactive = purchasingInfo.status === 'closed' || purchasingInfo.status === 'sold_out';
                  return (
                  <div
                    id="extended-reader-purchasing"
                    className={`${isPurchasingInactive ? 'order-7' : 'order-3'} p-4 sm:p-5 rounded-2xl border space-y-3 ${
                      purchasingInfo.status === 'sold_out'
                        ? 'bg-red-50/75 dark:bg-red-950/30 border-red-300/80 dark:border-red-800/70'
                        : 'bg-gradient-to-br from-amber-50/95 via-orange-50/80 to-purple-50/70 dark:from-amber-950/50 dark:via-orange-950/40 dark:to-purple-950/30 border-amber-300/80 dark:border-amber-700'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${purchasingInfo.badgeBg} ${purchasingInfo.badgeText} border ${purchasingInfo.badgeBorder}`}>
                            {purchasingInfo.statusLabel}
                          </span>
                          <span className="text-xs font-bold text-amber-950 dark:text-amber-200">🛍️ Purchasing / Top Spender Period</span>
                        </div>
                        <p className="text-xs font-semibold text-amber-900/90 dark:text-amber-300/90">
                          {formatPurchasingSchedule(ev, is12Hour)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        {!isPurchasingInactive && (
                          <button
                            type="button"
                            onClick={() => {
                              setDescriptionModalEvent(null);
                              openReminderModal(ev, 'purchasing');
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-white dark:bg-slate-800 text-amber-950 dark:text-amber-200 border border-amber-300 dark:border-amber-700 hover:bg-amber-50 shadow-2xs cursor-pointer"
                          >
                            <Bell className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                            <span>Remind Me (Top Spenders)</span>
                          </button>
                        )}
                        {(() => {
                          const purchasingLinks = getEventPurchasingLinks(ev);
                          return purchasingLinks.map((storeLink, sIdx) => {
                            const iconKey = resolveOfficialPlatformKey(storeLink.label, storeLink.url);
                            if (!storeLink.url) {
                              return (
                                <span
                                  key={`modal-instore-${storeLink.label}-${sIdx}`}
                                  title={storeLink.note ? `${storeLink.label} · ${storeLink.note}` : storeLink.label}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold bg-white dark:bg-slate-800 text-[#1A3668] dark:text-amber-100 border border-amber-300 dark:border-amber-700 shadow-2xs shrink-0"
                                >
                                  <SocialPlatformIcon
                                    platform={iconKey !== 'web' ? storeLink.label : 'shop'}
                                    url=""
                                    className="w-4 h-4 shrink-0 rounded-[4px]"
                                  />
                                  <span>{storeLink.label}</span>
                                  <span className="text-[9.5px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/70 text-amber-900 dark:text-amber-200">
                                    In-Store
                                  </span>
                                </span>
                              );
                            }
                            return (
                              <a
                                key={`modal-${storeLink.url}-${sIdx}`}
                                href={storeLink.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                title={storeLink.note ? `${storeLink.label || storeLink.url} · ${storeLink.note} (${storeLink.url})` : storeLink.url}
                                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold text-white shadow-xs shrink-0 cursor-pointer ${
                                  isPurchasingInactive
                                    ? 'bg-slate-700 hover:bg-slate-800'
                                    : 'bg-amber-600 hover:bg-amber-700'
                                }`}
                              >
                                {iconKey !== 'web' && (
                                  <SocialPlatformIcon platform={storeLink.label} url={storeLink.url} className="w-4 h-4 shrink-0 rounded-[4px]" />
                                )}
                                <span>{formatPurchasingLinkButtonLabel(storeLink, purchasingLinks.length, isPurchasingInactive)}</span>
                                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                              </a>
                            );
                          });
                        })()}
                      </div>
                    </div>

                    {currentDisplayPurchasingNotes && (
                      <div className={`p-3.5 rounded-xl bg-white/85 dark:bg-slate-800/85 border border-amber-200/70 dark:border-amber-700/60 font-medium text-amber-950 dark:text-amber-100 whitespace-pre-wrap ${fontSizeClasses[descriptionModalFontSize]}`}>
                        <span>🛍️ </span>
                        {renderDescriptionTextWithLinks(currentDisplayPurchasingNotes)}
                        {isShowingTranslated && cachedPurchasingNotes && (
                          <div className="mt-2.5 pt-2 border-t border-purple-100 dark:border-slate-700/60 flex items-center justify-between text-[11px] text-purple-700 dark:text-purple-300 font-semibold">
                            <span className="flex items-center gap-1">
                              <Sparkles className="w-3 h-3 text-purple-500" />
                              <span>AI Translation ({currentLangObj?.name})</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => handleToggleTranslationView(ev.id)}
                              className="underline hover:text-purple-900 dark:hover:text-purple-200 cursor-pointer"
                            >
                              View original text
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Purchasing Medias in Reader */}
                    {ev.purchasingMedias && ev.purchasingMedias.length > 0 && (
                      <div className="pt-2 border-t border-amber-200/60 dark:border-amber-800/60 flex items-center gap-2 overflow-x-auto py-1">
                        <span className="text-[11px] font-bold text-amber-950 dark:text-amber-200 shrink-0">
                          Reward Tiers & Promo:
                        </span>
                        {ev.purchasingMedias.map((mUrl, mIdx) => (
                          <img
                            key={mIdx}
                            src={mUrl}
                            alt={`Purchasing Promo ${mIdx + 1}`}
                            onClick={() => setEnlargedPhoto({ url: mUrl, title: `${ev.title} - Purchasing Promo ${mIdx + 1}`, photos: ev.purchasingMedias!, currentIndex: mIdx })}
                            className="w-12 h-12 object-cover rounded-lg border border-amber-300 dark:border-amber-700 cursor-pointer shadow-2xs hover:scale-105 transition-transform"
                          />
                        ))}
                      </div>
                    )}
                  </div>
                  );
                })()}

                {/* 4. Winner Announcement Callout if applicable */}
                {winnerInfo.hasWinner && (
                  <div id="extended-reader-winner" className={`${winnerInfo.status === 'today' ? 'order-1' : winnerInfo.status === 'upcoming' ? 'order-4' : 'order-5'} p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-yellow-50/95 via-amber-50/80 to-sky-50/70 dark:from-yellow-950/50 dark:via-amber-950/40 dark:to-sky-950/30 border border-yellow-300/80 dark:border-yellow-700 space-y-3`}>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${winnerInfo.badgeBg} ${winnerInfo.badgeText} border ${winnerInfo.badgeBorder}`}>
                            {winnerInfo.statusLabel}
                          </span>
                          <span className="text-xs font-bold text-yellow-950 dark:text-yellow-200">👑 Winner Announcement Date</span>
                        </div>
                        <p className="text-xs font-semibold text-yellow-950 dark:text-yellow-200">
                          {formatWinnerAnnouncementSchedule(ev, is12Hour)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => {
                            setDescriptionModalEvent(null);
                            openReminderModal(ev, 'winner');
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-white dark:bg-slate-800 text-yellow-950 dark:text-yellow-200 border border-yellow-300 dark:border-yellow-700 hover:bg-yellow-50 shadow-2xs cursor-pointer"
                        >
                          <Bell className="w-3.5 h-3.5 text-yellow-600 dark:text-yellow-400" />
                          <span>Remind Me (Winner Reveal)</span>
                        </button>
                        {ev.winnerAnnouncementUrl && (
                          <a
                            href={ev.winnerAnnouncementUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold text-white bg-yellow-600 hover:bg-yellow-700 shadow-xs shrink-0 cursor-pointer"
                          >
                            {resolveOfficialPlatformKey('', ev.winnerAnnouncementUrl) !== 'web' && (
                              <SocialPlatformIcon platform="" url={ev.winnerAnnouncementUrl} className="w-4 h-4 shrink-0 rounded-[4px]" />
                            )}
                            <span>Check Winners List</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </div>

                    {currentDisplayWinnerNotes && (
                      <div className={`p-3.5 rounded-xl bg-white/85 dark:bg-slate-800/85 border border-yellow-200/70 dark:border-yellow-700/60 font-medium text-yellow-950 dark:text-yellow-100 whitespace-pre-wrap ${fontSizeClasses[descriptionModalFontSize]}`}>
                        <span>👑 </span>
                        {renderDescriptionTextWithLinks(currentDisplayWinnerNotes)}
                        {isShowingTranslated && cachedWinnerNotes && (
                          <div className="mt-2.5 pt-2 border-t border-purple-100 dark:border-slate-700/60 flex items-center justify-between text-[11px] text-purple-700 dark:text-purple-300 font-semibold">
                            <span className="flex items-center gap-1">
                              <Sparkles className="w-3 h-3 text-purple-500" />
                              <span>AI Translation ({currentLangObj?.name})</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => handleToggleTranslationView(ev.id)}
                              className="underline hover:text-purple-900 dark:hover:text-purple-200 cursor-pointer"
                            >
                              View original text
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Winner Medias in Reader */}
                    {ev.winnerAnnouncementMedias && ev.winnerAnnouncementMedias.length > 0 && (
                      <div className="pt-3 border-t border-yellow-200/70 dark:border-yellow-800/60 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-yellow-950 dark:text-yellow-200">
                            👑 Winner Graphics & Seat Lists ({ev.winnerAnnouncementMedias.length})
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setEnlargedPhoto({
                                url: ev.winnerAnnouncementMedias![0],
                                title: `${ev.title} - Winner List Graphic (1/${ev.winnerAnnouncementMedias!.length})`,
                                photos: ev.winnerAnnouncementMedias!,
                                currentIndex: 0
                              })
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-yellow-800 dark:text-yellow-300 hover:underline cursor-pointer"
                          >
                            <Maximize2 className="w-3 h-3" />
                            <span>View Fullscreen</span>
                          </button>
                        </div>
                        <div
                          className={`grid gap-3 ${
                            ev.winnerAnnouncementMedias.length === 1
                              ? 'grid-cols-1'
                              : 'grid-cols-1 sm:grid-cols-2'
                          }`}
                        >
                          {ev.winnerAnnouncementMedias.map((mUrl, mIdx) => (
                            <button
                              key={mIdx}
                              type="button"
                              onClick={() =>
                                setEnlargedPhoto({
                                  url: mUrl,
                                  title: `${ev.title} - Winner List Graphic (${mIdx + 1}/${ev.winnerAnnouncementMedias!.length})`,
                                  photos: ev.winnerAnnouncementMedias!,
                                  currentIndex: mIdx
                                })
                              }
                              className="group relative w-full overflow-hidden rounded-2xl border-2 border-yellow-300/80 dark:border-yellow-700/80 bg-white/95 dark:bg-slate-900/80 p-1.5 shadow-xs hover:shadow-md transition-all cursor-pointer"
                            >
                              <img
                                src={mUrl}
                                alt={`Winner List Graphic ${mIdx + 1}`}
                                className="w-full max-h-[380px] object-contain rounded-xl mx-auto transition-transform duration-200 group-hover:scale-[1.015]"
                              />
                              <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-900/75 text-white backdrop-blur-xs">
                                <Maximize2 className="w-2.5 h-2.5" />
                                <span>Tap to zoom</span>
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
                  </div>
                )}

                {/* Official Hashtags Section */}
                {ev.hashtags && (
                  <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                    <span className="block text-xs font-bold text-slate-400 mb-2">Official Hashtags</span>
                    <div className="flex flex-wrap gap-2">
                      {ev.hashtags.split(/\s+/).filter(Boolean).map((tag, tIdx) => (
                        <span
                          key={tIdx}
                          className="px-3 py-1 rounded-full text-xs font-bold bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Reader Footer */}
              <div className="p-4 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between flex-wrap gap-2 bg-slate-50/70 dark:bg-slate-800/50 text-xs font-semibold text-slate-400">
                <span>{currentDisplayDescription?.split('\n').filter(Boolean).length || 0} lines · {currentDisplayDescription?.length || 0} characters</span>
                <div className="flex items-center gap-2">
                  {ev.link && (
                    <a
                      href={ev.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-purple-600 dark:text-purple-400 hover:underline px-3 py-1.5 cursor-pointer"
                    >
                      <SocialPlatformIcon platform="" url={ev.link} className="w-3.5 h-3.5 shrink-0" />
                      <span>Official Source Link</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setDescriptionModalEvent(null)}
                    style={{ backgroundColor: currentAccent.colorHex }}
                    className="px-5 py-2 rounded-full text-xs font-bold text-white shadow-xs hover:opacity-95 cursor-pointer"
                  >
                    Close Reader
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Hidden File Input for Banner Photos (Device Camera / Storage) - Always mounted */}
      <input
        ref={bannerFileInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleBannerFileUpload}
        className="hidden"
      />
    </div>
  );
}
