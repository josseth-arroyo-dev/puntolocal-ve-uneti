import { Edit3, FolderPlus, Plus, Power, Search, X } from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { AlertBanner } from '../components/ui/AlertBanner';
import { EmptyState } from '../components/ui/EmptyState';
import { PriceTypeBadge, StockAlertBadge } from '../components/ui/StatusBadge';
import { useAuth } from '../context/useAuth';
import { catalogApi } from '../services/catalog.api';
import { getErrorMessage } from '../services/httpClient';
import { Category, PriceType, Product } from '../types/api';
import { formatBs, formatUsd } from '../utils/format';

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

export function CatalogPage() {
  const { user } = useAuth();
  const isAdmin = user?.rol === 'ADMIN';

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Filtros
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [priceTypeFilter, setPriceTypeFilter] = useState('');
  const [includeInactive, setIncludeInactive] = useState(false);

  // Categoría inline
  const [newCategoryName, setNewCategoryName] = useState('');
  const [savingCategory, setSavingCategory] = useState(false);

  // Panel inline de creación/edición de producto (cero modales anidados)
  const [showProductForm, setShowProductForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [savingProduct, setSavingProduct] = useState(false);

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

  function openCreateForm() {
    setEditingProduct(null);
    setForm({
      ...EMPTY_FORM,
      category_id: categories[0] ? String(categories[0].id) : '',
    });
    setShowProductForm(true);
    setError(null);
  }

  function openEditForm(product: Product) {
    setEditingProduct(product);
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

      if (editingProduct) {
        await catalogApi.updateProduct(editingProduct.id, basePayload);
        setFeedback(`Producto "${basePayload.nombre}" actualizado correctamente.`);
      } else {
        await catalogApi.createProduct({
          ...basePayload,
          stock_actual: Number(form.stock_actual || 0),
        });
        setFeedback(`Producto "${basePayload.nombre}" creado correctamente.`);
      }

      setShowProductForm(false);
      setEditingProduct(null);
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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Catálogo y Precios Híbridos</h1>
          <p className="text-xs text-slate-600">
            Consulta y gestión de artículos indexados a tasa BCV o precio fijo en bolívares
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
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

      {/* Formulario inline de producto (solo ADMIN) */}
      {isAdmin && showProductForm && (
        <section className="rounded-xl border border-indigo-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900">
              {editingProduct
                ? `Editar Producto: ${editingProduct.nombre}`
                : 'Registrar Nuevo Producto'}
            </h2>
            <button
              type="button"
              onClick={() => setShowProductForm(false)}
              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Cerrar formulario"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleSubmitProduct} className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">SKU *</label>
              <input
                type="text"
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                placeholder="Ej. PAP-RESMA-01"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                required
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">Nombre *</label>
              <input
                type="text"
                value={form.nombre}
                onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                placeholder="Nombre del artículo"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Categoría *</label>
              <select
                value={form.category_id}
                onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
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

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Regla de Precio *
              </label>
              <select
                value={form.tipo_precio}
                onChange={(e) => setForm({ ...form, tipo_precio: e.target.value as PriceType })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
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
                  placeholder="Ej. 2.50"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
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
                  placeholder="Ej. 50.00"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                  required
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Costo Referencial ($ USD)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={form.costo_usd}
                onChange={(e) => setForm({ ...form, costo_usd: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
              />
            </div>

            {!editingProduct && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Stock Inicial (se registra en Kardex)
                </label>
                <input
                  type="number"
                  step="1"
                  min="0"
                  value={form.stock_actual}
                  onChange={(e) => setForm({ ...form, stock_actual: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Stock Mínimo (umbral alerta) *
              </label>
              <input
                type="number"
                step="1"
                min="0"
                value={form.stock_minimo}
                onChange={(e) => setForm({ ...form, stock_minimo: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                required
              />
            </div>

            <div className="md:col-span-3">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Descripción (opcional)
              </label>
              <input
                type="text"
                value={form.descripcion}
                onChange={(e) => setForm({ ...form, descripcion: e.target.value })}
                placeholder="Detalle o presentación del producto"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 md:col-span-3">
              <button
                type="button"
                onClick={() => setShowProductForm(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingProduct}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {savingProduct
                  ? 'Guardando...'
                  : editingProduct
                    ? 'Guardar Cambios'
                    : 'Crear Producto'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Filtros + creación rápida de categoría */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:col-span-8">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por SKU o nombre..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-xs focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700"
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
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700"
          >
            <option value="">Todos los precios</option>
            <option value="BCV">Solo BCV</option>
            <option value="FIJO_BS">Solo Fijo Bs</option>
          </select>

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
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:col-span-4"
          >
            <input
              type="text"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="Nueva categoría..."
              className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={savingCategory || !newCategoryName.trim()}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-900 disabled:opacity-50"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              Crear
            </button>
          </form>
        )}
      </div>

      {/* Tabla de productos */}
      <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <p className="py-10 text-center text-sm text-slate-500">Cargando catálogo...</p>
        ) : products.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No se encontraron productos"
              description="Ajusta los filtros de búsqueda o registra un nuevo artículo."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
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
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{product.nombre}</div>
                      <div className="font-mono text-[11px] text-slate-500">{product.sku}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{product.categoria_nombre}</td>
                    <td className="px-4 py-3">
                      <PriceTypeBadge type={product.tipo_precio} />
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-slate-900">
                      {formatBs(product.precio_bs)}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-indigo-700">
                      {formatUsd(product.precio_usd_referencia)}
                    </td>
                    <td className="px-4 py-3 text-center font-semibold text-slate-800">
                      {product.stock_actual} / {product.stock_minimo}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {product.activo ? (
                        <StockAlertBadge level={product.nivel_alerta} />
                      ) : (
                        <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                          Inactivo
                        </span>
                      )}
                    </td>
                    {isAdmin && (
                      <td className="px-4 py-3 text-right">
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
        )}
      </section>
    </div>
  );
}
