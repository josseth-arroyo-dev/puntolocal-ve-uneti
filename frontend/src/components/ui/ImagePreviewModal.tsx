import { X } from 'lucide-react';
import { useEffect } from 'react';

interface ImagePreviewModalProps {
  isOpen: boolean;
  src: string;
  title: string;
  sku?: string;
  onClose: () => void;
}

export function ImagePreviewModal({
  isOpen,
  src,
  title,
  sku,
  onClose,
}: ImagePreviewModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Vista ampliada de ${title}`}
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-5 py-3">
          <div className="min-w-0">
            {sku && (
              <div className="font-mono text-[11px] font-semibold uppercase text-[#4338CA]">
                {sku}
              </div>
            )}
            <h3 className="truncate text-sm font-bold text-[#0F172A]">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar vista previa"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 items-center justify-center bg-slate-100 p-4">
          <img
            src={src}
            alt={title}
            className="max-h-[72vh] max-w-full rounded-lg object-contain shadow-sm"
          />
        </div>
      </div>
    </div>
  );
}
