import {
  Edit3,
  FolderPlus,
  ImagePlus,
  LayoutGrid,
  List,
  Plus,
  Power,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { ChangeEvent, FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertBanner } from '../components/ui/AlertBanner';
import { EmptyState } from '../components/ui/EmptyState';
import { ProductThumbnail } from '../components/ui/ProductThumbnail';
import { PriceTypeBadge, StockAlertBadge } from '../components/ui/StatusBadge';
import { useAuth } from '../context/useAuth';
import { catalogApi } from '../services/catalog.api';
import { getErrorMessage } from '../services/httpClient';
import { Category, PriceType, Product } from '../types/api';
import { formatBs, formatRate, formatUsd, round2 } from '../utils/format';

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

type ViewMode = 'list' | 'cards';

export function CatalogPage() {
  const { user, currentRate } = useAuth();
  const isAdmin = user?.rol === 'ADMIN';
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Filtros y modo de vista
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [priceTypeFilter, setPriceTypeFilter] = useState('');
  const [includeInactive, setIncludeInactive] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('list');

  // Categoría inline
  const [newCategoryName, setNewCategoryName] = useState('');
  const [savingCategory, setSavingCategory] = useState(false);

  // Formulario estructurado inline (max-w-4xl, 2 columnas, cero modales anidados)
  const [showProductForm, setShowProductForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [savingProduct, setSavingProduct] = useState(false);

  // Gestión local de imagen en formulario
  const [selectedImageFile, setSelectedImageFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [existingImageUrl, setExistingImageUrl] = useState<string | null>(null);
  const [removingImage, setRemovingImage] = useState(false);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [prods, cats] = await Promise.all([
        catalogApi.listProducts({
          search: search.trim() || undefined,
          category_id: categoryFilter ? Number(categoryFilter) : undefined,
          tipo_precio: (priceTypeFilter as PriceType) || undefined,
          include_inactive: isAdmin ? includeInactive : false,
        }),
        catalogApi.listCategories(),
      ]);
      setProducts(prods);
      setCategories(cats);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, priceTypeFilter, includeInactive, isAdmin]);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  // Limpiar ObjectURL al desmontar o cambiar archivo
  useEffect(() => {
    return () => {
      if (imagePreviewUrl && imagePreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(imagePreviewUrl);
      }
    };
  }, [imagePreviewUrl]);

  const tasaBcv = currentRate?.tasa_bs_por_usd ?? products[0]?.tasa_bcv_aplicada ?? 0;

  // Vista previa en tiempo real del precio calculado en Bs. y USD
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

  function resetImageState() {
    if (imagePreviewUrl && imagePreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(imagePreviewUrl);
    }
    setSelectedImageFile(null);
    setImagePreviewUrl(null);
    setExistingImageUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  function openCreateForm() {
    resetImageState();
    setEditingProduct(null);
    setForm({
      ...EMPTY_FORM,
      category_id: categories[0] ? String(categories[0].id) : '',
    });
    setShowProductForm(true);
    setError(null);
  }

  function openEditForm(product: Product) {
    resetImageState();
    setEditingProduct(product);
    setExistingImageUrl(product.imagen_url);
    setForm({
      sku: product.sku,
      nombre: product.nombre,
      descripcion: product.descripcion ?? '',
      category_id: String(product.category_id),
      tipo_precio: product.tipo_precio,
      precio_usd: product.precio_usd !== null ? String(product.precio_usd) : '',
      precio_fijo_bs: product.precio_fijo_bs !== null ? String(product.precio_fijo_bs) : '',
      costo_usd: String(product.costo_usd),
      stock_actual: String(product.stock_actual),
      stock_minimo: String(product.stock_minimo),
    });
    setShowProductForm(true);
    setError(null);
  }

  function handleSelectImageFile(e: ChangeEvent<HTMLInputElement>) {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setError('Formato de imagen no permitido. Selecciona un archivo JPG, PNG o WEBP.');
      e.target.value = '';
      return;
    }

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      setError('La imagen supera el tamaño máximo permitido de 2 MB.');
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
    setFeedback(null);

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
        setFeedback(`Imagen de "${editingProduct.nombre}" eliminada correctamente.`);
        await loadCatalog();
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setRemovingImage(false);
      }
    }
  }

  async function handleCreateCategory(e: FormEvent) {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    setSavingCategory(true);
    setError(null);
    setFeedback(null);
    try {
      const created = await catalogApi.createCategory(newCategoryName.trim());
      setNewCategoryName('');
      setFeedback(`Categoría "${created.nombre}" creada correctamente.`);
      await loadCatalog();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSavingCategory(false);
    }
  }

  async function handleSubmitProduct(e: FormEvent) {
    e.preventDefault();
    setSavingProduct(true);
    setError(null);
    setFeedback(null);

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

      setFeedback(
        editingProduct
          ? `Producto "${savedProduct.nombre}" actualizado correctamente.`
          : `Producto "${savedProduct.nombre}" creado${selectedImageFile ? ' con imagen local' : ''} correctamente.`,
      );

      setShowProductForm(false);
      setEditingProduct(null);
      resetImageState();
      await loadCatalog();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSavingProduct(false);
    }
  }

  async function handleToggleStatus(product: Product) {
    setError(null);
    setFeedback(null);
    try {
      await catalogApi.updateProductStatus(product.id, !product.activo);
      setFeedback(
        `Producto "${product.nombre}" ${product.activo ? 'desactivado' : 'reactivado'} correctamente.`,
      );
      await loadCatalog();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  const activePreviewSource = imagePreviewUrl ?? existingImageUrl;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#0F172A]">Catálogo y Precios Híbridos</h1>
          <p className="text-xs text-[#64748B]">
            Artículos indexados a tasa BCV o precio fijo en bolívares con fotografías locales
            offline
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#4F46E5] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#4338CA]"
          >
            <Plus className="h-4 w-4" />
            Nuevo Producto
          </button>
        )}
      </div>

      {error && <AlertBanner type="error" message={error} onClose={() => setError(null)} />}
      {feedback && (
        <AlertBanner type="success" message={feedback} onClose={() => setFeedback(null)} />
      )}

      {/* Formulario ergonómico estructurado max-w-4xl en 2 columnas (solo ADMIN, cero modales) */}
      {isAdmin && showProductForm && (
        <section className="mx-auto max-w-4xl rounded-2xl border border-[#C7D2FE] bg-white p-6 shadow-sm">
          <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-[#0F172A]">
                {editingProduct
                  ? `Editar Producto: ${editingProduct.nombre}`
                  : 'Registrar Nuevo Producto'}
              </h2>
              <p className="text-xs text-[#64748B]">
                Completa la información del artículo y adjunta opcionalmente su imagen local.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowProductForm(false);
                resetImageState();
              }}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Cerrar formulario"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleSubmitProduct} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Columna izquierda: Carga de imagen local + vista previa */}
            <div className="space-y-3 lg:col-span-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wide text-slate-700">
                  Imagen del Producto
                </h3>

                <ProductThumbnail
                  src={activePreviewSource}
                  alt={form.nombre || 'Vista previa del producto'}
                  size="lg"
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
                  Almacenamiento 100% local offline
                </p>
              </div>
            </div>

            {/* Columna derecha: 3 bloques ordenados */}
            <div className="space-y-5 lg:col-span-8">
              {/* Bloque 1: Identificación */}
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
                      className="h-10 w-full rounded-lg border border-slate-300 px-3 font-mono text-xs uppercase text-[#0F172A] placeholder:normal-case placeholder:text-slate-400 focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-[#EEF2FF]"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Categoría *
                    </label>
                    <select
                      value={form.category_id}
                      onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                      className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-[#0F172A] focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-[#EEF2FF]"
                      required
                    >
                      <option value="">Selecciona una categoría</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nombre}
                        </option>
                      ))}
                    </select>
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
                      className="h-10 w-full rounded-lg border border-slate-300 px-3 text-xs text-[#0F172A] placeholder:text-slate-400 focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-[#EEF2FF]"
                      required
                    />
                  </div>
                </div>
              </div>

              {/* Bloque 2: Regla de Precio con vista previa en vivo */}
              <div className="space-y-3 rounded-xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                    2. Regla de Precio
                  </h3>
                  <span className="text-[11px] text-slate-500">
                    Tasa BCV actual:{' '}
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
                      className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-[#0F172A] focus:border-[#4F46E5] focus:outline-none"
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
                        className="h-10 w-full rounded-lg border border-slate-300 px-3 text-xs font-semibold tabular-nums text-[#0F172A] placeholder:text-slate-400 focus:border-[#4F46E5] focus:outline-none"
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
                        className="h-10 w-full rounded-lg border border-slate-300 px-3 text-xs font-semibold tabular-nums text-[#0F172A] placeholder:text-slate-400 focus:border-[#4F46E5] focus:outline-none"
                        required
                      />
                    </div>
                  )}
                </div>

                {/* Vista previa en tiempo real */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#C7D2FE] bg-[#EEF2FF]/70 px-3.5 py-2.5 text-xs">
                  <span className="font-semibold text-[#4338CA]">Vista previa en mostrador:</span>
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
                    <span className="text-slate-500">Ingresa un monto válido para calcular</span>
                  )}
                </div>
              </div>

              {/* Bloque 3: Inventario y Descripción */}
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
                      className="h-10 w-full rounded-lg border border-slate-300 px-3 text-xs tabular-nums focus:border-[#4F46E5] focus:outline-none"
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
                        className="h-10 w-full rounded-lg border border-slate-300 px-3 text-xs tabular-nums focus:border-[#4F46E5] focus:outline-none"
                      />
                    </div>
                  )}

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Stock Mínimo (alerta) *
                    </label>
                    <input
                      type="number"
                      step="1"
                      min="0"
                      value={form.stock_minimo}
                      onChange={(e) => setForm({ ...form, stock_minimo: e.target.value })}
                      placeholder="5"
                      className="h-10 w-full rounded-lg border border-slate-300 px-3 text-xs tabular-nums focus:border-[#4F46E5] focus:outline-none"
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
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 text-xs placeholder:text-slate-400 focus:border-[#4F46E5] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setShowProductForm(false);
                    resetImageState();
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="rounded-lg bg-[#10B981] px-5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#059669] disabled:opacity-60"
                >
                  {savingProduct
                    ? 'Guardando...'
                    : editingProduct
                      ? 'Guardar Cambios'
                      : 'Crear Producto'}
                </button>
              </div>
            </div>
          </form>
        </section>
      )}

      {/* Barra de filtros + conmutador Tarjetas/Lista + nueva categoría */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-[#E2E8F0] bg-white p-3.5 shadow-sm lg:col-span-8">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por SKU o nombre..."
              className="h-9 w-full rounded-lg border border-slate-300 pl-9 pr-3 text-xs placeholder:text-slate-400 focus:border-[#4F46E5] focus:outline-none"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-700"
          >
            <option value="">Todas las categorías</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>

          <select
            value={priceTypeFilter}
            onChange={(e) => setPriceTypeFilter(e.target.value)}
            className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-700"
          >
            <option value="">Todos los precios</option>
            <option value="BCV">Solo BCV</option>
            <option value="FIJO_BS">Solo Fijo Bs</option>
          </select>

          <div
            className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5"
            role="group"
            aria-label="Modo de vista del catálogo"
          >
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold ${
                viewMode === 'cards' ? 'bg-[#4F46E5] text-white' : 'text-slate-600'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Tarjetas
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold ${
                viewMode === 'list' ? 'bg-[#4F46E5] text-white' : 'text-slate-600'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              Lista
            </button>
          </div>

          {isAdmin && (
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={includeInactive}
                onChange={(e) => setIncludeInactive(e.target.checked)}
                className="rounded border-slate-300"
              />
              Ver inactivos
            </label>
          )}
        </div>

        {isAdmin && (
          <form
            onSubmit={handleCreateCategory}
            className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white p-3.5 shadow-sm lg:col-span-4"
          >
            <input
              type="text"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="Nueva categoría..."
              className="h-9 min-w-0 flex-1 rounded-lg border border-slate-300 px-3 text-xs placeholder:text-slate-400 focus:border-[#4F46E5] focus:outline-none"
            />
            <button
              type="submit"
              disabled={savingCategory || !newCategoryName.trim()}
              className="inline-flex h-9 items-center gap-1 rounded-lg bg-[#0F172A] px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              Crear
            </button>
          </form>
        )}
      </div>

      {/* Listado de productos (Tarjetas o Lista) */}
      {loading ? (
        <p className="py-10 text-center text-sm text-slate-500">Cargando catálogo...</p>
      ) : products.length === 0 ? (
        <EmptyState
          title="No se encontraron productos"
          description="Ajusta los filtros de búsqueda o registra un nuevo artículo."
        />
      ) : viewMode === 'cards' ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => (
            <article
              key={product.id}
              className={`flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm transition hover:border-slate-300 ${
                !product.activo ? 'opacity-65' : ''
              }`}
            >
              <div>
                <div className="flex items-start gap-3">
                  <ProductThumbnail src={product.imagen_url} alt={product.nombre} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="truncate font-mono text-[11px] uppercase text-[#64748B]">
                        {product.sku}
                      </span>
                      <PriceTypeBadge type={product.tipo_precio} />
                    </div>
                    <h3 className="mt-1 line-clamp-2 text-sm font-bold text-[#0F172A]">
                      {product.nombre}
                    </h3>
                    <p className="text-[11px] text-[#64748B]">{product.categoria_nombre}</p>
                  </div>
                </div>
              </div>

              <div className="mt-3.5 space-y-2.5 border-t border-slate-100 pt-3">
                <div className="flex items-end justify-between">
                  <div className="tabular-nums">
                    <div className="text-base font-bold text-[#0F172A]">
                      {formatBs(product.precio_bs)}
                    </div>
                    <div className="text-xs font-semibold text-[#4F46E5]">
                      {formatUsd(product.precio_usd_referencia)}
                    </div>
                  </div>
                  <div className="text-right">
                    {product.activo ? (
                      <StockAlertBadge level={product.nivel_alerta} />
                    ) : (
                      <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                        Inactivo
                      </span>
                    )}
                    <div className="mt-1 text-[11px] tabular-nums text-slate-600">
                      Stock: <strong>{product.stock_actual}</strong> / Mín. {product.stock_minimo}
                    </div>
                  </div>
                </div>

                {isAdmin && (
                  <div className="flex items-center justify-end gap-1.5 border-t border-slate-100 pt-2.5">
                    <button
                      type="button"
                      onClick={() => openEditForm(product)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Edit3 className="h-3 w-3" />
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleStatus(product)}
                      className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-semibold ${
                        product.activo
                          ? 'border-red-200 text-red-700 hover:bg-red-50'
                          : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                      }`}
                    >
                      <Power className="h-3 w-3" />
                      {product.activo ? 'Desactivar' : 'Activar'}
                    </button>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[#64748B]">
                  <th className="px-4 py-3 font-semibold">SKU / Artículo</th>
                  <th className="px-4 py-3 font-semibold">Categoría</th>
                  <th className="px-4 py-3 font-semibold">Regla</th>
                  <th className="px-4 py-3 text-right font-semibold">Precio Bs.</th>
                  <th className="px-4 py-3 text-right font-semibold">Precio USD</th>
                  <th className="px-4 py-3 text-center font-semibold">Stock / Mín.</th>
                  <th className="px-4 py-3 text-center font-semibold">Estado</th>
                  {isAdmin && <th className="px-4 py-3 text-right font-semibold">Acciones</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((product) => (
                  <tr
                    key={product.id}
                    className={`hover:bg-slate-50 ${!product.activo ? 'bg-slate-50/70 opacity-65' : ''}`}
                  >
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-3">
                        <ProductThumbnail
                          src={product.imagen_url}
                          alt={product.nombre}
                          size="sm"
                        />
                        <div>
                          <div className="font-semibold text-[#0F172A]">{product.nombre}</div>
                          <div className="font-mono text-[11px] uppercase text-[#64748B]">
                            {product.sku}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">{product.categoria_nombre}</td>
                    <td className="px-4 py-2.5">
                      <PriceTypeBadge type={product.tipo_precio} />
                    </td>
                    <td className="px-4 py-2.5 text-right font-bold tabular-nums text-[#0F172A]">
                      {formatBs(product.precio_bs)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-[#4F46E5]">
                      {formatUsd(product.precio_usd_referencia)}
                    </td>
                    <td className="px-4 py-2.5 text-center font-semibold tabular-nums text-slate-800">
                      {product.stock_actual} / {product.stock_minimo}
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      {product.activo ? (
                        <StockAlertBadge level={product.nivel_alerta} />
                      ) : (
                        <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                          Inactivo
                        </span>
                      )}
                    </td>
                    {isAdmin && (
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditForm(product)}
                            className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            <Edit3 className="h-3 w-3" />
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggleStatus(product)}
                            className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-semibold ${
                              product.activo
                                ? 'border-red-200 text-red-700 hover:bg-red-50'
                                : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                            }`}
                          >
                            <Power className="h-3 w-3" />
                            {product.activo ? 'Desactivar' : 'Activar'}
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
