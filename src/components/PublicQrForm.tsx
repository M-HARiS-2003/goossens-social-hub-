'use client';

import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Loader2,
  Pencil,
  Phone,
  QrCode,
  Send,
  X,
} from 'lucide-react';
import type { Locale } from '@/lib/i18n';
import type {
  MachineBrand,
  MachineCategory,
  OperationalStatus,
  ServiceRequestItem,
  ServiceRequestType,
} from '@/lib/service-requests/types';

interface PublicQrFormProps {
  initialMachineCode?: string;
}

interface UploadedPhoto {
  id: string;
  filename: string;
  publicUrl: string;
}

const MAX_PHOTOS = 3;

const REQUEST_TYPE_OPTIONS: Array<{
  value: ServiceRequestType;
  nl: string;
  en: string;
  urgent?: boolean;
}> = [
  { value: 'breakdown', nl: 'Storing / Defect', en: 'Breakdown', urgent: true },
  { value: 'maintenance', nl: 'Onderhoud', en: 'Maintenance' },
  { value: 'inspection', nl: 'Keuring', en: 'Inspection' },
  { value: 'part', nl: 'Onderdeel nodig', en: 'Spare part' },
  { value: 'other', nl: 'Andere vraag', en: 'Other' },
];

const MACHINE_CATEGORY_OPTIONS: Array<{
  value: MachineCategory;
  nl: string;
  en: string;
}> = [
  { value: 'forklift', nl: 'Heftruck', en: 'Forklift' },
  { value: 'pallet_truck', nl: 'Transpallet', en: 'Pallet truck' },
  { value: 'stacker', nl: 'Stapelaar', en: 'Stacker' },
  { value: 'reach_truck', nl: 'Reachtruck', en: 'Reach truck' },
  { value: 'tractor', nl: 'Trekker / Picker', en: 'Tractor / Picker' },
  { value: 'charger_other', nl: 'Lader / Andere', en: 'Charger / Other' },
];

const MACHINE_BRAND_OPTIONS: Array<{
  value: MachineBrand;
  nl: string;
  en: string;
}> = [
  { value: 'still', nl: 'Still', en: 'Still' },
  { value: 'ep_equipment', nl: 'EP Equipment', en: 'EP Equipment' },
  { value: 'baoli', nl: 'Baoli', en: 'Baoli' },
  { value: 'other', nl: 'Andere', en: 'Other' },
];

const FORM_COPY = {
  nl: {
    subtitle: 'Snelle storings- en onderhoudsmelding zonder inloggen',
    machineBannerLabel: 'Gescand toestel',
    universalBannerLabel: 'Universele QR-melding',
    universalBannerHint: 'Vul het machinenummer of type op de heftruck in (bv. #3168 of EP F4).',
    editCode: 'Wijzig',
    requestTypeLabel: 'Waarover gaat uw melding?',
    categoryLabel: 'Type machine',
    brandLabel: 'Merk',
    statusLabel: 'Kan de machine nog gebruikt worden?',
    statusStopped: 'Staat stil (dringend)',
    statusUsable: 'Werkt nog beperkt',
    machineCodeLabel: 'Machinenummer / serienummer',
    machineCodePlaceholder: 'Bv. #3168, EP F4 of serienummer',
    companyLabel: 'Bedrijf / Locatie',
    companyPlaceholder: 'Bv. Transport De Smet · Gent',
    hourMeterLabel: 'Urenstand (optioneel)',
    hourMeterPlaceholder: 'Bv. 4250',
    nameLabel: 'Uw naam',
    namePlaceholder: 'Bv. Jan Peeters',
    phoneLabel: 'GSM / Telefoonnummer',
    phonePlaceholder: 'Bv. +32 475 12 34 56',
    descLabel: 'Korte omschrijving van het probleem',
    descPlaceholder: 'Bv. foutcode op scherm, olielek onder mast, batterij laadt niet...',
    photosLabel: 'Foto’s toevoegen (optioneel, max 3)',
    photosHint: 'Tip: neem ook een foto van het typeplaatje of de foutcode',
    uploadingPhoto: 'Foto uploaden...',
    submitBtn: 'Melding versturen',
    submittingBtn: 'Versturen...',
    urgentPrefix: 'Dringende stilstand? Bel direct:',
    successTitle: 'Uw melding is goed ontvangen',
    successSubtitle:
      'Onze werkplaats in Lochristi heeft uw aanvraag geregistreerd en neemt zo snel mogelijk contact met u op.',
    refLabel: 'Referentienummer',
    anotherBtn: 'Nog een melding indienen',
    errMachine: 'Vul een machinenummer of serienummer in (bv. #3168 of EP F4).',
    errCompany: 'Vul de bedrijfsnaam of werklocatie in.',
    errName: 'Vul uw naam in.',
    errPhone: 'Vul uw telefoonnummer in zodat onze technieker kan terugbellen.',
    errDescOrPhoto: 'Geef een korte omschrijving of voeg minstens 1 foto toe.',
  },
  en: {
    subtitle: 'Quick service & breakdown request — no login required',
    machineBannerLabel: 'Scanned machine',
    universalBannerLabel: 'Universal QR request',
    universalBannerHint: 'Enter the machine code or model on the forklift (e.g. #3168 or EP F4).',
    editCode: 'Edit',
    requestTypeLabel: 'What is this request about?',
    categoryLabel: 'Machine type',
    brandLabel: 'Brand',
    statusLabel: 'Can the machine still be used?',
    statusStopped: 'Stopped (urgent)',
    statusUsable: 'Still usable',
    machineCodeLabel: 'Machine / serial number',
    machineCodePlaceholder: 'e.g. #3168, EP F4 or serial #',
    companyLabel: 'Company / Location',
    companyPlaceholder: 'e.g. Logistics BV · Ghent',
    hourMeterLabel: 'Hour meter (optional)',
    hourMeterPlaceholder: 'e.g. 4250',
    nameLabel: 'Your name',
    namePlaceholder: 'e.g. Jan Peeters',
    phoneLabel: 'Phone number',
    phonePlaceholder: 'e.g. +32 475 12 34 56',
    descLabel: 'Issue description',
    descPlaceholder: 'e.g. error code on display, oil leak near mast, battery not charging...',
    photosLabel: 'Optional photos (max 3)',
    photosHint: 'Tip: include a photo of the nameplate or error code',
    uploadingPhoto: 'Uploading photo...',
    submitBtn: 'Submit request',
    submittingBtn: 'Submitting...',
    urgentPrefix: 'Urgent breakdown? Call directly:',
    successTitle: 'Your request has been received',
    successSubtitle:
      'Our workshop in Lochristi has logged your request and will contact you as soon as possible.',
    refLabel: 'Reference number',
    anotherBtn: 'Submit another request',
    errMachine: 'Please enter a machine or serial number (e.g. #3168 or EP F4).',
    errCompany: 'Please enter the company name or warehouse location.',
    errName: 'Please enter your name.',
    errPhone: 'Please enter your phone number so our technician can call back.',
    errDescOrPhoto: 'Please describe the issue or attach at least 1 photo.',
  },
};

async function compressImageForMobile(file: File): Promise<{
  blob: Blob;
  filename: string;
  mimeType: string;
}> {
  const mimeLower = file.type.toLowerCase();
  const isCompressible =
    mimeLower === 'image/jpeg' || mimeLower === 'image/png' || mimeLower === 'image/webp';

  if (!isCompressible || file.size <= 350 * 1024) {
    return {
      blob: file,
      filename: file.name || `photo-${Date.now()}.jpg`,
      mimeType: isCompressible ? mimeLower : 'image/jpeg',
    };
  }

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      try {
        const maxDim = 1600;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve({ blob: file, filename: file.name, mimeType: mimeLower });
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            if (!blob) {
              resolve({ blob: file, filename: file.name, mimeType: mimeLower });
              return;
            }
            const cleanBase = (file.name || 'photo').replace(/\.[^.]+$/, '');
            resolve({
              blob,
              filename: `${cleanBase}.jpg`,
              mimeType: 'image/jpeg',
            });
          },
          'image/jpeg',
          0.82
        );
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve({ blob: file, filename: file.name, mimeType: mimeLower });
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve({ blob: file, filename: file.name, mimeType: mimeLower || 'image/jpeg' });
    };
    img.src = objectUrl;
  });
}

export function PublicQrForm({ initialMachineCode = '' }: PublicQrFormProps) {
  const normalizedInitial = initialMachineCode.trim().toUpperCase();
  const [locale, setLocale] = useState<Locale>('nl');
  const [requestType, setRequestType] = useState<ServiceRequestType>('breakdown');
  const [machineCategory, setMachineCategory] = useState<MachineCategory>('forklift');
  const [machineBrand, setMachineBrand] = useState<MachineBrand>('still');
  const [operationalStatus, setOperationalStatus] = useState<OperationalStatus>('usable');
  const [machineCode, setMachineCode] = useState(normalizedInitial);
  const [editingCode, setEditingCode] = useState(!normalizedInitial);
  const [companyLocation, setCompanyLocation] = useState('');
  const [hourMeter, setHourMeter] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [description, setDescription] = useState('');
  const [photos, setPhotos] = useState<UploadedPhoto[]>([]);
  const [websiteHoneypot, setWebsiteHoneypot] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedItem, setSubmittedItem] = useState<ServiceRequestItem | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const t = FORM_COPY[locale];

  useEffect(() => {
    document.documentElement.lang = locale === 'nl' ? 'nl-BE' : 'en';
  }, [locale]);

  async function handlePhotosSelected(files: FileList | null) {
    if (!files || files.length === 0) return;
    setErrorMsg(null);

    const remaining = MAX_PHOTOS - photos.length;
    if (remaining <= 0) return;
    const batch = Array.from(files).slice(0, remaining);

    setUploadingPhoto(true);
    try {
      for (const rawFile of batch) {
        if (!rawFile.type.startsWith('image/')) {
          setErrorMsg(
            locale === 'nl'
              ? 'Alleen afbeeldingen (JPG, PNG, WEBP) zijn toegestaan.'
              : 'Only image files (JPG, PNG, WEBP) are allowed.'
          );
          continue;
        }

        const prepared = await compressImageForMobile(rawFile);
        const presignRes = await fetch('/api/service-requests/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            filename: prepared.filename,
            mimeType: prepared.mimeType,
            fileSizeBytes: prepared.blob.size,
          }),
        });

        const presignData = (await presignRes.json().catch(() => ({}))) as {
          signedUrl?: string;
          publicUrl?: string;
          error?: string;
        };

        if (!presignRes.ok || !presignData.signedUrl || !presignData.publicUrl) {
          throw new Error(presignData.error || 'Photo upload setup failed.');
        }

        const putRes = await fetch(presignData.signedUrl, {
          method: 'PUT',
          headers: {
            'Content-Type': prepared.mimeType,
            'x-upsert': 'false',
          },
          body: prepared.blob,
        });

        if (!putRes.ok) {
          throw new Error(`Photo upload failed (HTTP ${putRes.status}).`);
        }

        setPhotos((prev) => [
          ...prev,
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            filename: prepared.filename,
            publicUrl: presignData.publicUrl!,
          },
        ]);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : locale === 'nl'
          ? 'Foto uploaden mislukt.'
          : 'Failed to upload photo.'
      );
    } finally {
      setUploadingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    const code = machineCode.trim().toUpperCase();
    const company = companyLocation.trim();
    const name = contactName.trim();
    const phone = contactPhone.trim();
    const desc = description.trim();
    const rawHours = hourMeter.trim();
    const parsedHour = rawHours === '' ? null : Number(rawHours);

    if (!code) {
      setErrorMsg(t.errMachine);
      return;
    }
    if (!company) {
      setErrorMsg(t.errCompany);
      return;
    }
    if (parsedHour !== null && (!Number.isFinite(parsedHour) || parsedHour < 0)) {
      setErrorMsg(
        locale === 'nl'
          ? 'Vul een geldige urenstand in.'
          : 'Please enter a valid hour meter number.'
      );
      return;
    }
    if (!name) {
      setErrorMsg(t.errName);
      return;
    }
    if (!phone) {
      setErrorMsg(t.errPhone);
      return;
    }
    if (!desc && photos.length === 0) {
      setErrorMsg(t.errDescOrPhoto);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/service-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          machineCode: code,
          machineCategory,
          machineBrand,
          operationalStatus: requestType === 'breakdown' ? operationalStatus : 'usable',
          requestType,
          companyLocation: company,
          hourMeter: parsedHour !== null ? Math.round(parsedHour) : null,
          contactName: name,
          contactPhone: phone,
          description: desc,
          photoUrls: photos.map((p) => p.publicUrl),
          website: websiteHoneypot,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        item?: ServiceRequestItem;
        error?: string;
      };

      if (!res.ok || !data.item) {
        throw new Error(data.error || 'Submission failed.');
      }

      setSubmittedItem(data.item);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : locale === 'nl'
          ? 'Versturen mislukt. Probeer opnieuw.'
          : 'Submission failed. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handleReset() {
    setSubmittedItem(null);
    setRequestType('breakdown');
    setMachineCategory('forklift');
    setMachineBrand('still');
    setOperationalStatus('usable');
    setCompanyLocation('');
    setHourMeter('');
    setContactName('');
    setContactPhone('');
    setDescription('');
    setPhotos([]);
    setErrorMsg(null);
    setMachineCode(normalizedInitial);
    setEditingCode(!normalizedInitial);
  }

  const submittedTypeLabel = submittedItem
    ? REQUEST_TYPE_OPTIONS.find((opt) => opt.value === submittedItem.requestType)?.[locale] ||
      submittedItem.requestType
    : '';
  const submittedCategoryLabel = submittedItem
    ? MACHINE_CATEGORY_OPTIONS.find((opt) => opt.value === submittedItem.machineCategory)?.[locale] ||
      submittedItem.machineCategory
    : '';
  const submittedBrandLabel = submittedItem
    ? MACHINE_BRAND_OPTIONS.find((opt) => opt.value === submittedItem.machineBrand)?.[locale] ||
      submittedItem.machineBrand
    : '';

  return (
    <div className="min-h-screen flex flex-col text-[#0F172A]">
      {/* Sticky Dark Graphite Top Header matching SocialHubApp */}
      <header className="sticky top-0 z-20 bg-[#0E0F12] text-white border-b border-[#1F222A] px-4 py-3">
        <div className="max-w-lg mx-auto flex items-center justify-between gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/goossens-logo-white.png"
            alt="Goossens Heftrucks"
            className="h-7 w-auto object-contain"
          />

          <div
            translate="no"
            className="inline-flex rounded-lg bg-[#15171E] p-0.5 border border-[#262A36] shrink-0"
          >
            <button
              type="button"
              onClick={() => setLocale('nl')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                locale === 'nl' ? 'bg-[#D94E00] text-white' : 'text-gray-400 hover:text-white'
              }`}
            >
              NL
            </button>
            <button
              type="button"
              onClick={() => setLocale('en')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                locale === 'en' ? 'bg-[#D94E00] text-white' : 'text-gray-400 hover:text-white'
              }`}
            >
              EN
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-lg mx-auto px-4 py-6 pb-10 space-y-4">
        {submittedItem ? (
          <div className="animate-view-enter card-calm-static rounded-2xl p-6 text-center space-y-5">
            <div className="mx-auto h-14 w-14 rounded-2xl bg-[#E6F7F7] border border-[#99E2DF] text-[#0F766E] flex items-center justify-center">
              <CheckCircle2 className="h-7 w-7 animate-check-pop" strokeWidth={1.85} />
            </div>

            <div className="space-y-1.5">
              <h1 className="text-xl font-bold tracking-tight text-[#0F172A]">
                {t.successTitle}
              </h1>
              <p className="text-sm text-[#52637A] leading-relaxed">{t.successSubtitle}</p>
            </div>

            <div className="inline-flex flex-col items-center gap-1 px-5 py-3 rounded-2xl bg-[#EFF6FA] border border-[#D5E2EC]">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#52637A]">
                {t.refLabel}
              </span>
              <span className="text-lg font-bold text-[#0F172A] font-mono tracking-tight">
                #{submittedItem.referenceNo}
              </span>
            </div>

            <div className="text-left rounded-xl bg-white border border-[#D5E2EC] p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#52637A]">{t.requestTypeLabel}</span>
                <span
                  className={`font-semibold px-2 py-0.5 rounded-md border ${
                    submittedItem.requestType === 'breakdown'
                      ? 'bg-red-50 text-red-700 border-red-200'
                      : 'bg-[#E6F7F7] text-[#0F766E] border-[#99E2DF]'
                  }`}
                >
                  {submittedTypeLabel}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#52637A]">{t.machineCodeLabel}</span>
                <span className="font-bold text-[#0F172A] px-2 py-0.5 rounded-md bg-[#E6F7F7] border border-[#99E2DF]">
                  {submittedItem.machineCode}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#52637A]">{t.categoryLabel}</span>
                <span className="font-semibold text-[#0F172A]">
                  {submittedBrandLabel} · {submittedCategoryLabel}
                </span>
              </div>
              {submittedItem.requestType === 'breakdown' && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#52637A]">Status</span>
                  <span
                    className={`font-semibold px-2 py-0.5 rounded-md border ${
                      submittedItem.operationalStatus === 'stopped'
                        ? 'bg-red-50 text-red-700 border-red-200'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    }`}
                  >
                    {submittedItem.operationalStatus === 'stopped'
                      ? t.statusStopped
                      : t.statusUsable}
                  </span>
                </div>
              )}
              {submittedItem.companyLocation && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#52637A]">{t.companyLabel}</span>
                  <span className="font-semibold text-[#0F172A] text-right">
                    {submittedItem.companyLocation}
                  </span>
                </div>
              )}
              {submittedItem.hourMeter !== null && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#52637A]">
                    {locale === 'nl' ? 'Urenstand' : 'Hour meter'}
                  </span>
                  <span className="font-semibold text-[#0F172A] tabular-nums">
                    {submittedItem.hourMeter.toLocaleString('en-US')}{' '}
                    {locale === 'nl' ? 'u' : 'hrs'}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#52637A]">{t.nameLabel}</span>
                <span className="font-semibold text-[#0F172A]">{submittedItem.contactName}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#52637A]">{t.phoneLabel}</span>
                <span className="font-semibold text-[#0F172A] tabular-nums">
                  {submittedItem.contactPhone}
                </span>
              </div>
              {submittedItem.description && (
                <div className="pt-2 border-t border-[#E8F1F6]">
                  <div className="text-[#52637A] mb-1">{t.descLabel}</div>
                  <p className="text-[#0F172A] leading-relaxed whitespace-pre-wrap">
                    {submittedItem.description}
                  </p>
                </div>
              )}
              {submittedItem.photoUrls.length > 0 && (
                <div className="pt-2 border-t border-[#E8F1F6] grid grid-cols-3 gap-2">
                  {submittedItem.photoUrls.map((url, idx) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={url}
                      src={url}
                      alt={`Photo ${idx + 1}`}
                      className="h-20 w-full object-cover rounded-lg border border-[#D5E2EC]"
                    />
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleReset}
              className="w-full min-h-[44px] rounded-xl border border-[#D5E2EC] bg-white hover:bg-[#E8F1F6] text-sm font-semibold text-[#0F172A] cursor-pointer transition-colors"
            >
              {t.anotherBtn}
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            {/* Machine Code Banner Card (only when pre-filled via /m/[code]) */}
            {normalizedInitial && (
              <div className="animate-view-enter card-calm-static rounded-2xl p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="h-11 w-11 rounded-xl bg-[#E6F7F7] border border-[#99E2DF] text-[#0F766E] flex items-center justify-center shrink-0">
                    <QrCode className="h-5 w-5" strokeWidth={1.75} />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#52637A]">
                      {t.machineBannerLabel}
                    </div>
                    <div className="text-lg font-bold tracking-tight text-[#0F172A] truncate">
                      {machineCode || normalizedInitial}
                    </div>
                  </div>
                </div>

                {!editingCode && (
                  <button
                    type="button"
                    onClick={() => setEditingCode(true)}
                    className="min-h-[34px] px-2.5 rounded-lg border border-[#D5E2EC] bg-white hover:bg-[#E8F1F6] text-xs font-semibold text-[#52637A] inline-flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
                  >
                    <Pencil className="h-3 w-3" strokeWidth={1.75} />
                    <span>{t.editCode}</span>
                  </button>
                )}
              </div>
            )}

            {/* Form Card */}
            <div className="card-calm-static rounded-2xl p-5 sm:p-6 space-y-4">
              <div>
                <h1 className="text-lg font-bold tracking-tight text-[#0F172A]">
                  {locale === 'nl' ? 'Service & Storing Melden' : 'Report Service / Issue'}
                </h1>
                <p className="text-xs text-[#52637A] mt-0.5">{t.subtitle}</p>
              </div>

              {/* Hidden spam trap */}
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                value={websiteHoneypot}
                onChange={(e) => setWebsiteHoneypot(e.target.value)}
                className="hidden"
              />

              {/* 1-Tap Request Type Selector */}
              <div>
                <span className="block text-xs font-semibold text-[#52637A] mb-2">
                  {t.requestTypeLabel} <span className="text-[#D94E00]">*</span>
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {REQUEST_TYPE_OPTIONS.map((opt) => {
                    const active = requestType === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setRequestType(opt.value)}
                        className={`min-h-[42px] px-3 rounded-xl border text-xs font-semibold text-center cursor-pointer transition-all active:scale-[0.98] ${
                          active
                            ? opt.urgent
                              ? 'bg-red-50 border-red-300 text-red-700 ring-1 ring-red-300 shadow-2xs'
                              : 'bg-[#E6F7F7] border-[#0ABAB5] text-[#0F172A] ring-1 ring-[#0ABAB5]/40 shadow-2xs'
                            : 'bg-white border-[#D5E2EC] text-[#52637A] hover:border-[#94A3B8] hover:text-[#0F172A]'
                        }`}
                      >
                        {opt[locale]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Machine Category & Brand 1-Tap Chips */}
              <div className="grid grid-cols-1 gap-3.5">
                <div>
                  <span className="block text-xs font-semibold text-[#52637A] mb-2">
                    {t.categoryLabel}
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {MACHINE_CATEGORY_OPTIONS.map((opt) => {
                      const active = machineCategory === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setMachineCategory(opt.value)}
                          className={`min-h-[38px] px-2.5 rounded-xl border text-xs font-semibold text-center cursor-pointer transition-all active:scale-[0.98] ${
                            active
                              ? 'bg-[#E6F7F7] border-[#0ABAB5] text-[#0F172A] ring-1 ring-[#0ABAB5]/40 shadow-2xs'
                              : 'bg-white border-[#D5E2EC] text-[#52637A] hover:border-[#94A3B8] hover:text-[#0F172A]'
                          }`}
                        >
                          {opt[locale]}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-[#52637A] mb-2">
                    {t.brandLabel}
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {MACHINE_BRAND_OPTIONS.map((opt) => {
                      const active = machineBrand === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setMachineBrand(opt.value)}
                          className={`min-h-[38px] px-2.5 rounded-xl border text-xs font-semibold text-center cursor-pointer transition-all active:scale-[0.98] ${
                            active
                              ? 'bg-[#E6F7F7] border-[#0ABAB5] text-[#0F172A] ring-1 ring-[#0ABAB5]/40 shadow-2xs'
                              : 'bg-white border-[#D5E2EC] text-[#52637A] hover:border-[#94A3B8] hover:text-[#0F172A]'
                          }`}
                        >
                          {opt[locale]}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {requestType === 'breakdown' && (
                  <div>
                    <span className="block text-xs font-semibold text-[#52637A] mb-2">
                      {t.statusLabel}
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setOperationalStatus('stopped')}
                        className={`min-h-[42px] px-3 rounded-xl border text-xs font-semibold text-center cursor-pointer transition-all active:scale-[0.98] ${
                          operationalStatus === 'stopped'
                            ? 'bg-red-50 border-red-300 text-red-700 ring-1 ring-red-300 shadow-2xs'
                            : 'bg-white border-[#D5E2EC] text-[#52637A] hover:border-[#94A3B8] hover:text-[#0F172A]'
                        }`}
                      >
                        {t.statusStopped}
                      </button>
                      <button
                        type="button"
                        onClick={() => setOperationalStatus('usable')}
                        className={`min-h-[42px] px-3 rounded-xl border text-xs font-semibold text-center cursor-pointer transition-all active:scale-[0.98] ${
                          operationalStatus === 'usable'
                            ? 'bg-[#E6F7F7] border-[#0ABAB5] text-[#0F172A] ring-1 ring-[#0ABAB5]/40 shadow-2xs'
                            : 'bg-white border-[#D5E2EC] text-[#52637A] hover:border-[#94A3B8] hover:text-[#0F172A]'
                        }`}
                      >
                        {t.statusUsable}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {editingCode && (
                <div>
                  <label
                    htmlFor="qr-machine-code"
                    className="block text-xs font-semibold text-[#52637A] mb-1.5"
                  >
                    {t.machineCodeLabel} <span className="text-[#D94E00]">*</span>
                  </label>
                  <input
                    id="qr-machine-code"
                    type="text"
                    required
                    value={machineCode}
                    onChange={(e) => setMachineCode(e.target.value.toUpperCase())}
                    placeholder={t.machineCodePlaceholder}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D5E2EC] bg-white text-sm font-semibold text-[#0F172A] uppercase tracking-wide"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,0.8fr)] gap-3">
                <div>
                  <label
                    htmlFor="qr-company-location"
                    className="block text-xs font-semibold text-[#52637A] mb-1.5"
                  >
                    {t.companyLabel} <span className="text-[#D94E00]">*</span>
                  </label>
                  <input
                    id="qr-company-location"
                    type="text"
                    required
                    value={companyLocation}
                    onChange={(e) => setCompanyLocation(e.target.value)}
                    placeholder={t.companyPlaceholder}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D5E2EC] bg-white text-sm text-[#0F172A]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="qr-hour-meter"
                    className="block text-xs font-semibold text-[#52637A] mb-1.5"
                  >
                    {t.hourMeterLabel}
                  </label>
                  <input
                    id="qr-hour-meter"
                    type="number"
                    min={0}
                    inputMode="numeric"
                    value={hourMeter}
                    onChange={(e) => setHourMeter(e.target.value)}
                    placeholder={t.hourMeterPlaceholder}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D5E2EC] bg-white text-sm text-[#0F172A] tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="qr-contact-name"
                    className="block text-xs font-semibold text-[#52637A] mb-1.5"
                  >
                    {t.nameLabel} <span className="text-[#D94E00]">*</span>
                  </label>
                  <input
                    id="qr-contact-name"
                    type="text"
                    required
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder={t.namePlaceholder}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D5E2EC] bg-white text-sm text-[#0F172A]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="qr-contact-phone"
                    className="block text-xs font-semibold text-[#52637A] mb-1.5"
                  >
                    {t.phoneLabel} <span className="text-[#D94E00]">*</span>
                  </label>
                  <input
                    id="qr-contact-phone"
                    type="tel"
                    required
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder={t.phonePlaceholder}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D5E2EC] bg-white text-sm text-[#0F172A] tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="qr-description"
                  className="block text-xs font-semibold text-[#52637A] mb-1.5"
                >
                  {t.descLabel}
                </label>
                <textarea
                  id="qr-description"
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={t.descPlaceholder}
                  className="w-full p-3.5 rounded-xl border border-[#D5E2EC] bg-white text-sm text-[#0F172A] leading-relaxed"
                />
              </div>

              {/* Optional Photos (Max 3) */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-xs font-semibold text-[#52637A]">{t.photosLabel}</span>
                  <span className="text-[11px] font-medium text-[#52637A] tabular-nums">
                    {photos.length}/{MAX_PHOTOS}
                  </span>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => void handlePhotosSelected(e.target.files)}
                />

                {photos.length > 0 && (
                  <div className="grid grid-cols-3 gap-2.5 mb-2.5">
                    {photos.map((photo, idx) => (
                      <div
                        key={photo.id}
                        className="relative rounded-xl overflow-hidden border border-[#D5E2EC] bg-[#0E0F12] h-24"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={photo.publicUrl}
                          alt={photo.filename || `Photo ${idx + 1}`}
                          className="h-full w-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setPhotos((prev) => prev.filter((p) => p.id !== photo.id))
                          }
                          aria-label="Remove photo"
                          className="absolute top-1.5 right-1.5 h-6 w-6 rounded-full bg-black/75 text-white flex items-center justify-center hover:bg-red-600 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" strokeWidth={1.75} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {photos.length < MAX_PHOTOS && (
                  <button
                    type="button"
                    disabled={uploadingPhoto}
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full rounded-xl border border-dashed border-[#C4D5E2] bg-[#EFF6FA]/80 hover:bg-[#E6F7F7]/80 hover:border-[#0ABAB5]/65 px-4 py-3.5 flex items-center gap-3 text-left cursor-pointer transition-colors disabled:opacity-65"
                  >
                    <span className="h-9 w-9 rounded-xl bg-white border border-[#D5E2EC] text-[#0891B2] flex items-center justify-center shrink-0">
                      {uploadingPhoto ? (
                        <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} />
                      ) : (
                        <Camera className="h-4 w-4" strokeWidth={1.75} />
                      )}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs font-semibold text-[#0F172A]">
                        {uploadingPhoto
                          ? t.uploadingPhoto
                          : locale === 'nl'
                          ? 'Foto toevoegen'
                          : 'Add photo'}
                      </span>
                      <span className="block text-[11px] text-[#52637A] truncate">
                        {t.photosHint}
                      </span>
                    </span>
                  </button>
                )}
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700 flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={1.75} />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || uploadingPhoto}
                className="w-full min-h-[46px] rounded-xl bg-[#D94E00] hover:bg-[#BF4300] hover:shadow-[0_8px_20px_-6px_rgba(217,78,0,0.45)] text-white text-sm font-semibold shadow-xs inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-65 transition-all active:scale-[0.98]"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} />
                ) : (
                  <Send className="h-4 w-4" strokeWidth={1.75} />
                )}
                <span>{submitting ? t.submittingBtn : t.submitBtn}</span>
              </button>
            </div>
          </form>
        )}

        {/* Emergency Direct Call Footer Strip */}
        <a
          href="tel:+3293563969"
          className="card-calm rounded-2xl px-4 py-3 flex items-center justify-center gap-2 text-xs font-semibold text-[#0F172A] hover:border-[#0ABAB5]/60 transition-colors"
        >
          <Phone className="h-3.5 w-3.5 text-[#D94E00] shrink-0" strokeWidth={1.85} />
          <span>{t.urgentPrefix}</span>
          <span className="font-bold text-[#D94E00] tabular-nums">09 356 39 69</span>
        </a>
      </main>
    </div>
  );
}
