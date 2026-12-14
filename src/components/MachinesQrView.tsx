'use client';

import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import {
  Camera,
  Check,
  Copy,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  Phone,
  QrCode,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { Locale } from '@/lib/i18n';
import type {
  MachineBrand,
  MachineCategory,
  OperationalStatus,
  ServiceRequestItem,
  ServiceRequestStatus,
  ServiceRequestType,
} from '@/lib/service-requests/types';

interface MachinesQrViewProps {
  locale: Locale;
  activeTab: 'submissions' | 'qr';
  onTabChange: (tab: 'submissions' | 'qr') => void;
  requests: ServiceRequestItem[];
  loading: boolean;
  storageMode: 'supabase' | 'local';
  onRefresh: () => void;
  onUpdateStatus: (id: string, status: ServiceRequestStatus) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const PRODUCTION_BASE_URL = 'https://goossens-social-hub.vercel.app';

const REQUEST_TYPE_META: Record<
  ServiceRequestType,
  { nl: string; en: string; badgeClass: string }
> = {
  breakdown: {
    nl: 'Storing',
    en: 'Breakdown',
    badgeClass: 'bg-red-50 text-red-700 border-red-200',
  },
  maintenance: {
    nl: 'Onderhoud',
    en: 'Maintenance',
    badgeClass: 'bg-teal-50 text-teal-700 border-teal-200',
  },
  inspection: {
    nl: 'Keuring',
    en: 'Inspection',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  part: {
    nl: 'Onderdeel',
    en: 'Spare part',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  other: {
    nl: 'Andere',
    en: 'Other',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
};

const MACHINE_CATEGORY_LABELS: Record<MachineCategory, { nl: string; en: string }> = {
  forklift: { nl: 'Heftruck', en: 'Forklift' },
  pallet_truck: { nl: 'Transpallet', en: 'Pallet truck' },
  stacker: { nl: 'Stapelaar', en: 'Stacker' },
  reach_truck: { nl: 'Reachtruck', en: 'Reach truck' },
  tractor: { nl: 'Trekker / Picker', en: 'Tractor / Picker' },
  charger_other: { nl: 'Lader / Andere', en: 'Charger / Other' },
};

const MACHINE_BRAND_LABELS: Record<MachineBrand, { nl: string; en: string }> = {
  still: { nl: 'Still', en: 'Still' },
  ep_equipment: { nl: 'EP Equipment', en: 'EP Equipment' },
  baoli: { nl: 'Baoli', en: 'Baoli' },
  other: { nl: 'Andere', en: 'Other' },
};

const OPERATIONAL_STATUS_META: Record<
  OperationalStatus,
  { nl: string; en: string; badgeClass: string }
> = {
  stopped: {
    nl: 'Staat stil',
    en: 'Stopped',
    badgeClass: 'bg-red-50 text-red-700 border-red-200',
  },
  usable: {
    nl: 'Werkt beperkt',
    en: 'Still usable',
    badgeClass: 'bg-slate-50 text-[#52637A] border-[#D5E2EC]',
  },
};

const STATUS_META: Record<
  ServiceRequestStatus,
  { nl: string; en: string; badgeClass: string }
> = {
  new: {
    nl: 'Nieuw',
    en: 'New',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  in_progress: {
    nl: 'In behandeling',
    en: 'In progress',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  resolved: {
    nl: 'Opgelost',
    en: 'Resolved',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
};

function formatDate(iso: string, locale: Locale): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(locale === 'nl' ? 'nl-BE' : 'en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function MachinesQrView({
  locale,
  activeTab,
  onTabChange,
  requests,
  loading,
  storageMode,
  onRefresh,
  onUpdateStatus,
  onDelete,
}: MachinesQrViewProps) {
  const [search, setSearch] = useState('');
  const [selectedRequest, setSelectedRequest] = useState<ServiceRequestItem | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // QR generator state (defaults to Universal /m for 1-QR-for-all-machines workflow)
  const [qrMode, setQrMode] = useState<'machine' | 'universal'>('universal');
  const [machineCode, setMachineCode] = useState('GH-0042');
  const [urlEnv, setUrlEnv] = useState<'current' | 'production'>('current');
  const [currentOrigin, setCurrentOrigin] = useState(PRODUCTION_BASE_URL);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedUrl, setCopiedUrl] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.origin) {
      setCurrentOrigin(window.location.origin);
    }
  }, []);

  const normalizedCode = machineCode.trim().toUpperCase().replace(/\s+/g, '-');
  const baseUrl = urlEnv === 'current' ? currentOrigin : PRODUCTION_BASE_URL;
  const targetPath =
    qrMode === 'machine' && normalizedCode
      ? `/m/${encodeURIComponent(normalizedCode)}`
      : '/service';
  const targetUrl = `${baseUrl}${targetPath}`;

  useEffect(() => {
    let live = true;
    QRCode.toDataURL(targetUrl, {
      errorCorrectionLevel: 'H',
      width: 512,
      margin: 2,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    })
      .then((url) => {
        if (live) setQrDataUrl(url);
      })
      .catch(() => {
        if (live) setQrDataUrl('');
      });
    return () => {
      live = false;
    };
  }, [targetUrl]);

  // Keep open detail modal synced if requests list updates
  const activeDetail = useMemo(() => {
    if (!selectedRequest) return null;
    return requests.find((r) => r.id === selectedRequest.id) || selectedRequest;
  }, [requests, selectedRequest]);

  // Lock page scroll and close on Escape while Submission Detail modal is open
  useEffect(() => {
    if (!activeDetail) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedRequest(null);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [activeDetail]);

  const filteredRequests = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return requests;
    return requests.filter((r) => {
      const typeLabel =
        (REQUEST_TYPE_META[r.requestType] || REQUEST_TYPE_META.breakdown)[locale].toLowerCase();
      const catLabel =
        (MACHINE_CATEGORY_LABELS[r.machineCategory] || MACHINE_CATEGORY_LABELS.forklift)[
          locale
        ].toLowerCase();
      const brandLabel =
        (MACHINE_BRAND_LABELS[r.machineBrand] || MACHINE_BRAND_LABELS.still)[
          locale
        ].toLowerCase();
      return (
        r.machineCode.toLowerCase().includes(q) ||
        r.referenceNo.toLowerCase().includes(q) ||
        r.companyLocation.toLowerCase().includes(q) ||
        r.contactName.toLowerCase().includes(q) ||
        r.contactPhone.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        typeLabel.includes(q) ||
        catLabel.includes(q) ||
        brandLabel.includes(q)
      );
    });
  }, [requests, search, locale]);

  async function handleCopyUrl() {
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  }

  async function handleDownloadSvg() {
    const svgString = await QRCode.toString(targetUrl, {
      type: 'svg',
      errorCorrectionLevel: 'H',
      margin: 2,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    });
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download =
      qrMode === 'machine' && normalizedCode
        ? `goossens-qr-${normalizedCode.toLowerCase()}.svg`
        : 'goossens-qr-universal.svg';
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleDownloadPngSticker() {
    const w = 600;
    const h = 760;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // White rounded card background
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);

    // Outer industrial border
    ctx.strokeStyle = '#D5E2EC';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, w - 4, h - 4);

    // Dark graphite top banner (#0E0F12)
    ctx.fillStyle = '#0E0F12';
    ctx.fillRect(0, 0, w, 112);

    // Load white Goossens logo onto dark banner
    await new Promise<void>((resolve) => {
      const logo = new window.Image();
      logo.onload = () => {
        const targetH = 54;
        const ratio = logo.width / (logo.height || 1);
        const drawW = Math.min(440, Math.round(targetH * ratio));
        ctx.drawImage(logo, (w - drawW) / 2, 29, drawW, targetH);
        resolve();
      };
      logo.onerror = () => {
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 28px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('GOOSSENS HEFTRUCKS', w / 2, 66);
        resolve();
      };
      logo.src = '/brand/goossens-logo-white.png';
    });

    // High-EC QR code drawn onto offscreen canvas
    const qrCanvas = document.createElement('canvas');
    await QRCode.toCanvas(qrCanvas, targetUrl, {
      errorCorrectionLevel: 'H',
      width: 420,
      margin: 1,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    });
    ctx.drawImage(qrCanvas, (w - 420) / 2, 138, 420, 420);

    // Instruction label
    ctx.fillStyle = '#D94E00';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SCAN VOOR STORING OF ONDERHOUD', w / 2, 608);

    // Machine code pill + phone backup
    const labelText =
      qrMode === 'machine' && normalizedCode
        ? normalizedCode
        : 'UNIVERSEEL SERVICEPUNT';
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 34px monospace';
    ctx.fillText(labelText, w / 2, 664);

    ctx.fillStyle = '#52637A';
    ctx.font = '600 22px sans-serif';
    ctx.fillText('Goossens Heftrucks · Tel: 09 356 39 69', w / 2, 712);

    const pngUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = pngUrl;
    a.download =
      qrMode === 'machine' && normalizedCode
        ? `goossens-sticker-${normalizedCode.toLowerCase()}.png`
        : 'goossens-sticker-universal.png';
    a.click();
  }

  async function handleStatusChange(id: string, nextStatus: ServiceRequestStatus) {
    setUpdatingId(id);
    try {
      await onUpdateStatus(id, nextStatus);
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleDeleteRow(id: string) {
    setUpdatingId(id);
    try {
      await onDelete(id);
      if (selectedRequest?.id === id) setSelectedRequest(null);
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div>
      {/* Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            {locale === 'nl' ? 'Machines & QR' : 'Machines & QR'}
          </h1>
          <p className="text-sm text-[#52637A] mt-0.5">
            {locale === 'nl'
              ? 'QR-stickers genereren en inkomende servicemeldingen opvolgen.'
              : 'Download QR stickers and track incoming machine service submissions.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-white/85 border border-[#D5E2EC] text-[#52637A]">
            {storageMode === 'supabase'
              ? 'Supabase DB'
              : locale === 'nl'
              ? 'Lokale staging'
              : 'Local staging'}
          </span>

          <div className="inline-flex bg-[#E8F1F6] border border-[#D5E2EC] rounded-xl p-1">
            <button
              type="button"
              onClick={() => onTabChange('submissions')}
              className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                activeTab === 'submissions'
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#52637A] hover:text-[#0F172A]'
              }`}
            >
              <span>{locale === 'nl' ? 'Meldingen' : 'Submissions'}</span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-[#E8F1F6] text-[#0F172A] tabular-nums">
                {requests.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onTabChange('qr')}
              className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                activeTab === 'qr'
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#52637A] hover:text-[#0F172A]'
              }`}
            >
              <QrCode className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>{locale === 'nl' ? 'QR-code' : 'QR Code'}</span>
            </button>
          </div>

          <a
            href={targetPath}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[40px] px-3.5 rounded-xl border border-[#D5E2EC] bg-white hover:bg-[#E8F1F6] text-xs font-semibold text-[#0F172A] inline-flex items-center gap-1.5 transition-colors"
          >
            <span>{locale === 'nl' ? 'Testformulier' : 'Open test form'}</span>
            <ExternalLink className="h-3.5 w-3.5 text-[#52637A]" strokeWidth={1.75} />
          </a>

          <button
            type="button"
            disabled={loading}
            onClick={onRefresh}
            className="min-h-[40px] px-3 rounded-xl border border-[#D5E2EC] bg-white hover:bg-[#E8F1F6] text-xs font-semibold text-[#0F172A] inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
            aria-label="Refresh submissions"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
              strokeWidth={1.75}
            />
          </button>
        </div>
      </div>

      {activeTab === 'submissions' ? (
        <div key="submissions" className="animate-view-enter space-y-4">
          {/* Machine Code Search Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[240px] max-w-md">
              <Search
                className="h-4 w-4 text-[#52637A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.75}
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  locale === 'nl'
                    ? 'Zoek op machinenummer (bv. GH-0042), naam of melding...'
                    : 'Search by machine code (e.g. GH-0042), name, or description...'
                }
                className="w-full min-h-[42px] pl-10 pr-3.5 rounded-xl border border-[#D5E2EC] bg-white/95 text-sm text-[#0F172A]"
              />
            </div>

            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="min-h-[38px] px-3 rounded-xl bg-[#E6F7F7] border border-[#99E2DF] text-xs font-semibold text-[#0F766E] hover:bg-[#D5F2F2] cursor-pointer transition-colors"
              >
                {locale === 'nl' ? 'Filter wissen' : 'Clear search'} ×
              </button>
            )}
          </div>

          {loading && requests.length === 0 ? (
            <div className="card-calm-static rounded-2xl p-12 text-center text-sm text-[#52637A]">
              <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2.5 text-[#0891B2]" />
              {locale === 'nl' ? 'Meldingen laden...' : 'Loading submissions...'}
            </div>
          ) : filteredRequests.length === 0 ? (
            <div className="card-calm rounded-2xl p-10 text-center space-y-3">
              <div className="mx-auto h-11 w-11 rounded-2xl bg-[#E8F1F6] border border-[#D5E2EC] text-[#52637A] flex items-center justify-center">
                <QrCode className="h-5 w-5" strokeWidth={1.6} />
              </div>
              <div className="text-sm font-semibold text-[#0F172A]">
                {search
                  ? locale === 'nl'
                    ? 'Geen meldingen gevonden voor deze zoekopdracht.'
                    : 'No submissions match your search.'
                  : locale === 'nl'
                  ? 'Nog geen QR-meldingen ontvangen.'
                  : 'No QR service requests yet.'}
              </div>
              <p className="text-xs text-[#52637A] max-w-md mx-auto">
                {locale === 'nl'
                  ? 'Test het publieke mobiele formulier via "Testformulier" rechtsboven of download uw QR-sticker via het QR-tabblad.'
                  : 'Try submitting a test entry using "Open test form" above or generate your QR sticker on the QR Code tab.'}
              </p>
            </div>
          ) : (
            <div className="card-calm-static rounded-2xl overflow-hidden">
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#E8F1F6]/75 border-b border-[#D5E2EC] text-[11px] font-semibold uppercase tracking-wider text-[#52637A]">
                      <th className="py-3 px-4">{locale === 'nl' ? 'Datum' : 'Date'}</th>
                      <th className="py-3 px-4">{locale === 'nl' ? 'Machine & Type' : 'Machine & Type'}</th>
                      <th className="py-3 px-4">{locale === 'nl' ? 'Naam & Bedrijf' : 'Contact & Site'}</th>
                      <th className="py-3 px-4">{locale === 'nl' ? 'Omschrijving' : 'Description'}</th>
                      <th className="py-3 px-4 text-right">{locale === 'nl' ? 'Status' : 'Status'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8F1F6]">
                    {filteredRequests.map((item) => {
                      const st = STATUS_META[item.status] || STATUS_META.new;
                      const rt = REQUEST_TYPE_META[item.requestType] || REQUEST_TYPE_META.breakdown;
                      const cat =
                        (MACHINE_CATEGORY_LABELS[item.machineCategory] ||
                          MACHINE_CATEGORY_LABELS.forklift)[locale];
                      const brand =
                        (MACHINE_BRAND_LABELS[item.machineBrand] || MACHINE_BRAND_LABELS.still)[
                          locale
                        ];
                      const opMeta =
                        OPERATIONAL_STATUS_META[item.operationalStatus] ||
                        OPERATIONAL_STATUS_META.usable;
                      return (
                        <tr
                          key={item.id}
                          onClick={() => setSelectedRequest(item)}
                          className="hover:bg-[#EFF6FA]/85 cursor-pointer transition-colors"
                        >
                          <td className="py-3.5 px-4 whitespace-nowrap text-xs text-[#52637A] tabular-nums">
                            <div className="font-semibold text-[#0F172A] font-mono text-[11px]">
                              #{item.referenceNo}
                            </div>
                            <div>{formatDate(item.createdAt, locale)}</div>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[#E6F7F7] border border-[#99E2DF] text-xs font-bold text-[#0F172A] font-mono">
                                {item.machineCode}
                              </span>
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-semibold ${rt.badgeClass}`}
                              >
                                {rt[locale]}
                              </span>
                              {item.operationalStatus === 'stopped' && (
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-bold ${opMeta.badgeClass}`}
                                >
                                  {opMeta[locale]}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#52637A] mt-1">
                              {brand} · {cat}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 max-w-[230px]">
                            <div className="font-semibold text-[#0F172A] truncate">
                              {item.contactName}
                            </div>
                            <div className="text-xs text-[#52637A] truncate tabular-nums">
                              {item.companyLocation ? `${item.companyLocation} · ` : ''}
                              {item.contactPhone}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 max-w-[300px]">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="truncate text-xs text-[#0F172A]">
                                {item.description || '—'}
                              </span>
                              {item.photoUrls.length > 0 && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#E8F1F6] border border-[#D5E2EC] text-[10px] font-semibold text-[#52637A] shrink-0 tabular-nums">
                                  <ImageIcon className="h-3 w-3" strokeWidth={1.75} />
                                  {item.photoUrls.length}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${st.badgeClass}`}
                            >
                              {st[locale]}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card List */}
              <div className="md:hidden divide-y divide-[#E8F1F6]">
                {filteredRequests.map((item) => {
                  const st = STATUS_META[item.status] || STATUS_META.new;
                  const rt = REQUEST_TYPE_META[item.requestType] || REQUEST_TYPE_META.breakdown;
                  const cat =
                    (MACHINE_CATEGORY_LABELS[item.machineCategory] ||
                      MACHINE_CATEGORY_LABELS.forklift)[locale];
                  const brand =
                    (MACHINE_BRAND_LABELS[item.machineBrand] || MACHINE_BRAND_LABELS.still)[locale];
                  const opMeta =
                    OPERATIONAL_STATUS_META[item.operationalStatus] ||
                    OPERATIONAL_STATUS_META.usable;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedRequest(item)}
                      className="w-full p-4 text-left hover:bg-[#EFF6FA]/85 cursor-pointer transition-colors space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                          <span className="px-2 py-0.5 rounded-lg bg-[#E6F7F7] border border-[#99E2DF] text-xs font-bold text-[#0F172A] font-mono">
                            {item.machineCode}
                          </span>
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-semibold ${rt.badgeClass}`}
                          >
                            {rt[locale]}
                          </span>
                          {item.operationalStatus === 'stopped' && (
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-bold ${opMeta.badgeClass}`}
                            >
                              {opMeta[locale]}
                            </span>
                          )}
                          <span className="text-[11px] font-mono text-[#52637A]">
                            #{item.referenceNo}
                          </span>
                        </div>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-semibold shrink-0 ${st.badgeClass}`}
                        >
                          {st[locale]}
                        </span>
                      </div>

                      <div className="text-[11px] font-medium text-[#52637A]">
                        {brand} · {cat}
                      </div>

                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#0F172A] truncate">
                          {item.contactName}
                          {item.companyLocation ? ` · ${item.companyLocation}` : ''}
                        </span>
                        <span className="text-[#52637A] tabular-nums shrink-0">
                          {item.contactPhone}
                        </span>
                      </div>

                      {item.description && (
                        <p className="text-xs text-[#52637A] line-clamp-2">{item.description}</p>
                      )}

                      <div className="flex items-center justify-between text-[11px] text-[#52637A] pt-0.5">
                        <span className="tabular-nums">{formatDate(item.createdAt, locale)}</span>
                        {item.photoUrls.length > 0 && (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#0891B2]">
                            <Camera className="h-3 w-3" strokeWidth={1.75} />
                            {item.photoUrls.length}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div
          key="qr"
          className="animate-view-enter grid grid-cols-1 lg:grid-cols-[minmax(0,1.15fr)_minmax(290px,0.85fr)] gap-6 items-start"
        >
          {/* Left Configuration & Download Card */}
          <div className="card-calm-static rounded-2xl p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="text-base font-bold text-[#0F172A]">
                {locale === 'nl' ? 'Permanente QR-sticker' : 'Permanent QR Sticker'}
              </h2>
              <p className="text-xs text-[#52637A] mt-0.5">
                {locale === 'nl'
                  ? 'Print 1 universele QR voor alle heftrucks of maak een machine-specifieke sticker met vooraf ingevulde code.'
                  : 'Print one universal QR for all forklifts or generate a machine-specific sticker that pre-fills the code.'}
              </p>
            </div>

            {/* Mode Toggle */}
            <div>
              <span className="block text-xs font-semibold text-[#52637A] mb-2">
                {locale === 'nl' ? 'QR-type' : 'QR Mode'}
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setQrMode('universal')}
                  className={`min-h-[42px] px-3 rounded-xl border text-xs font-semibold cursor-pointer transition-all ${
                    qrMode === 'universal'
                      ? 'bg-[#E6F7F7]/85 border-[#0ABAB5] text-[#0F172A] shadow-xs'
                      : 'bg-white border-[#D5E2EC] text-[#52637A] hover:text-[#0F172A]'
                  }`}
                >
                  {locale === 'nl' ? 'Universeel (/service)' : 'Universal (/service)'}
                </button>
                <button
                  type="button"
                  onClick={() => setQrMode('machine')}
                  className={`min-h-[42px] px-3 rounded-xl border text-xs font-semibold cursor-pointer transition-all ${
                    qrMode === 'machine'
                      ? 'bg-[#E6F7F7]/85 border-[#0ABAB5] text-[#0F172A] shadow-xs'
                      : 'bg-white border-[#D5E2EC] text-[#52637A] hover:text-[#0F172A]'
                  }`}
                >
                  {locale === 'nl' ? 'Per machine (/m/GH-0042)' : 'Pre-filled (/m/GH-0042)'}
                </button>
              </div>
            </div>

            {qrMode === 'machine' && (
              <div>
                <label
                  htmlFor="admin-machine-code"
                  className="block text-xs font-semibold text-[#52637A] mb-1.5"
                >
                  {locale === 'nl' ? 'Machinenummer' : 'Machine Code'}
                </label>
                <input
                  id="admin-machine-code"
                  type="text"
                  value={machineCode}
                  onChange={(e) => setMachineCode(e.target.value.toUpperCase())}
                  placeholder="GH-0042"
                  className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#D5E2EC] bg-white text-sm font-bold text-[#0F172A] uppercase tracking-wide"
                />
              </div>
            )}

            {/* Target URL Display & Base Selector */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-xs font-semibold text-[#52637A]">
                  {locale === 'nl' ? 'Permanente QR-link' : 'Permanent QR URL'}
                </span>
                <div className="inline-flex rounded-lg bg-[#E8F1F6] p-0.5 border border-[#D5E2EC] text-[11px]">
                  <button
                    type="button"
                    onClick={() => setUrlEnv('current')}
                    className={`px-2 py-0.5 rounded-md font-semibold cursor-pointer transition-colors ${
                      urlEnv === 'current'
                        ? 'bg-white text-[#0F172A] shadow-2xs'
                        : 'text-[#52637A]'
                    }`}
                  >
                    {locale === 'nl' ? 'Huidige URL' : 'Current'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setUrlEnv('production')}
                    className={`px-2 py-0.5 rounded-md font-semibold cursor-pointer transition-colors ${
                      urlEnv === 'production'
                        ? 'bg-white text-[#0F172A] shadow-2xs'
                        : 'text-[#52637A]'
                    }`}
                  >
                    Live
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={targetUrl}
                  className="flex-1 min-h-[40px] px-3 rounded-xl border border-[#D5E2EC] bg-[#EFF6FA] text-xs font-mono text-[#0F172A]"
                />
                <button
                  type="button"
                  onClick={() => void handleCopyUrl()}
                  className="min-h-[40px] px-3 rounded-xl border border-[#D5E2EC] bg-white hover:bg-[#E8F1F6] text-xs font-semibold text-[#0F172A] inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                >
                  {copiedUrl ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" strokeWidth={2} />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-[#52637A]" strokeWidth={1.75} />
                  )}
                  <span>{copiedUrl ? (locale === 'nl' ? 'Gekopieerd' : 'Copied') : 'Copy'}</span>
                </button>
              </div>
            </div>

            {/* Download CTAs */}
            <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#E8F1F6]">
              <button
                type="button"
                onClick={() => void handleDownloadPngSticker()}
                className="min-h-[42px] px-4 rounded-xl bg-[#D94E00] hover:bg-[#BF4300] hover:shadow-[0_6px_18px_-6px_rgba(217,78,0,0.45)] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-all active:scale-[0.98]"
              >
                <Download className="h-4 w-4" strokeWidth={1.75} />
                <span>{locale === 'nl' ? 'Download PNG-sticker' : 'Download PNG Sticker'}</span>
              </button>

              <button
                type="button"
                onClick={() => void handleDownloadSvg()}
                className="min-h-[42px] px-4 rounded-xl border border-[#D5E2EC] bg-white hover:bg-[#E8F1F6] text-xs sm:text-sm font-semibold text-[#0F172A] inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <Download className="h-4 w-4 text-[#52637A]" strokeWidth={1.75} />
                <span>{locale === 'nl' ? 'Download SVG' : 'Download SVG'}</span>
              </button>

              <a
                href={targetPath}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[42px] px-3.5 rounded-xl border border-[#D5E2EC] bg-[#EFF6FA] hover:bg-[#E6F7F7] text-xs font-semibold text-[#0F766E] inline-flex items-center gap-1.5 transition-colors"
              >
                <span>{locale === 'nl' ? 'Formulier openen' : 'Preview form'}</span>
                <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} />
              </a>
            </div>
          </div>

          {/* Right Live Sticker Preview Card */}
          <div className="card-calm-static rounded-2xl p-5 flex flex-col items-center">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#52637A] mb-3">
              {locale === 'nl' ? 'Voorbeeld vinylsticker' : 'Print Sticker Preview'}
            </div>

            <div className="w-full max-w-[290px] rounded-2xl border-2 border-[#D5E2EC] bg-white overflow-hidden shadow-sm">
              <div className="bg-[#0E0F12] px-4 py-3 flex items-center justify-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/brand/goossens-logo-white.png"
                  alt="Goossens Heftrucks"
                  className="h-7 w-auto object-contain"
                />
              </div>

              <div className="p-5 flex flex-col items-center text-center space-y-3">
                {qrDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={qrDataUrl}
                    alt={`QR code for ${targetUrl}`}
                    className="w-48 h-48 object-contain rounded-lg"
                  />
                ) : (
                  <div className="w-48 h-48 rounded-lg bg-[#EFF6FA] flex items-center justify-center">
                    <Loader2 className="h-6 w-6 animate-spin text-[#52637A]" />
                  </div>
                )}

                <div className="space-y-1">
                  <div className="text-[11px] font-bold tracking-wide text-[#D94E00] uppercase">
                    Scan voor storing of onderhoud
                  </div>
                  <div className="text-lg font-bold font-mono text-[#0F172A]">
                    {qrMode === 'machine' && normalizedCode
                      ? normalizedCode
                      : locale === 'nl'
                      ? 'UNIVERSEEL'
                      : 'UNIVERSAL'}
                  </div>
                  <div className="text-[11px] font-medium text-[#52637A]">
                    Goossens BV · 09 356 39 69
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Full-Viewport Centered Submission Detail Portal */}
      {typeof document !== 'undefined' &&
        activeDetail &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`#${activeDetail.referenceNo}`}
            className="fixed inset-0 z-[70] flex items-center justify-center p-4 sm:p-6"
          >
            <div
              className="fixed inset-0 bg-[#0F172A]/40 backdrop-blur-[5px] animate-backdrop-fade"
              onClick={() => setSelectedRequest(null)}
              aria-hidden="true"
            />
            <div className="animate-panel-pop relative z-10 w-full max-w-xl max-h-[88vh] bg-white rounded-2xl border border-[#D5E2EC] shadow-[0_24px_64px_-16px_rgba(15,23,42,0.28)] flex flex-col overflow-hidden">
              {/* Sticky Header */}
              <div className="shrink-0 px-5 py-4 bg-[#F4F8FB] border-b border-[#D5E2EC] flex items-start justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0 flex-wrap">
                  <span className="px-2.5 py-1 rounded-lg bg-[#E6F7F7] border border-[#99E2DF] text-xs font-bold text-[#0F172A] font-mono">
                    {activeDetail.machineCode}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold ${
                      (
                        REQUEST_TYPE_META[activeDetail.requestType] ||
                        REQUEST_TYPE_META.breakdown
                      ).badgeClass
                    }`}
                  >
                    {
                      (
                        REQUEST_TYPE_META[activeDetail.requestType] ||
                        REQUEST_TYPE_META.breakdown
                      )[locale]
                    }
                  </span>
                  {activeDetail.operationalStatus === 'stopped' && (
                    <span className="px-2 py-0.5 rounded-full border bg-red-50 text-red-700 border-red-200 text-[11px] font-bold">
                      {OPERATIONAL_STATUS_META.stopped[locale]}
                    </span>
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#0F172A] font-mono">
                      #{activeDetail.referenceNo}
                    </div>
                    <div className="text-[11px] text-[#52637A] tabular-nums">
                      {formatDate(activeDetail.createdAt, locale)}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedRequest(null)}
                  aria-label="Close submission detail"
                  className="p-1.5 rounded-lg text-[#52637A] hover:bg-white hover:text-[#0F172A] cursor-pointer transition-colors shrink-0"
                >
                  <X className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </div>

              {/* Scrollable Complete Submission Details */}
              <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4 text-sm">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-[#F8FBFD] border border-[#E8F1F6]">
                    <div className="text-[11px] font-semibold text-[#52637A]">
                      {locale === 'nl' ? 'Contactpersoon' : 'Name'}
                    </div>
                    <div className="font-semibold text-[#0F172A] mt-0.5 break-words">
                      {activeDetail.contactName}
                    </div>
                  </div>
                  <a
                    href={`tel:${activeDetail.contactPhone.replace(/\s+/g, '')}`}
                    className="p-3 rounded-xl bg-[#F8FBFD] border border-[#E8F1F6] hover:border-[#0ABAB5] transition-colors flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-[#52637A]">
                        {locale === 'nl' ? 'Telefoon' : 'Phone'}
                      </div>
                      <div className="font-semibold text-[#0F766E] tabular-nums mt-0.5 truncate">
                        {activeDetail.contactPhone}
                      </div>
                    </div>
                    <Phone className="h-4 w-4 text-[#0F766E] shrink-0" strokeWidth={1.75} />
                  </a>
                  <div className="p-3 rounded-xl bg-[#F8FBFD] border border-[#E8F1F6]">
                    <div className="text-[11px] font-semibold text-[#52637A]">
                      {locale === 'nl' ? 'Bedrijf / Locatie' : 'Company / Location'}
                    </div>
                    <div className="font-semibold text-[#0F172A] mt-0.5 break-words">
                      {activeDetail.companyLocation || '—'}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F8FBFD] border border-[#E8F1F6]">
                    <div className="text-[11px] font-semibold text-[#52637A]">
                      {locale === 'nl' ? 'Machinenummer / serienummer' : 'Machine / serial #'}
                    </div>
                    <div className="font-semibold text-[#0F172A] font-mono mt-0.5 break-words">
                      {activeDetail.machineCode}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F8FBFD] border border-[#E8F1F6]">
                    <div className="text-[11px] font-semibold text-[#52637A]">
                      {locale === 'nl' ? 'Merk & Categorie' : 'Brand & Category'}
                    </div>
                    <div className="font-semibold text-[#0F172A] mt-0.5">
                      {(
                        MACHINE_BRAND_LABELS[activeDetail.machineBrand] ||
                        MACHINE_BRAND_LABELS.still
                      )[locale]}{' '}
                      ·{' '}
                      {(
                        MACHINE_CATEGORY_LABELS[activeDetail.machineCategory] ||
                        MACHINE_CATEGORY_LABELS.forklift
                      )[locale]}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F8FBFD] border border-[#E8F1F6]">
                    <div className="text-[11px] font-semibold text-[#52637A]">
                      {locale === 'nl' ? 'Urenstand' : 'Hour meter'}
                    </div>
                    <div className="font-semibold text-[#0F172A] tabular-nums mt-0.5">
                      {activeDetail.hourMeter !== null
                        ? `${activeDetail.hourMeter.toLocaleString('en-US')} ${
                            locale === 'nl' ? 'u' : 'hrs'
                          }`
                        : '—'}
                    </div>
                  </div>
                  <div className="sm:col-span-2 p-3 rounded-xl bg-[#F8FBFD] border border-[#E8F1F6] flex items-center justify-between gap-2">
                    <div className="text-[11px] font-semibold text-[#52637A]">
                      {locale === 'nl' ? 'Inzetbaarheid' : 'Machine state'}
                    </div>
                    <div
                      className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                        (
                          OPERATIONAL_STATUS_META[activeDetail.operationalStatus] ||
                          OPERATIONAL_STATUS_META.usable
                        ).badgeClass
                      }`}
                    >
                      {(
                        OPERATIONAL_STATUS_META[activeDetail.operationalStatus] ||
                        OPERATIONAL_STATUS_META.usable
                      )[locale]}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="text-xs font-semibold text-[#52637A] mb-1.5">
                    {locale === 'nl' ? 'Omschrijving' : 'Issue description'}
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#F8FBFD] border border-[#E8F1F6] text-xs sm:text-sm text-[#0F172A] leading-relaxed whitespace-pre-wrap break-words">
                    {activeDetail.description ||
                      (locale === 'nl' ? 'Geen tekst opgegeven.' : 'No text provided.')}
                  </div>
                </div>

                {activeDetail.photoUrls.length > 0 && (
                  <div>
                    <div className="text-xs font-semibold text-[#52637A] mb-1.5">
                      {locale === 'nl' ? 'Foto’s' : 'Photos'} ({activeDetail.photoUrls.length})
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {activeDetail.photoUrls.map((url, idx) => (
                        <a
                          key={url}
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group relative rounded-xl overflow-hidden border border-[#D5E2EC] bg-[#0E0F12] h-32 block"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={url}
                            alt={`Submission photo ${idx + 1}`}
                            className="h-full w-full object-cover group-hover:scale-[1.03] transition-transform"
                          />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Sticky Footer */}
              <div className="shrink-0 px-5 py-3.5 bg-[#F8FBFD] border-t border-[#E8F1F6] flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['new', 'in_progress', 'resolved'] as ServiceRequestStatus[]).map((stKey) => {
                    const isCurrent = activeDetail.status === stKey;
                    const meta = STATUS_META[stKey];
                    return (
                      <button
                        key={stKey}
                        type="button"
                        disabled={updatingId === activeDetail.id}
                        onClick={() => void handleStatusChange(activeDetail.id, stKey)}
                        className={`min-h-[34px] px-3 rounded-lg border text-xs font-semibold cursor-pointer transition-all ${
                          isCurrent
                            ? `${meta.badgeClass} ring-1 ring-current`
                            : 'bg-white border-[#D5E2EC] text-[#52637A] hover:text-[#0F172A]'
                        }`}
                      >
                        {meta[locale]}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  disabled={updatingId === activeDetail.id}
                  onClick={() => void handleDeleteRow(activeDetail.id)}
                  className="min-h-[34px] px-3 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>{locale === 'nl' ? 'Verwijderen' : 'Delete'}</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
