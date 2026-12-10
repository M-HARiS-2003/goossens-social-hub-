'use client';

interface GoossensCheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  ariaLabel?: string;
  className?: string;
}

export function GoossensCheckbox({
  checked,
  onChange,
  ariaLabel,
  className = '',
}: GoossensCheckboxProps) {
  return (
    <span className={`relative inline-flex items-center justify-center shrink-0 ${className}`}>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        aria-label={ariaLabel}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className={`h-[18px] w-[18px] rounded-[6px] border inline-flex items-center justify-center transition-all duration-200 peer-focus-visible:ring-2 peer-focus-visible:ring-[#0ABAB5]/40 peer-focus-visible:ring-offset-1 ${
          checked
            ? 'border-[#0ABAB5] bg-[#0ABAB5] shadow-[0_2px_10px_-1px_rgba(10,186,181,0.5)]'
            : 'border-[#CBD5E1] bg-white group-hover:border-[#0ABAB5]/70'
        }`}
      >
        <svg
          viewBox="0 0 12 10"
          fill="none"
          className={`h-2.5 w-3 text-white transition-all duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
            checked ? 'scale-100 opacity-100 animate-check-pop' : 'scale-50 opacity-0'
          }`}
        >
          <path
            d="M1.5 5.2L4.5 8.2L10.5 1.8"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    </span>
  );
}
