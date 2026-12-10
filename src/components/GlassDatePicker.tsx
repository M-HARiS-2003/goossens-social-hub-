'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import type { Locale } from '@/lib/i18n';

interface GlassDatePickerProps {
  value: string; // YYYY-MM-DD
  onChange: (nextDate: string) => void;
  locale: Locale;
  bookedDates?: string[];
  compact?: boolean;
  align?: 'left' | 'right';
  ariaLabel?: string;
}

const MONTHS_SHORT_NL = [
  'jan', 'feb', 'mrt', 'apr', 'mei', 'jun',
  'jul', 'aug', 'sep', 'okt', 'nov', 'dec',
];
const MONTHS_SHORT_EN = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];
const MONTHS_LONG_NL = [
  'januari', 'februari', 'maart', 'april', 'mei', 'juni',
  'juli', 'augustus', 'september', 'oktober', 'november', 'december',
];
const MONTHS_LONG_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function toLocalDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseDateKey(key: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!m) return new Date(2026, 0, 1);
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

export function GlassDatePicker({
  value,
  onChange,
  locale,
  bookedDates = [],
  compact = false,
  align = 'left',
  ariaLabel,
}: GlassDatePickerProps) {
  const [open, setOpen] = useState(false);
  const [todayKey, setTodayKey] = useState('');
  const [tomorrowKey, setTomorrowKey] = useState('');
  const rootRef = useRef<HTMLDivElement | null>(null);
  const bookedSet = useMemo(() => new Set(bookedDates), [bookedDates]);

  useEffect(() => {
    setTodayKey(toLocalDateKey(new Date()));
    setTomorrowKey(toLocalDateKey(new Date(Date.now() + 86400000)));
  }, []);

  const selectedDate = useMemo(() => parseDateKey(value), [value]);
  const [viewMonth, setViewMonth] = useState(
    () => new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1)
  );

  useEffect(() => {
    if (open) {
      setViewMonth(new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1));
    }
  }, [open, selectedDate]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [open]);

  const weekdays =
    locale === 'nl'
      ? ['Zo', 'Ma', 'Di', 'Wo', 'Do', 'Vr', 'Za']
      : ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

  const monthTitle =
    locale === 'nl'
      ? `${MONTHS_LONG_NL[viewMonth.getMonth()]} ${viewMonth.getFullYear()}`
      : `${MONTHS_LONG_EN[viewMonth.getMonth()]} ${viewMonth.getFullYear()}`;

  const displayLabel = !value
    ? '—'
    : locale === 'nl'
    ? `${selectedDate.getDate()} ${MONTHS_SHORT_NL[selectedDate.getMonth()]} ${selectedDate.getFullYear()}`
    : `${MONTHS_SHORT_EN[selectedDate.getMonth()]} ${selectedDate.getDate()}, ${selectedDate.getFullYear()}`;

  const cells = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const list: Array<{ day: number | null; key: string | null }> = [];
    for (let i = 0; i < firstDay; i += 1) {
      list.push({ day: null, key: null });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const k = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      list.push({ day: d, key: k });
    }
    return list;
  }, [viewMonth]);

  return (
    <div ref={rootRef} className="relative inline-block">
      <button
        type="button"
        aria-label={ariaLabel || (locale === 'nl' ? 'Datum kiezen' : 'Pick date')}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`${
          compact ? 'min-h-[34px] px-2.5 text-xs' : 'min-h-[40px] px-3 text-sm'
        } w-full rounded-xl border border-[#D5E2EC] bg-white/90 hover:border-[#0ABAB5]/60 hover:bg-white text-[#0F172A] font-medium inline-flex items-center gap-2 cursor-pointer transition-all active:scale-[0.98] tabular-nums`}
      >
        <Calendar
          className={`${compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} text-[#0891B2] shrink-0`}
          strokeWidth={1.6}
        />
        <span className="truncate">{displayLabel}</span>
      </button>

      {open && (
        <div
          className={`animate-panel-pop absolute bottom-full mb-2 ${
            align === 'right' ? 'right-0' : 'left-0'
          } w-[274px] bg-white/92 backdrop-blur-xl border border-[#D5E2EC] rounded-2xl shadow-[0_22px_48px_-16px_rgba(15,37,64,0.22)] p-3.5 z-50`}
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-xs font-bold text-[#0F172A] capitalize pl-1">
              {monthTitle}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() =>
                  setViewMonth((p) => new Date(p.getFullYear(), p.getMonth() - 1, 1))
                }
                className="h-7 w-7 rounded-lg border border-[#D5E2EC] bg-white hover:bg-[#E8F1F6] flex items-center justify-center text-[#0F172A] cursor-pointer transition-colors"
              >
                <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
              <button
                type="button"
                aria-label="Next month"
                onClick={() =>
                  setViewMonth((p) => new Date(p.getFullYear(), p.getMonth() + 1, 1))
                }
                className="h-7 w-7 rounded-lg border border-[#D5E2EC] bg-white hover:bg-[#E8F1F6] flex items-center justify-center text-[#0F172A] cursor-pointer transition-colors"
              >
                <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 mb-1 text-center">
            {weekdays.map((w) => (
              <div key={w} className="text-[10px] font-semibold text-[#52637A] py-0.5">
                {w}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {cells.map((cell, idx) => {
              if (!cell.day || !cell.key) {
                return <div key={`empty-${idx}`} className="h-8" />;
              }
              const isSelected = cell.key === value;
              const isToday = cell.key === todayKey;
              const isBooked = bookedSet.has(cell.key);

              return (
                <button
                  key={cell.key}
                  type="button"
                  onClick={() => {
                    onChange(cell.key!);
                    setOpen(false);
                  }}
                  className={`relative h-8 w-full rounded-lg text-xs tabular-nums flex flex-col items-center justify-center cursor-pointer transition-all ${
                    isSelected
                      ? 'bg-[#0F172A] text-white font-semibold shadow-[0_4px_12px_-2px_rgba(15,23,42,0.35)]'
                      : isToday
                      ? 'bg-[#E6F7F7] text-[#0F766E] ring-1 ring-[#0ABAB5]/45 font-semibold hover:bg-[#D5F2F2]'
                      : 'text-[#0F172A] hover:bg-[#E8F1F6]'
                  }`}
                >
                  <span>{cell.day}</span>
                  {isBooked && (
                    <span
                      className={`absolute bottom-1 h-1 w-1 rounded-full ${
                        isSelected ? 'bg-white' : 'bg-[#0ABAB5]'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-3 pt-2.5 border-t border-[#D5E2EC] flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                onChange(todayKey);
                setOpen(false);
              }}
              className="flex-1 py-1.5 rounded-lg bg-[#E8F1F6] hover:bg-[#DCEAF2] text-[11px] font-semibold text-[#0F172A] cursor-pointer transition-colors"
            >
              {locale === 'nl' ? 'Vandaag' : 'Today'}
            </button>
            <button
              type="button"
              onClick={() => {
                onChange(tomorrowKey);
                setOpen(false);
              }}
              className="flex-1 py-1.5 rounded-lg bg-[#E6F7F7] hover:bg-[#D4F2F2] border border-[#99E2DF] text-[11px] font-semibold text-[#0F766E] cursor-pointer transition-colors"
            >
              {locale === 'nl' ? 'Morgen' : 'Tomorrow'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
