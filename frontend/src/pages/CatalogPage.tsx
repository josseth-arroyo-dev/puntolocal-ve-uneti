import {
  Edit3,
  FolderPlus,
  LayoutGrid,
  List,
  Package,
  Plus,
  Power,
  Search,
  Tags,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CategoryFormModal } from '../components/catalog/CategoryFormModal';
import { ProductFormModal } from '../components/catalog/ProductFormModal';
import { AlertBanner } from '../components/ui/AlertBanner';
import { EmptyState } from '../components/ui/EmptyState';
import { ProductThumbnail } from '../components/ui/ProductThumbnail';
import { SearchableOption, SearchableSelect } from '../components/ui/SearchableSelect';
import { SortableHeader } from '../components/ui/SortableHeader';
import { PriceTypeBadge, StatusBadge, StockAlertBadge } from '../components/ui/StatusBadge';
import { useTableSort } from '../components/ui/useTableSort';
import { useAuth } from '../context/useAuth';
import { catalogApi } from '../services/catalog.api';
import { getErrorMessage } from '../services/httpClient';
import { Category, PriceType, Product, StockAlertLevel } from '../types/api';
import { formatBs, formatDateTime, formatUsd } from '../utils/format';

type CatalogTab = 'products' | 'categories';
type ViewMode = 'list' | 'cards';

export function CatalogPage() {
  const { user, currentRate } = useAuth();
  const isAdmin = user?.rol === 'ADMIN';

  const [activeTab, setActiveTab] = useState<CatalogTab>('products');
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Filtros de productos
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [priceTypeFilter, setPriceTypeFilter] = useState('');
  const [stockFilter, setStockFilter] = useState<'' | StockAlertLevel>('');
  const [includeInactive, setIncludeInactive] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('list');

  // Filtro de categorías
  const [catSearch, setCatSearch] = useState('');

  // Modales (0 formularios inline que empujen tablas)
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);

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
        catalogApi.listCategories(isAdmin),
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

  const tasaBcv = currentRate?.tasa_bs_por_usd ?? products[0]?.tasa_bcv_aplicada ?? 0;

  const categoryFilterOptions: SearchableOption[] = useMemo(
    () => [
      { value: '', label: 'Todas las categorías' },
      ...categories.map((c) => ({
        value: String(c.id),
        label: c.nombre,
        subtitle: `${c.total_productos} productos${c.activo ? '' : ' · Inactiva'}`,
      })),
    ],
    [categories],
  );

  // Filtro cliente adicional por nivel de stock
  const filteredProducts = useMemo(() => {
    if (!stockFilter) return products;
    return products.filter((p) => p.nivel_alerta === stockFilter);
  }, [products, stockFilter]);

  const productAccessors = useMemo(
    () => ({
      nombre: (p: Product) => p.nombre,
      categoria: (p: Product) => p.categoria_nombre ?? '',
      tipo_precio: (p: Product) => p.tipo_precio,
      precio_bs: (p: Product) => p.precio_bs,
      precio_usd: (p: Product) => p.precio_usd_referencia,
      stock_actual: (p: Product) => p.stock_actual,
      estado: (p: Product) => (p.activo ? p.nivel_alerta : 'ZZZ_INACTIVO'),
    }),
    [],
  );

  const {
    sortedItems: sortedProducts,
    sortKey: prodSortKey,
    sortDirection: prodSortDir,
    toggleSort: toggleProdSort,
  } = useTableSort(filteredProducts, productAccessors, 'nombre', 'asc');

  const filteredCategories = useMemo(() => {
    const term = catSearch.trim().toLowerCase();
    if (!term) return categories;
    return categories.filter((c) => c.nombre.toLowerCase().includes(term));
  }, [categories, catSearch]);

  const categoryAccessors = useMemo(
    () => ({
      nombre: (c: Category) => c.nombre,
      total_productos: (c: Category) => c.total_productos,
      activo: (c: Category) => c.activo,
      created_at: (c: Category) => c.created_at,
    }),
    [],
  );

  const {
    sortedItems: sortedCategories,
    sortKey: catSortKey,
    sortDirection: catSortDir,
    toggleSort: toggleCatSort,
  } = useTableSort(filteredCategories, categoryAccessors, 'nombre', 'asc');

  async function handleToggleProductStatus(product: Product) {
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

  async function handleToggleCategoryStatus(category: Category) {
    setError(null);
    setFeedback(null);
    try {
      await catalogApi.updateCategoryStatus(category.id, !category.activo);
      setFeedback(
        `Categoría "${category.nombre}" ${category.activo ? 'desactivada' : 'reactivada'} correctamente.`,
      );
      await loadCatalog();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  return (
    <div className="flex flex-col gap-3.5 lg:h-full lg:overflow-hidden">
      {/* Cabecera */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-[#0F172A]">Catálogo y Precios Híbridos</h1>
          <p className="text-xs text-[#64748B]">
            Artículos BCV / Fijo Bs con fotografías locales y gestión de categorías
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isAdmin && activeTab === 'products' && (
            <button
              type="button"
              onClick={() => {
                setEditingProduct(null);
                setProductModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#4F46E5] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#4338CA]"
            >
              <Plus className="h-4 w-4" />
              Nuevo Producto
            </button>
          )}

          {isAdmin && activeTab === 'categories' && (
            <button
              type="button"
              onClick={() => {
                setEditingCategory(null);
                setCategoryModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#4F46E5] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#4338CA]"
            >
              <FolderPlus className="h-4 w-4" />
              Nueva Categoría
            </button>
          )}
        </div>
      </div>

      {/* Tabs Productos / Categorías */}
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-slate-200 pb-2.5">
        <button
          type="button"
          onClick={() => setActiveTab('products')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
            activeTab === 'products'
              ? 'bg-[#0F172A] text-white'
              : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <Package className="h-3.5 w-3.5" />
          Productos ({products.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('categories')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
            activeTab === 'categories'
              ? 'bg-[#0F172A] text-white'
              : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <Tags className="h-3.5 w-3.5" />
          Categorías ({categories.length})
        </button>
      </div>

      {error && (
        <div className="shrink-0">
          <AlertBanner type="error" message={error} onClose={() => setError(null)} />
        </div>
      )}
      {feedback && (
        <div className="shrink-0">
          <AlertBanner type="success" message={feedback} onClose={() => setFeedback(null)} />
        </div>
      )}

      {/* TAB 1: PRODUCTOS */}
      {activeTab === 'products' && (
        <>
          <div className="flex shrink-0 flex-wrap items-center gap-2.5 rounded-xl border border-[#E2E8F0] bg-white p-3 shadow-sm">
            <div className="relative min-w-[180px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por SKU o nombre..."
                className="h-9 w-full rounded-lg border border-slate-300 pl-9 pr-3 text-xs placeholder:text-slate-400 focus:border-[#4F46E5] focus:outline-none"
              />
            </div>

            <SearchableSelect
              options={categoryFilterOptions}
              value={categoryFilter}
              onChange={setCategoryFilter}
              placeholder="Todas las categorías"
              searchPlaceholder="Buscar categoría..."
              className="w-full sm:w-52"
              ariaLabel="Filtrar por categoría"
            />

            <select
              value={priceTypeFilter}
              onChange={(e) => setPriceTypeFilter(e.target.value)}
              className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-700"
            >
              <option value="">Regla: Todas</option>
              <option value="BCV">Solo BCV</option>
              <option value="FIJO_BS">Solo Fijo Bs</option>
            </select>

            <select
              value={stockFilter}
              onChange={(e) => setStockFilter(e.target.value as '' | StockAlertLevel)}
              className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-700"
            >
              <option value="">Stock: Todos</option>
              <option value="NORMAL">Disponible</option>
              <option value="BAJO_STOCK">Bajo Stock</option>
              <option value="AGOTADO">Agotado</option>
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
                Inactivos
              </label>
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {loading ? (
              <p className="py-10 text-center text-sm text-slate-500">Cargando catálogo...</p>
            ) : sortedProducts.length === 0 ? (
              <EmptyState
                title="No se encontraron productos"
                description="Ajusta los filtros de búsqueda o registra un nuevo artículo."
              />
            ) : viewMode === 'cards' ? (
              <div className="grid grid-cols-1 gap-3 pb-2 sm:grid-cols-2 lg:grid-cols-3">
                {sortedProducts.map((product) => (
                  <article
                    key={product.id}
                    className={`flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm transition hover:border-slate-300 ${
                      !product.activo ? 'opacity-65' : ''
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <ProductThumbnail
                        src={product.imagen_url}
                        alt={product.nombre}
                        sku={product.sku}
                        size="md"
                      />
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

                    <div className="mt-3 space-y-2.5 border-t border-slate-100 pt-2.5">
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
                            <StatusBadge label="Inactivo" variant="slate" />
                          )}
                          <div className="mt-1 text-[11px] tabular-nums text-slate-600">
                            Stock: <strong>{product.stock_actual}</strong> / Mín.{' '}
                            {product.stock_minimo}
                          </div>
                        </div>
                      </div>

                      {isAdmin && (
                        <div className="flex items-center justify-end gap-1.5 border-t border-slate-100 pt-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingProduct(product);
                              setProductModalOpen(true);
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Edit3 className="h-3 w-3" />
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggleProductStatus(product)}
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
                    <thead className="sticky top-0 z-10 bg-slate-50">
                      <tr className="border-b border-slate-200">
                        <SortableHeader
                          label="SKU / Artículo"
                          sortKey="nombre"
                          activeKey={prodSortKey}
                          direction={prodSortDir}
                          onSort={toggleProdSort}
                        />
                        <SortableHeader
                          label="Categoría"
                          sortKey="categoria"
                          activeKey={prodSortKey}
                          direction={prodSortDir}
                          onSort={toggleProdSort}
                        />
                        <SortableHeader
                          label="Regla"
                          sortKey="tipo_precio"
                          activeKey={prodSortKey}
                          direction={prodSortDir}
                          onSort={toggleProdSort}
                        />
                        <SortableHeader
                          label="Precio Bs."
                          sortKey="precio_bs"
                          activeKey={prodSortKey}
                          direction={prodSortDir}
                          onSort={toggleProdSort}
                          align="right"
                        />
                        <SortableHeader
                          label="Precio USD"
                          sortKey="precio_usd"
                          activeKey={prodSortKey}
                          direction={prodSortDir}
                          onSort={toggleProdSort}
                          align="right"
                        />
                        <SortableHeader
                          label="Stock / Mín."
                          sortKey="stock_actual"
                          activeKey={prodSortKey}
                          direction={prodSortDir}
                          onSort={toggleProdSort}
                          align="center"
                        />
                        <SortableHeader
                          label="Estado"
                          sortKey="estado"
                          activeKey={prodSortKey}
                          direction={prodSortDir}
                          onSort={toggleProdSort}
                          align="center"
                        />
                        {isAdmin && (
                          <th className="px-4 py-2.5 text-right font-semibold text-[#64748B]">
                            Acciones
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {sortedProducts.map((product) => (
                        <tr
                          key={product.id}
                          className={`hover:bg-slate-50 ${!product.activo ? 'bg-slate-50/70 opacity-65' : ''}`}
                        >
                          <td className="px-4 py-2.5">
                            <div className="flex items-center gap-3">
                              <ProductThumbnail
                                src={product.imagen_url}
                                alt={product.nombre}
                                sku={product.sku}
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
                              <StatusBadge label="Inactivo" variant="slate" />
                            )}
                          </td>
                          {isAdmin && (
                            <td className="px-4 py-2.5 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingProduct(product);
                                    setProductModalOpen(true);
                                  }}
                                  className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                                >
                                  <Edit3 className="h-3 w-3" />
                                  Editar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleToggleProductStatus(product)}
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
        </>
      )}

      {/* TAB 2: CATEGORÍAS */}
      {activeTab === 'categories' && (
        <>
          <div className="flex shrink-0 items-center gap-3 rounded-xl border border-[#E2E8F0] bg-white p-3 shadow-sm">
            <div className="relative max-w-sm flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={catSearch}
                onChange={(e) => setCatSearch(e.target.value)}
                placeholder="Buscar categoría por nombre..."
                className="h-9 w-full rounded-lg border border-slate-300 pl-9 pr-3 text-xs placeholder:text-slate-400 focus:border-[#4F46E5] focus:outline-none"
              />
            </div>
            <span className="text-xs text-[#64748B]">
              Mostrando <strong className="text-[#0F172A]">{sortedCategories.length}</strong>{' '}
              categorías
            </span>
          </div>

          <section className="min-h-0 flex-1 overflow-y-auto rounded-xl border border-[#E2E8F0] bg-white shadow-sm">
            {loading ? (
              <p className="py-10 text-center text-sm text-slate-500">Cargando categorías...</p>
            ) : sortedCategories.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="Sin categorías registradas"
                  description="Crea una nueva categoría para clasificar los productos."
                />
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 z-10 bg-slate-50">
                  <tr className="border-b border-slate-200">
                    <SortableHeader
                      label="Nombre"
                      sortKey="nombre"
                      activeKey={catSortKey}
                      direction={catSortDir}
                      onSort={toggleCatSort}
                    />
                    <SortableHeader
                      label="Total de Productos"
                      sortKey="total_productos"
                      activeKey={catSortKey}
                      direction={catSortDir}
                      onSort={toggleCatSort}
                      align="center"
                    />
                    <SortableHeader
                      label="Estado"
                      sortKey="activo"
                      activeKey={catSortKey}
                      direction={catSortDir}
                      onSort={toggleCatSort}
                      align="center"
                    />
                    <SortableHeader
                      label="Fecha de Creación"
                      sortKey="created_at"
                      activeKey={catSortKey}
                      direction={catSortDir}
                      onSort={toggleCatSort}
                    />
                    {isAdmin && (
                      <th className="px-4 py-2.5 text-right font-semibold text-[#64748B]">
                        Acciones
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sortedCategories.map((cat) => (
                    <tr
                      key={cat.id}
                      className={`hover:bg-slate-50 ${!cat.activo ? 'bg-slate-50/70 opacity-65' : ''}`}
                    >
                      <td className="px-4 py-3 font-semibold text-[#0F172A]">{cat.nombre}</td>
                      <td className="px-4 py-3 text-center font-bold tabular-nums text-[#4338CA]">
                        {cat.total_productos}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <StatusBadge
                          label={cat.activo ? 'Activa' : 'Inactiva'}
                          variant={cat.activo ? 'emerald' : 'slate'}
                        />
                      </td>
                      <td className="px-4 py-3 text-slate-600">{formatDateTime(cat.created_at)}</td>
                      {isAdmin && (
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCategory(cat);
                                setCategoryModalOpen(true);
                              }}
                              className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                            >
                              <Edit3 className="h-3 w-3" />
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleToggleCategoryStatus(cat)}
                              className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-semibold ${
                                cat.activo
                                  ? 'border-red-200 text-red-700 hover:bg-red-50'
                                  : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                              }`}
                            >
                              <Power className="h-3 w-3" />
                              {cat.activo ? 'Desactivar' : 'Activar'}
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </>
      )}

      {/* Modales limpios de primer nivel */}
      <ProductFormModal
        isOpen={productModalOpen}
        editingProduct={editingProduct}
        categories={categories}
        tasaBcv={tasaBcv}
        onClose={() => setProductModalOpen(false)}
        onSaved={async (msg) => {
          setFeedback(msg);
          await loadCatalog();
        }}
      />

      <CategoryFormModal
        isOpen={categoryModalOpen}
        editingCategory={editingCategory}
        onClose={() => setCategoryModalOpen(false)}
        onSaved={async (msg) => {
          setFeedback(msg);
          await loadCatalog();
        }}
      />
    </div>
  );
}
