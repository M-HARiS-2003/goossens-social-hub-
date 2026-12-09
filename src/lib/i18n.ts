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
      title: 'Buffer Koppeling',
      connected: 'Verbonden',
      waiting: 'Wacht op sleutel',
      open: 'Kanaalinstellingen',
    },
    compose: {
      title: 'Nieuw bericht',
      subtitle: 'Kies media, pas per kanaal je tekst en berichttype aan, en plan in.',
      tz: 'Tijdzone: Europe/Brussels',
      mediaTitle: '1. Foto, video of PDF kiezen',
      mediaDrop: 'Sleep een bestand hierheen of klik om te uploaden (foto, MP4-video of PDF-carrousel)',
      mediaFromLib: 'Kies uit Mijn media',
      mediaRemove: 'Verwijder',
      aiSummary: 'Vlaamse teksthulp (optioneel)',
      aiQuota: 'AI-krediet: 60 / maand',
      aiPlaceholder: 'Bv. Still RX20-16, 2019, 1.6T, 4.6m triplex, nieuwe batterij, Lochristi',
      aiGenerate: 'Genereer voor 3 kanalen',
      postTypeLabel: 'Berichttype',
      captionLabel: 'Berichttekst',
      syncAll: 'Kopieer tekst naar alle kanalen',
      liExtra: 'Link of eerste reactie (optioneel)',
      fbExtra: 'Locatie of telefoon-CTA (optioneel)',
      igTags: 'Hashtags',
      igAlt: 'Alt-tekst',
      igWarn: 'Instagram vereist minstens 1 foto of MP4-video. Voeg een bestand toe of vink Instagram uit.',
      liPdfWarn: 'LinkedIn PDF-carrousel vereist een .pdf bestand. Upload een PDF of kies Standaard bericht.',
      modeSchedule: 'Inplannen',
      modeNow: 'Nu publiceren',
      saveDraft: 'Bewaar als concept',
      submitSchedule: 'Bericht inplannen',
      submitNow: 'Nu publiceren',
      previewTitle: 'Voorbeeld op',
      previewSub: 'Lochristi · Elektrische heftrucks · 09 356 39 69',
      previewEmpty: 'Typ een tekst om het voorbeeld te zien.',
    },
    planning: {
      title: 'Planning & Overzicht',
      subtitle: 'Ingeplande berichten, gepubliceerde resultaten en bewaarde concepten.',
      list: 'Lijst',
      calendar: 'Kalender',
      empty: 'Nog geen berichten in deze sessie. Maak je eerste bericht bij Nieuw bericht.',
      groups: {
        scheduled: 'Ingepland',
        published: 'Gepubliceerd',
        draft: 'Concepten',
      },
      resume: 'Bewerken',
    },
    media: {
      title: 'Mijn media',
      subtitle: 'Heftruckfoto’s, 30s stockvideo’s en PDF-documenten voor je berichten.',
      uploadBtn: '+ Bestand uploaden',
      searchPlaceholder: 'Zoek op machinereferentie (bv. Still RX20-16, EP, Baoli)...',
      useBtn: 'Gebruik in bericht',
      empty: 'Geen mediabestanden gevonden.',
    },
    analytics: {
      title: 'Statistieken',
      subtitle: 'Echte prestaties via de Buffer API — sorteer van beste naar minste resultaat.',
      refresh: 'Vernieuwen',
      notConnectedTitle: 'Buffer API nog niet gekoppeld',
      notConnectedDesc:
        'Zodra je BUFFER_API_KEY toevoegt in .env.local, laadt dit scherm automatisch echte weergaven, reacties, kliks en sortering van beste naar minste prestatie (zonder verzonnen cijfers).',
      openConnector: 'Open Buffer Koppeling',
      emptyPosts: 'Buffer is gekoppeld, maar er zijn nog geen verzonden berichten met statistieken gevonden.',
      sortBest: 'Beste prestaties eerst',
      sortWorst: 'Minste prestaties eerst',
      sortImpressions: 'Meeste weergaven',
      sortNewest: 'Nieuwste eerst',
      allPlatforms: 'Alle kanalen',
      kpiPosts: 'Geanalyseerde berichten',
      kpiImpressions: 'Totale weergaven',
      kpiReactions: 'Totale reacties',
      kpiAvgEng: 'Gem. interactiegraad',
    },
    connector: {
      title: 'Buffer API Koppeling',
      subtitle: 'Sluit LinkedIn, Facebook en Instagram aan via één persoonlijke Buffer-sleutel.',
      statusConnected: 'Buffer API actief',
      statusWaiting: 'Wacht op BUFFER_API_KEY',
      instructions:
        'Voeg BUFFER_API_KEY toe in .env.local en herstart de server. Kanalen worden automatisch uitgelezen.',
      refresh: 'Verbinding testen',
      discovered: 'Gevonden kanalen in Buffer',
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
      title: 'Buffer Connector',
      connected: 'Connected',
      waiting: 'Awaiting API Key',
      open: 'Channel Settings',
    },
    compose: {
      title: 'New Post',
      subtitle: 'Upload media, tailor captions & post types per channel, and schedule.',
      tz: 'Timezone: Europe/Brussels',
      mediaTitle: '1. Select Photo, Video, or PDF',
      mediaDrop: 'Drop a file here or click to upload (photo, MP4 video, or PDF carousel)',
      mediaFromLib: 'Pick from Media Library',
      mediaRemove: 'Remove',
      aiSummary: 'Flemish AI Caption Helper (optional)',
      aiQuota: 'AI quota: 60 / month',
      aiPlaceholder: 'e.g. Still RX20-16, 2019, 1.6T, 4.6m triplex, new battery, Lochristi',
      aiGenerate: 'Generate for 3 Channels',
      postTypeLabel: 'Post Type',
      captionLabel: 'Post Caption',
      syncAll: 'Copy text to all channels',
      liExtra: 'Link or first comment (optional)',
      fbExtra: 'Location or phone CTA (optional)',
      igTags: 'Hashtags',
      igAlt: 'Alt text',
      igWarn: 'Instagram requires at least 1 photo or MP4 video. Attach media or uncheck Instagram.',
      liPdfWarn: 'LinkedIn Document Carousel requires a .pdf file. Upload a PDF or switch to Standard Post.',
      modeSchedule: 'Schedule',
      modeNow: 'Publish Now',
      saveDraft: 'Save Draft',
      submitSchedule: 'Schedule Post',
      submitNow: 'Publish Now',
      previewTitle: 'Preview on',
      previewSub: 'Lochristi · Electric Forklifts · +32 9 356 39 69',
      previewEmpty: 'Type a caption to see the live preview.',
    },
    planning: {
      title: 'Schedule & Queue',
      subtitle: 'Upcoming scheduled posts, published outcomes, and saved drafts.',
      list: 'List',
      calendar: 'Calendar',
      empty: 'No posts yet in this session. Create your first post under New Post.',
      groups: {
        scheduled: 'Scheduled',
        published: 'Published',
        draft: 'Drafts',
      },
      resume: 'Edit',
    },
    media: {
      title: 'Media Library',
      subtitle: 'Forklift photos, 30s stock videos, and PDF brochures for your posts.',
      uploadBtn: '+ Upload File',
      searchPlaceholder: 'Search by machine ref (e.g. Still RX20-16, EP, Baoli)...',
      useBtn: 'Use in Post',
      empty: 'No media assets found.',
    },
    analytics: {
      title: 'Analytics',
      subtitle: 'Real post performance pulled via Buffer API — sorted best to least performing.',
      refresh: 'Refresh',
      notConnectedTitle: 'Buffer API not connected yet',
      notConnectedDesc:
        'Once you add BUFFER_API_KEY to .env.local, this view automatically pulls real impressions, reactions, comments, and best-to-least ranking from Buffer (zero fabricated data).',
      openConnector: 'Open Buffer Connector',
      emptyPosts: 'Buffer is connected, but no sent posts with metrics were returned yet.',
      sortBest: 'Best performing first',
      sortWorst: 'Least performing first',
      sortImpressions: 'Highest impressions',
      sortNewest: 'Newest first',
      allPlatforms: 'All channels',
      kpiPosts: 'Analyzed Posts',
      kpiImpressions: 'Total Impressions',
      kpiReactions: 'Total Reactions',
      kpiAvgEng: 'Avg. Engagement Rate',
    },
    connector: {
      title: 'Buffer API Connector',
      subtitle: 'Connect LinkedIn, Facebook, and Instagram through a single Buffer personal API key.',
      statusConnected: 'Buffer API active',
      statusWaiting: 'Waiting for BUFFER_API_KEY',
      instructions:
        'Add BUFFER_API_KEY to .env.local and restart dev server. Connected channels are auto-discovered.',
      refresh: 'Test Connection',
      discovered: 'Discovered Channels in Buffer',
      noChannels: 'No channels discovered yet.',
      close: 'Close',
    },
  },
} as const;
