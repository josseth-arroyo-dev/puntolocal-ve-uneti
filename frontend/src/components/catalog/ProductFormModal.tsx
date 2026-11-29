import { ImagePlus, Trash2, X } from 'lucide-react';
import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { AlertBanner } from '../ui/AlertBanner';
import { ProductThumbnail } from '../ui/ProductThumbnail';
import { SearchableOption, SearchableSelect } from '../ui/SearchableSelect';
import { catalogApi } from '../../services/catalog.api';
import { getErrorMessage } from '../../services/httpClient';
import { Category, PriceType, Product } from '../../types/api';
import { formatBs, formatRate, formatUsd, round2 } from '../../utils/format';

interface ProductFormState {
  sku: string;
  nombre: string;
  descripcion: string;
  category_id: string;
  tipo_precio: PriceType;
  precio_usd: string;
  precio_fijo_bs: string;
  costo_usd: string;
  stock_actual: string;
  stock_minimo: string;
}

const EMPTY_FORM: ProductFormState = {
  sku: '',
  nombre: '',
  descripcion: '',
  category_id: '',
  tipo_precio: 'BCV',
  precio_usd: '',
  precio_fijo_bs: '',
  costo_usd: '0',
  stock_actual: '0',
  stock_minimo: '5',
};

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_IMAGE_SIZE_BYTES = 2 * 1024 * 1024;

interface ProductFormModalProps {
  isOpen: boolean;
  editingProduct: Product | null;
  categories: Category[];
  tasaBcv: number;
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
}

export function ProductFormModal({
  isOpen,
  editingProduct,
  categories,
  tasaBcv,
  onClose,
  onSaved,
}: ProductFormModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [selectedImageFile, setSelectedImageFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [existingImageUrl, setExistingImageUrl] = useState<string | null>(null);
  const [removingImage, setRemovingImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeCategoryOptions: SearchableOption[] = useMemo(
    () =>
      categories
        .filter((c) => c.activo || (editingProduct && c.id === editingProduct.category_id))
        .map((c) => ({
          value: String(c.id),
          label: c.nombre,
          subtitle: c.activo ? `${c.total_productos} productos` : 'Categoría inactiva',
        })),
    [categories, editingProduct],
  );

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setSelectedImageFile(null);
    setImagePreviewUrl((prev) => {
      if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
      return null;
    });
    if (fileInputRef.current) fileInputRef.current.value = '';

    if (editingProduct) {
      setExistingImageUrl(editingProduct.imagen_url);
      setForm({
        sku: editingProduct.sku,
        nombre: editingProduct.nombre,
        descripcion: editingProduct.descripcion ?? '',
        category_id: String(editingProduct.category_id),
        tipo_precio: editingProduct.tipo_precio,
        precio_usd: editingProduct.precio_usd !== null ? String(editingProduct.precio_usd) : '',
        precio_fijo_bs:
          editingProduct.precio_fijo_bs !== null ? String(editingProduct.precio_fijo_bs) : '',
        costo_usd: String(editingProduct.costo_usd),
        stock_actual: String(editingProduct.stock_actual),
        stock_minimo: String(editingProduct.stock_minimo),
      });
    } else {
      setExistingImageUrl(null);
      const firstActive = categories.find((c) => c.activo);
      setForm({
        ...EMPTY_FORM,
        category_id: firstActive ? String(firstActive.id) : '',
      });
    }
  }, [isOpen, editingProduct, categories]);

  useEffect(() => {
    return () => {
      if (imagePreviewUrl && imagePreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(imagePreviewUrl);
      }
    };
  }, [imagePreviewUrl]);

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !saving) {
        e.preventDefault();
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, saving, onClose]);

  const livePricePreview = useMemo(() => {
    if (tasaBcv <= 0) return null;
    if (form.tipo_precio === 'BCV') {
      const usd = Number(form.precio_usd.replace(',', '.'));
      if (!Number.isFinite(usd) || usd <= 0) return null;
      return { bs: round2(usd * tasaBcv), usd: round2(usd) };
    }
    const bs = Number(form.precio_fijo_bs.replace(',', '.'));
    if (!Number.isFinite(bs) || bs <= 0) return null;
    return { bs: round2(bs), usd: round2(bs / tasaBcv) };
  }, [form.tipo_precio, form.precio_usd, form.precio_fijo_bs, tasaBcv]);

  if (!isOpen) return null;

  function handleSelectImageFile(e: ChangeEvent<HTMLInputElement>) {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setError('Formato no permitido. Selecciona un archivo JPG, PNG o WEBP.');
      e.target.value = '';
      return;
    }

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      setError('La imagen supera el peso máximo permitido de 2 MB.');
      e.target.value = '';
      return;
    }

    if (imagePreviewUrl && imagePreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(imagePreviewUrl);
    }

    setSelectedImageFile(file);
    setImagePreviewUrl(URL.createObjectURL(file));
  }

  async function handleRemoveImage() {
    setError(null);
    if (selectedImageFile) {
      if (imagePreviewUrl && imagePreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(imagePreviewUrl);
      }
      setSelectedImageFile(null);
      setImagePreviewUrl(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    if (editingProduct && existingImageUrl) {
      setRemovingImage(true);
      try {
        await catalogApi.deleteProductImage(editingProduct.id);
        setExistingImageUrl(null);
        await onSaved(`Imagen de "${editingProduct.nombre}" eliminada correctamente.`);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setRemovingImage(false);
      }
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!form.category_id) {
      setError('Debes seleccionar una categoría válida.');
      return;
    }

    setSaving(true);
    try {
      const basePayload = {
        sku: form.sku.trim(),
        nombre: form.nombre.trim(),
        descripcion: form.descripcion.trim() || null,
        category_id: Number(form.category_id),
        tipo_precio: form.tipo_precio,
        precio_usd: form.tipo_precio === 'BCV' ? Number(form.precio_usd) : null,
        precio_fijo_bs: form.tipo_precio === 'FIJO_BS' ? Number(form.precio_fijo_bs) : null,
        costo_usd: Number(form.costo_usd || 0),
        stock_minimo: Number(form.stock_minimo || 0),
      };

      let savedProduct: Product;
      if (editingProduct) {
        savedProduct = await catalogApi.updateProduct(editingProduct.id, basePayload);
      } else {
        savedProduct = await catalogApi.createProduct({
          ...basePayload,
          stock_actual: Number(form.stock_actual || 0),
        });
      }

      if (selectedImageFile) {
        await catalogApi.uploadProductImage(savedProduct.id, selectedImageFile);
      }

      await onSaved(
        editingProduct
          ? `Producto "${savedProduct.nombre}" actualizado correctamente.`
          : `Producto "${savedProduct.nombre}" creado${selectedImageFile ? ' con imagen local' : ''} correctamente.`,
      );
      onClose();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const activePreviewSource = imagePreviewUrl ?? existingImageUrl;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <header className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <h2 id="product-modal-title" className="text-sm font-bold text-[#0F172A]">
              {editingProduct
                ? `Editar Producto: ${editingProduct.nombre}`
                : 'Registrar Nuevo Producto'}
            </h2>
            <p className="text-[11px] text-[#64748B]">
              Configura identificación, modalidad de precio híbrido (BCV / Fijo Bs) e imagen local
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Cerrar modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
            {error && <AlertBanner type="error" message={error} onClose={() => setError(null)} />}

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* Columna izquierda: Imagen local */}
              <div className="lg:col-span-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wide text-slate-700">
                    Imagen Local
                  </h3>

                  <ProductThumbnail
                    src={activePreviewSource}
                    alt={form.nombre || 'Vista previa del producto'}
                    sku={form.sku || undefined}
                    size="lg"
                    previewable={Boolean(activePreviewSource)}
                  />

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleSelectImageFile}
                    className="hidden"
                  />

                  <div className="mt-3 flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#C7D2FE] bg-[#EEF2FF] px-3 py-2 text-xs font-semibold text-[#4338CA] transition hover:bg-indigo-100"
                    >
                      <ImagePlus className="h-4 w-4" />
                      {activePreviewSource ? 'Cambiar foto' : 'Seleccionar imagen'}
                    </button>

                    {activePreviewSource && (
                      <button
                        type="button"
                        disabled={removingImage}
                        onClick={() => void handleRemoveImage()}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        {removingImage ? 'Eliminando...' : 'Quitar foto'}
                      </button>
                    )}
                  </div>

                  <p className="mt-2.5 text-center text-[11px] text-slate-500">
                    JPG, PNG o WEBP · Máx. 2 MB
                    <br />
                    Almacenamiento 100% offline
                  </p>
                </div>
              </div>

              {/* Columna derecha: 3 bloques ordenados */}
              <div className="space-y-4 lg:col-span-8">
                {/* 1. Identificación */}
                <div className="space-y-3 rounded-xl border border-slate-200 p-4">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                    1. Identificación
                  </h3>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        SKU *
                      </label>
                      <input
                        type="text"
                        value={form.sku}
                        onChange={(e) => setForm({ ...form, sku: e.target.value })}
                        placeholder="Ej. PAP-RESMA-01"
                        className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono text-xs uppercase text-[#0F172A] placeholder:normal-case placeholder:text-slate-400 focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-[#EEF2FF]"
                        required
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Categoría *
                      </label>
                      <SearchableSelect
                        options={activeCategoryOptions}
                        value={form.category_id}
                        onChange={(val) => setForm({ ...form, category_id: val })}
                        placeholder="Selecciona una categoría..."
                        searchPlaceholder="Buscar categoría..."
                        clearable={false}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Nombre del artículo *
                      </label>
                      <input
                        type="text"
                        value={form.nombre}
                        onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                        placeholder="Ej. Cuaderno Empastado 100 Hojas Una Línea"
                        className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs text-[#0F172A] placeholder:text-slate-400 focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-[#EEF2FF]"
                        required
                      />
                    </div>
                  </div>
                </div>

                {/* 2. Regla de Precio con vista previa */}
                <div className="space-y-3 rounded-xl border border-slate-200 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                      2. Regla de Precio
                    </h3>
                    <span className="text-[11px] text-slate-500">
                      Tasa BCV:{' '}
                      <strong className="tabular-nums text-[#4338CA]">
                        {tasaBcv > 0 ? formatRate(tasaBcv) : '—'}
                      </strong>
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Modalidad *
                      </label>
                      <select
                        value={form.tipo_precio}
                        onChange={(e) =>
                          setForm({ ...form, tipo_precio: e.target.value as PriceType })
                        }
                        className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-[#0F172A] focus:border-[#4F46E5] focus:outline-none"
                      >
                        <option value="BCV">Indexado a Tasa BCV (USD → Bs.)</option>
                        <option value="FIJO_BS">Precio Fijo en Bolívares (Bs.)</option>
                      </select>
                    </div>

                    {form.tipo_precio === 'BCV' ? (
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Precio Base ($ USD) *
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0.01"
                          value={form.precio_usd}
                          onChange={(e) => setForm({ ...form, precio_usd: e.target.value })}
                          placeholder="0.00"
                          className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs font-semibold tabular-nums text-[#0F172A] placeholder:text-slate-400 focus:border-[#4F46E5] focus:outline-none"
                          required
                        />
                      </div>
                    ) : (
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Precio Fijo (Bs.) *
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0.01"
                          value={form.precio_fijo_bs}
                          onChange={(e) => setForm({ ...form, precio_fijo_bs: e.target.value })}
                          placeholder="0.00"
                          className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs font-semibold tabular-nums text-[#0F172A] placeholder:text-slate-400 focus:border-[#4F46E5] focus:outline-none"
                          required
                        />
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#C7D2FE] bg-[#EEF2FF]/70 px-3.5 py-2 text-xs">
                    <span className="font-semibold text-[#4338CA]">Vista previa mostrador:</span>
                    {livePricePreview ? (
                      <div className="flex items-center gap-3 tabular-nums">
                        <span className="text-sm font-bold text-[#0F172A]">
                          {formatBs(livePricePreview.bs)}
                        </span>
                        <span className="font-semibold text-[#4F46E5]">
                          ({formatUsd(livePricePreview.usd)} USD)
                        </span>
                      </div>
                    ) : (
                      <span className="text-slate-500">Ingresa un monto válido</span>
                    )}
                  </div>
                </div>

                {/* 3. Inventario y Descripción */}
                <div className="space-y-3 rounded-xl border border-slate-200 p-4">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                    3. Inventario y Descripción
                  </h3>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Costo Ref. ($ USD)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={form.costo_usd}
                        onChange={(e) => setForm({ ...form, costo_usd: e.target.value })}
                        placeholder="0.00"
                        className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs tabular-nums focus:border-[#4F46E5] focus:outline-none"
                      />
                    </div>

                    {!editingProduct && (
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Stock Inicial
                        </label>
                        <input
                          type="number"
                          step="1"
                          min="0"
                          value={form.stock_actual}
                          onChange={(e) => setForm({ ...form, stock_actual: e.target.value })}
                          placeholder="0"
                          className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs tabular-nums focus:border-[#4F46E5] focus:outline-none"
                        />
                      </div>
                    )}

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Stock Mínimo *
                      </label>
                      <input
                        type="number"
                        step="1"
                        min="0"
                        value={form.stock_minimo}
                        onChange={(e) => setForm({ ...form, stock_minimo: e.target.value })}
                        placeholder="5"
                        className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs tabular-nums focus:border-[#4F46E5] focus:outline-none"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Descripción (opcional)
                    </label>
                    <input
                      type="text"
                      value={form.descripcion}
                      onChange={(e) => setForm({ ...form, descripcion: e.target.value })}
                      placeholder="Detalle, marca o presentación del artículo"
                      className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs placeholder:text-slate-400 focus:border-[#4F46E5] focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <footer className="flex shrink-0 items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50 px-5 py-3">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#10B981] px-5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#059669] disabled:opacity-60"
            >
              {saving
                ? 'Guardando...'
                : editingProduct
                  ? 'Guardar Cambios'
                  : 'Crear Producto'}
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
