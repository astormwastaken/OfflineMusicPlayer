import { Disc3, Music2 } from 'lucide-react';
import { useArtworkUrl } from '../hooks/useLibraryHooks';
import { cn } from '../utils';

interface ArtworkImageProps {
  hash?: string | null;
  alt: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'square' | 'disc';
  className?: string;
}

const SIZE_CLASSES = {
  xs: 'w-8 h-8 rounded',
  sm: 'w-10 h-10 rounded-md',
  md: 'w-12 h-12 rounded-lg',
  lg: 'w-16 h-16 rounded-lg',
  xl: 'w-full aspect-square rounded-xl',
};

const ICON_SIZES = {
  xs: 'w-3.5 h-3.5',
  sm: 'w-4 h-4',
  md: 'w-5 h-5',
  lg: 'w-7 h-7',
  xl: 'w-10 h-10',
};

export function ArtworkImage({
  hash,
  alt,
  size = 'sm',
  variant = 'square',
  className,
}: ArtworkImageProps) {
  const url = useArtworkUrl(hash);

  if (url) {
    return (
      <img
        src={url}
        alt={alt}
        loading="lazy"
        decoding="async"
        className={cn(
          'object-cover shrink-0 bg-zinc-800/80 ring-1 ring-white/5',
          SIZE_CLASSES[size],
          className
        )}
      />
    );
  }

  return (
    <div
      className={cn(
        'shrink-0 flex items-center justify-center bg-gradient-to-br from-zinc-800 to-zinc-900 text-zinc-500 ring-1 ring-white/5',
        SIZE_CLASSES[size],
        className
      )}
    >
      {variant === 'disc' ? (
        <Disc3 className={ICON_SIZES[size]} />
      ) : (
        <Music2 className={ICON_SIZES[size]} />
      )}
    </div>
  );
}
