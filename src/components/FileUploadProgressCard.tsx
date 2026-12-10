'use client';

import { AlertCircle, CheckCircle2, FileText, Film, Image as ImageIcon, Loader2 } from 'lucide-react';
import type { Locale } from '@/lib/i18n';

export interface ActiveUploadState {
  filename: string;
  sizeLabel: string;
  progress: number;
  status: 'uploading' | 'done' | 'error';
  fileKind: 'image' | 'video' | 'document';
}

interface FileUploadProgressCardProps {
  upload: ActiveUploadState;
  locale: Locale;
  compact?: boolean;
}

export function FileUploadProgressCard({
  upload,
  locale,
  compact = false,
}: FileUploadProgressCardProps) {
  const isDone = upload.status === 'done';
  const isError = upload.status === 'error';

  const KindIcon =
    upload.fileKind === 'document'
      ? FileText
      : upload.fileKind === 'video'
      ? Film
      : ImageIcon;

  const statusText = isDone
    ? locale === 'nl'
      ? 'Voltooid'
      : 'Complete'
    : isError
    ? locale === 'nl'
      ? 'Mislukt'
      : 'Failed'
    : locale === 'nl'
    ? 'Uploaden...'
    : 'Uploading...';

  return (
    <div
      className={`animate-panel-pop w-full rounded-2xl border backdrop-blur-md shadow-xs transition-colors ${
        compact ? 'p-3' : 'p-4'
      } ${
        isError
          ? 'border-red-200 bg-red-50/90'
          : isDone
          ? 'border-[#99E2DF] bg-[#E6F7F7]/85'
          : 'border-[#D5E2EC] bg-white/95'
      }`}
    >
      <div className="flex items-center gap-3">
        <div
          className={`relative h-10 w-10 rounded-xl border flex items-center justify-center shrink-0 transition-colors ${
            isError
              ? 'border-red-200 bg-white text-red-600'
              : isDone
              ? 'border-[#99E2DF] bg-white text-[#0F766E]'
              : 'border-[#D5E2EC] bg-[#EFF6FA] text-[#0891B2]'
          }`}
        >
          {isDone ? (
            <CheckCircle2 className="h-5 w-5 animate-check-pop" strokeWidth={1.85} />
          ) : isError ? (
            <AlertCircle className="h-5 w-5" strokeWidth={1.85} />
          ) : (
            <>
              <KindIcon className="h-4 w-4" strokeWidth={1.75} />
              <Loader2
                className="h-7 w-7 absolute text-[#0ABAB5]/45 animate-spin"
                strokeWidth={1.5}
              />
            </>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs sm:text-sm font-semibold text-[#0F172A] truncate">
              {upload.filename}
            </span>
            <span
              className={`text-xs font-bold tabular-nums shrink-0 ${
                isError
                  ? 'text-red-700'
                  : isDone
                  ? 'text-[#0F766E]'
                  : 'text-[#0891B2]'
              }`}
            >
              {isError ? '!' : `${Math.round(upload.progress)}%`}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 text-[11px] text-[#52637A] mt-0.5">
            <span className="truncate">{upload.sizeLabel}</span>
            <span className="font-medium shrink-0">{statusText}</span>
          </div>
        </div>
      </div>

      <div className="mt-3 h-2 w-full rounded-full bg-[#E8F1F6] overflow-hidden">
        <div
          className={`relative h-full rounded-full transition-[width] duration-200 ease-out overflow-hidden ${
            isError
              ? 'bg-red-500'
              : isDone
              ? 'bg-[#0F766E]'
              : 'bg-gradient-to-r from-[#0ABAB5] to-[#0284C7]'
          }`}
          style={{ width: `${isDone ? 100 : Math.max(6, upload.progress)}%` }}
        >
          {upload.status === 'uploading' && (
            <span className="absolute inset-0 w-1/2 bg-white/35 animate-upload-shimmer" />
          )}
        </div>
      </div>
    </div>
  );
}
