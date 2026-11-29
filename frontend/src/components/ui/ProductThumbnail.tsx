import { Package } from 'lucide-react';
import { MouseEvent, useState } from 'react';
import { resolveAssetUrl } from '../../services/httpClient';
import { ImagePreviewModal } from './ImagePreviewModal';

interface ProductThumbnailProps {
  src: string | null | undefined;
  alt: string;
  sku?: string;
  size?: 'sm' | 'md' | 'lg';
  previewable?: boolean;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', { box: string; icon: string }> = {
  sm: { box: 'h-10 w-10 rounded-lg', icon: 'h-4 w-4' },
  md: { box: 'h-14 w-14 rounded-lg', icon: 'h-5 w-5' },
  lg: { box: 'h-44 w-full rounded-xl', icon: 'h-10 w-10' },
};

export function ProductThumbnail({
  src,
  alt,
  sku,
  size = 'sm',
  previewable = true,
}: ProductThumbnailProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const resolved = resolveAssetUrl(src);
  const showImage = Boolean(resolved) && failedSrc !== resolved;
  const dims = SIZE_CLASSES[size];

  function handleOpenPreview(e: MouseEvent) {
    e.stopPropagation();
    if (previewable && showImage) {
      setPreviewOpen(true);
    }
  }

  if (showImage && resolved) {
    return (
      <>
        <button
          type="button"
          onClick={handleOpenPreview}
          disabled={!previewable}
          title={previewable ? 'Ver imagen' : undefined}
          className={`block shrink-0 overflow-hidden border border-slate-200 bg-slate-100 p-0 transition ${dims.box} ${
            previewable ? 'cursor-zoom-in hover:border-[#4F46E5] hover:ring-2 hover:ring-[#EEF2FF]' : 'cursor-default'
          }`}
        >
          <img
            src={resolved}
            alt={alt}
            loading="lazy"
            onError={() => setFailedSrc(resolved)}
            className="h-full w-full object-cover"
          />
        </button>

        {previewable && (
          <ImagePreviewModal
            isOpen={previewOpen}
            src={resolved}
            title={alt}
            sku={sku}
            onClose={() => setPreviewOpen(false)}
          />
        )}
      </>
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
