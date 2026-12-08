import { useState } from 'react';
import { resolveAsset } from '../api';

interface AvatarProps {
  name: string;
  src?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  isOnline?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'w-7 h-7 text-xs',
  sm: 'w-9 h-9 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-14 h-14 text-base',
  xl: 'w-28 h-28 sm:w-36 sm:h-36 text-3xl',
};

const BG_PALETTE = [
  'bg-[#0866FF]',
  'bg-emerald-600',
  'bg-amber-600',
  'bg-rose-600',
  'bg-sky-700',
  'bg-slate-700',
];

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function getColorClass(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return BG_PALETTE[Math.abs(hash) % BG_PALETTE.length];
}

export function Avatar({
  name,
  src,
  size = 'md',
  isOnline = false,
  className = '',
}: AvatarProps) {
  const [imgError, setImgError] = useState(false);
  const resolvedSrc = resolveAsset(src);
  const showImage = Boolean(resolvedSrc) && !imgError;

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      {showImage ? (
        <img
          src={resolvedSrc}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className={`${SIZE_CLASSES[size]} rounded-full object-cover bg-slate-200 dark:bg-slate-700 select-none`}
        />
      ) : (
        <div
          aria-label={name}
          className={`${SIZE_CLASSES[size]} ${getColorClass(
            name
          )} rounded-full flex items-center justify-center font-semibold text-white select-none`}
        >
          {getInitials(name)}
        </div>
      )}

      {isOnline && (
        <span
          title="Active now"
          className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#242526]"
        />
      )}
    </div>
  );
}
