import type { Platform, PlatformPostType } from './publishers/types';

export type Locale = 'nl' | 'en';
export type ViewId = 'compose' | 'planning' | 'media' | 'analytics';

export interface LocalMediaItem {
  id: string;
  filename: string;
  machineRef: string;
  mediaType: 'image' | 'video' | 'document';
  mimeType: string;
  sizeLabel: string;
  publicUrl?: string;
  previewUrl?: string;
  createdAt: string;
}

export interface LocalScheduledPost {
  id: string;
  title: string;
  scheduledAt: string | null;
  status: 'draft' | 'scheduled' | 'published' | 'partial' | 'failed';
  platforms: Array<{
    platform: Platform;
    postType: PlatformPostType;
    caption: string;
    extra?: string;
    altText?: string;
    mediaType?: 'none' | 'image' | 'carousel' | 'video' | 'document';
    mediaUrls?: string[];
    slides?: Array<{ url: string; filename?: string; altText?: string }>;
    documentTitle?: string;
    externalPostId?: string;
    error?: string;
  }>;
  mediaLabel: string;
  mediaUrls?: string[];
  externalPostIds?: Record<string, string>;
  errorLog?: Record<string, string>;
  createdAt: string;
}

export const COPY = {
  nl: {
    brandSub: 'Social Hub · Lochristi',
    nav: {
      compose: 'Nieuw bericht',
      planning: 'Planning',
      media: 'Mijn media',
      analytics: 'Statistieken',
    },
    bufferCard: {
      title: 'Kanalen',
      connected: 'Verbonden',
      waiting: 'Niet verbonden',
      open: 'Kanaalinstellingen',
    },
    compose: {
      title: 'Nieuw bericht',
      subtitle: 'Maak, pas aan per kanaal en plan in.',
      tz: 'Europe/Brussels',
      mediaTitle: 'Media',
      mediaDrop: 'Sleep bestand of klik om te uploaden',
      mediaFromLib: 'Mijn media',
      mediaRemove: 'Verwijder',
      aiSummary: 'Vlaamse teksthulp',
      aiQuota: 'AI: 60 / maand',
      aiPlaceholder: 'Bv. Still RX20-16, 2019, 1.6T, 4.6m triplex, Lochristi',
      aiGenerate: 'Genereer',
      postTypeLabel: 'Berichttype',
      captionLabel: 'Berichttekst',
      syncAll: 'Kopieer naar alle',
      liExtra: 'Link of reactie (optioneel)',
      fbExtra: 'Locatie of telefoon-CTA (optioneel)',
      igTags: 'Hashtags',
      igAlt: 'Alt-tekst',
      igWarn: 'Instagram vereist minstens 1 foto of MP4-video.',
      liPdfWarn: 'LinkedIn Document vereist een .pdf bestand.',
      modeSchedule: 'Inplannen',
      modeNow: 'Nu publiceren',
      saveDraft: 'Concept',
      submitSchedule: 'Inplannen',
      submitNow: 'Nu publiceren',
      previewTitle: 'Voorbeeld',
      previewSub: 'Lochristi · 09 356 39 69',
      previewEmpty: 'Typ een tekst om het voorbeeld te zien.',
    },
    planning: {
      title: 'Planning',
      subtitle: 'Ingeplande, gepubliceerde en bewaarde berichten.',
      list: 'Lijst',
      calendar: 'Kalender',
      empty: 'Nog geen berichten. Maak je eerste bericht aan.',
      groups: {
        scheduled: 'Ingepland',
        published: 'Gepubliceerd',
        draft: 'Concepten',
      },
      resume: 'Bewerken',
    },
    media: {
      title: 'Mijn media',
      subtitle: 'Foto’s, video’s en PDF’s voor je berichten.',
      uploadBtn: 'Uploaden',
      searchPlaceholder: 'Filter op bestandsnaam...',
      useBtn: 'Gebruik in bericht',
      empty: 'Geen mediabestanden gevonden.',
    },
    analytics: {
      title: 'Statistieken',
      subtitle: 'Prestaties en bereik per kanaal.',
      refresh: 'Vernieuwen',
      notConnectedTitle: 'Kanalen nog niet gekoppeld',
      notConnectedDesc: 'Koppel je kanalen in de instellingen om live statistieken te laden.',
      openConnector: 'Open kanaalkoppeling',
      emptyPosts: 'Nog geen gepubliceerde berichten met statistieken gevonden.',
      sortBest: 'Beste prestaties eerst',
      sortWorst: 'Minste prestaties eerst',
      sortImpressions: 'Meeste weergaven',
      sortNewest: 'Nieuwste eerst',
      allPlatforms: 'Alle kanalen',
      kpiPosts: 'Berichten',
      kpiImpressions: 'Weergaven',
      kpiReactions: 'Reacties',
      kpiAvgEng: 'Gem. interactie',
    },
    connector: {
      title: 'Kanaalkoppeling',
      subtitle: 'Verbindingsstatus voor LinkedIn, Facebook en Instagram.',
      statusConnected: 'Verbonden',
      statusWaiting: 'Wacht op sleutel',
      instructions: 'Voeg de API-sleutel toe in de omgevingsvariabelen en herstart.',
      refresh: 'Verbinding testen',
      testing: 'Verbinding testen...',
      discovered: 'Gekoppelde kanalen',
      noChannels: 'Nog geen kanalen gevonden.',
      close: 'Sluiten',
    },
  },
  en: {
    brandSub: 'Social Hub · Lochristi',
    nav: {
      compose: 'New Post',
      planning: 'Schedule',
      media: 'Media Library',
      analytics: 'Analytics',
    },
    bufferCard: {
      title: 'Channels',
      connected: 'Connected',
      waiting: 'Not connected',
      open: 'Channel Settings',
    },
    compose: {
      title: 'New Post',
      subtitle: 'Create, tailor per channel, and schedule.',
      tz: 'Europe/Brussels',
      mediaTitle: 'Media',
      mediaDrop: 'Drop file or click to upload',
      mediaFromLib: 'Media Library',
      mediaRemove: 'Remove',
      aiSummary: 'Flemish AI Caption Helper',
      aiQuota: 'AI: 60 / month',
      aiPlaceholder: 'e.g. Still RX20-16, 2019, 1.6T, 4.6m triplex, Lochristi',
      aiGenerate: 'Generate',
      postTypeLabel: 'Post Type',
      captionLabel: 'Post Caption',
      syncAll: 'Copy to all',
      liExtra: 'Link or note (optional)',
      fbExtra: 'Location or phone CTA (optional)',
      igTags: 'Hashtags',
      igAlt: 'Alt text',
      igWarn: 'Instagram requires at least 1 photo or MP4 video.',
      liPdfWarn: 'LinkedIn Document requires a .pdf file.',
      modeSchedule: 'Schedule',
      modeNow: 'Publish Now',
      saveDraft: 'Save Draft',
      submitSchedule: 'Schedule Post',
      submitNow: 'Publish Now',
      previewTitle: 'Preview',
      previewSub: 'Lochristi · +32 9 356 39 69',
      previewEmpty: 'Type a caption to preview.',
    },
    planning: {
      title: 'Schedule',
      subtitle: 'Upcoming scheduled posts, published results, and drafts.',
      list: 'List',
      calendar: 'Calendar',
      empty: 'No posts yet. Create your first post to begin.',
      groups: {
        scheduled: 'Scheduled',
        published: 'Published',
        draft: 'Drafts',
      },
      resume: 'Edit',
    },
    media: {
      title: 'Media Library',
      subtitle: 'Forklift photos, videos, and PDF brochures.',
      uploadBtn: 'Upload',
      searchPlaceholder: 'Filter by filename...',
      useBtn: 'Use in Post',
      empty: 'No media assets found.',
    },
    analytics: {
      title: 'Analytics',
      subtitle: 'Live channel performance and reach.',
      refresh: 'Refresh',
      notConnectedTitle: 'Channels not connected yet',
      notConnectedDesc: 'Connect your channels in settings to load live post performance.',
      openConnector: 'Open Channel Settings',
      emptyPosts: 'No published posts with metrics returned yet.',
      sortBest: 'Best performing first',
      sortWorst: 'Least performing first',
      sortImpressions: 'Highest impressions',
      sortNewest: 'Newest first',
      allPlatforms: 'All channels',
      kpiPosts: 'Posts',
      kpiImpressions: 'Impressions',
      kpiReactions: 'Reactions',
      kpiAvgEng: 'Avg. Engagement',
    },
    connector: {
      title: 'Channel Connection',
      subtitle: 'Connection status for LinkedIn, Facebook, and Instagram.',
      statusConnected: 'Connected',
      statusWaiting: 'Awaiting key',
      instructions: 'Add the API key in your environment variables and restart.',
      refresh: 'Test connection',
      testing: 'Testing connection...',
      discovered: 'Connected channels',
      noChannels: 'No channels discovered yet.',
      close: 'Close',
    },
  },
} as const;
