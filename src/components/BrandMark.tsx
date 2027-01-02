interface BrandMarkProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  glow?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandMarkProps['size']>, string> = {
  xs: 'h-6 w-6 rounded-md',
  sm: 'h-8 w-8 rounded-lg',
  md: 'h-11 w-11 rounded-xl',
  lg: 'h-14 w-14 rounded-2xl',
};

export function BrandMark({ size = 'sm', glow = false, className = '' }: BrandMarkProps) {
  const iconSrc = `${import.meta.env.BASE_URL}brand-icon.png`;

  return (
    <span
      className={`relative inline-flex shrink-0 overflow-hidden bg-[#0B0E13] ring-1 ring-black/10 dark:ring-white/15 ${
        SIZE_CLASSES[size]
      } ${
        glow ? 'shadow-[0_10px_30px_-8px_rgba(79,70,229,0.55)]' : 'shadow-xs'
      } ${className}`}
    >
      <img
        src={iconSrc}
        alt="ENEM Master AI"
        referrerPolicy="no-referrer"
        className="h-full w-full object-cover select-none"
      />
    </span>
  );
}

interface BrandLockupProps {
  size?: 'sm' | 'md';
  subtitle?: string;
}

export function BrandLockup({ size = 'sm', subtitle }: BrandLockupProps) {
  return (
    <span className="inline-flex items-center gap-2.5 min-w-0">
      <BrandMark size={size === 'md' ? 'md' : 'sm'} />
      <span className="flex flex-col leading-none text-left min-w-0">
        <span
          className={`font-display font-bold tracking-tight text-[#18181B] dark:text-[#F4F5F7] whitespace-nowrap ${
            size === 'md' ? 'text-base' : 'text-[15px]'
          }`}
        >
          ENEM Master{' '}
          <span className="text-indigo-600 dark:text-indigo-400">AI</span>
        </span>
        {subtitle && (
          <span className="mt-1 text-[11px] font-medium text-[#78716C] dark:text-[#8E96A8] truncate">
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
}
