'use client';

import { useId } from 'react';
import type { Platform } from '@/lib/publishers/types';

export function PlatformIcon({
  platform,
  size = 16,
  className = '',
}: {
  platform: Platform | string;
  size?: number;
  className?: string;
}) {
  const rawId = useId();
  const gradId = `ig-grad-${rawId.replace(/:/g, '')}`;
  const key = platform.toLowerCase();

  if (key.includes('linkedin')) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className={className}
      >
        <rect width="24" height="24" rx="5" fill="#0A66C2" />
        <path
          d="M7.5 9.75V17.25M7.5 6.75V6.76M11.25 17.25V9.75M11.25 12.25C11.25 10.65 12.45 9.75 14 9.75C15.55 9.75 16.5 10.75 16.5 12.5V17.25"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (key.includes('facebook')) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className={className}
      >
        <rect width="24" height="24" rx="5" fill="#1877F2" />
        <path
          d="M15.2 12.8L15.6 10.2H13.1V8.5C13.1 7.8 13.4 7.1 14.6 7.1H15.8V4.9C15.8 4.9 14.7 4.7 13.7 4.7C11.6 4.7 10.2 6 10.2 8.2V10.2H8V12.8H10.2V19.3H13.1V12.8H15.2Z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  if (key.includes('instagram')) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className={className}
      >
        <defs>
          <linearGradient id={gradId} x1="2" y1="22" x2="22" y2="2" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F58529" />
            <stop offset="50%" stopColor="#DD2A7B" />
            <stop offset="100%" stopColor="#515BD4" />
          </linearGradient>
        </defs>
        <rect width="24" height="24" rx="5" fill={`url(#${gradId})`} />
        <rect x="6" y="6" width="12" height="12" rx="3.5" stroke="#FFFFFF" strokeWidth="1.8" />
        <circle cx="12" cy="12" r="2.8" stroke="#FFFFFF" strokeWidth="1.8" />
        <circle cx="15.8" cy="8.2" r="0.9" fill="#FFFFFF" />
      </svg>
    );
  }

  return (
    <span className="inline-flex items-center justify-center rounded bg-gray-700 text-white text-[10px] font-bold px-1.5">
      {platform.slice(0, 2).toUpperCase()}
    </span>
  );
}
