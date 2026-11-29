import { Package } from 'lucide-react';
import { useState } from 'react';
import { resolveAssetUrl } from '../../services/httpClient';

interface ProductThumbnailProps {
  src: string | null | undefined;
  alt: string;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', { box: string; icon: string }> = {
  sm: { box: 'h-10 w-10 rounded-lg', icon: 'h-4 w-4' },
  md: { box: 'h-14 w-14 rounded-lg', icon: 'h-5 w-5' },
  lg: { box: 'h-44 w-full rounded-xl', icon: 'h-10 w-10' },
};

export function ProductThumbnail({ src, alt, size = 'sm' }: ProductThumbnailProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const resolved = resolveAssetUrl(src);
  const showImage = Boolean(resolved) && failedSrc !== resolved;
  const dims = SIZE_CLASSES[size];

  if (showImage && resolved) {
    return (
      <div
        className={`shrink-0 overflow-hidden border border-slate-200 bg-slate-100 ${dims.box}`}
      >
        <img
          src={resolved}
          alt={alt}
          loading="lazy"
          onError={() => setFailedSrc(resolved)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`flex shrink-0 items-center justify-center border border-slate-200 bg-slate-100 text-slate-400 ${dims.box}`}
      aria-label="Sin imagen del producto"
    >
      <Package className={dims.icon} />
    </div>
  );
}
