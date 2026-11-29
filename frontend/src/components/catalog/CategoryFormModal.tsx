import { X } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { AlertBanner } from '../ui/AlertBanner';
import { catalogApi } from '../../services/catalog.api';
import { getErrorMessage } from '../../services/httpClient';
import { Category } from '../../types/api';

interface CategoryFormModalProps {
  isOpen: boolean;
  editingCategory: Category | null;
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
}

export function CategoryFormModal({
  isOpen,
  editingCategory,
  onClose,
  onSaved,
}: CategoryFormModalProps) {
  const [nombre, setNombre] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setNombre(editingCategory ? editingCategory.nombre : '');
  }, [isOpen, editingCategory]);

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !submitting) {
        e.preventDefault();
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, submitting, onClose]);

  if (!isOpen) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (editingCategory) {
        const updated = await catalogApi.updateCategory(editingCategory.id, nombre.trim());
        await onSaved(`Categoría "${updated.nombre}" actualizada correctamente.`);
      } else {
        const created = await catalogApi.createCategory(nombre.trim());
        await onSaved(`Categoría "${created.nombre}" creada correctamente.`);
      }
      onClose();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="category-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <header className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h2 id="category-modal-title" className="text-sm font-bold text-[#0F172A]">
            {editingCategory ? `Editar Categoría` : 'Nueva Categoría'}
          </h2>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Cerrar modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="flex flex-col">
          <div className="space-y-3 px-5 py-4">
            {error && <AlertBanner type="error" message={error} onClose={() => setError(null)} />}

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Nombre de la categoría *
              </label>
              <input
                type="text"
                autoFocus
                minLength={2}
                maxLength={80}
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej. Papelería y Archivo"
                className="h-10 w-full rounded-lg border border-slate-300 px-3 text-xs text-[#0F172A] placeholder:text-slate-400 focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-[#EEF2FF]"
                required
              />
            </div>
          </div>

          <footer className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting || nombre.trim().length < 2}
              className="rounded-lg bg-[#4F46E5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4338CA] disabled:opacity-50"
            >
              {submitting
                ? 'Guardando...'
                : editingCategory
                  ? 'Guardar Cambios'
                  : 'Crear Categoría'}
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
