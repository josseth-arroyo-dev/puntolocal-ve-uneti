import {
  CreditCard,
  LayoutGrid,
  List,
  Minus,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ConfirmedPaymentPayload,
  ProcessPaymentModal,
} from '../components/pos/ProcessPaymentModal';
import { SaleReceiptPrint } from '../components/receipts/SaleReceiptPrint';
import { AlertBanner } from '../components/ui/AlertBanner';
import { EmptyState } from '../components/ui/EmptyState';
import { ProductThumbnail } from '../components/ui/ProductThumbnail';
import { PriceTypeBadge, StockAlertBadge } from '../components/ui/StatusBadge';
import { useAuth } from '../context/useAuth';
import { catalogApi } from '../services/catalog.api';
import { getErrorMessage } from '../services/httpClient';
import { salesApi } from '../services/sales.api';
import { Category, PaymentMethod, Product, SaleDetail } from '../types/api';
import { formatBs, formatRate, formatUsd, round2 } from '../utils/format';

interface CartItem {
  product: Product;
  cantidad: number;
}

type ViewMode = 'cards' | 'list';

export function PosPage() {
  const { currentRate } = useAuth();
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filtros y modo de vista
  const [search, setSearch] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [viewMode, setViewMode] = useState<ViewMode>('cards');

  // Carrito
  const [cart, setCart] = useState<CartItem[]>([]);

  // Modal Procesar Pago
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [submittingSale, setSubmittingSale] = useState(false);
  const [modalApiError, setModalApiError] = useState<string | null>(null);

  // Comprobante recién emitido
  const [completedSale, setCompletedSale] = useState<SaleDetail | null>(null);

  const loadPosData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [prods, cats, methods] = await Promise.all([
        catalogApi.listProducts(),
        catalogApi.listCategories(),
        catalogApi.listPaymentMethods(),
      ]);
      setProducts(prods);
      setCategories(cats);
      setPaymentMethods(methods);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPosData();
  }, [loadPosData]);

  const filteredProducts = useMemo(() => {
    const term = search.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCategoryId && p.category_id !== Number(selectedCategoryId)) {
        return false;
      }
      if (!term) return true;
      return p.sku.toLowerCase().includes(term) || p.nombre.toLowerCase().includes(term);
    });
  }, [products, search, selectedCategoryId]);

  const tasaBcv = currentRate?.tasa_bs_por_usd ?? products[0]?.tasa_bcv_aplicada ?? 0;

  const cartTotals = useMemo(() => {
    const totalUnits = cart.reduce((acc, item) => acc + item.cantidad, 0);
    const totalBs = round2(
      cart.reduce((acc, item) => acc + round2(item.cantidad * item.product.precio_bs), 0),
    );
    const totalUsd = round2(
      cart.reduce(
        (acc, item) => acc + round2(item.cantidad * item.product.precio_usd_referencia),
        0,
      ),
    );
    return { totalUnits, totalBs, totalUsd };
  }, [cart]);

  // Atajos de teclado reales: F4 enfoca el buscador, F2 abre el modal Procesar Pago
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (completedSale || paymentModalOpen) return;
      if (e.key === 'F4') {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      } else if (e.key === 'F2' && cart.length > 0) {
        e.preventDefault();
        setModalApiError(null);
        setPaymentModalOpen(true);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [completedSale, paymentModalOpen, cart.length]);

  function addToCart(product: Product) {
    setError(null);
    if (product.stock_actual <= 0) {
      setError(`"${product.nombre}" está agotado.`);
      return;
    }

    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        if (existing.cantidad >= product.stock_actual) {
          setError(
            `Stock máximo alcanzado para "${product.nombre}" (${product.stock_actual} und.).`,
          );
          return prev;
        }
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, cantidad: i.cantidad + 1 } : i,
        );
      }
      return [...prev, { product, cantidad: 1 }];
    });
  }

  function updateQuantity(productId: number, delta: number) {
    setError(null);
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.product.id !== productId) return item;
          const nextQty = item.cantidad + delta;
          if (nextQty > item.product.stock_actual) {
            setError(
              `Stock máximo disponible para "${item.product.nombre}": ${item.product.stock_actual} und.`,
            );
            return item;
          }
          return { ...item, cantidad: nextQty };
        })
        .filter((item) => item.cantidad > 0),
    );
  }

  function removeFromCart(productId: number) {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  }

  function clearCart() {
    setCart([]);
    setError(null);
  }

  async function handleConfirmSaleFromModal(payload: {
    cliente_nombre: string;
    cliente_documento: string | null;
    pagos: ConfirmedPaymentPayload[];
  }) {
    setSubmittingSale(true);
    setModalApiError(null);
    try {
      const created = await salesApi.create({
        cliente_nombre: payload.cliente_nombre,
        cliente_documento: payload.cliente_documento,
        items: cart.map((item) => ({
          product_id: item.product.id,
          cantidad: item.cantidad,
        })),
        pagos: payload.pagos,
      });

      setPaymentModalOpen(false);
      setCompletedSale(created);
      setCart([]);
      await loadPosData();
    } catch (err) {
      setModalApiError(getErrorMessage(err));
    } finally {
      setSubmittingSale(false);
    }
  }

  if (completedSale) {
    return (
      <div className="space-y-4">
        <AlertBanner
          type="success"
          message={`Venta ${completedSale.numero_comprobante} registrada con éxito. Stock actualizado atómicamente.`}
        />
        <SaleReceiptPrint
          sale={completedSale}
          onBack={() => setCompletedSale(null)}
          backLabel="Nueva venta en mostrador"
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 lg:h-[calc(100vh-6rem)] lg:overflow-hidden">
      {/* Cabecera compacta */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
          <h1 className="text-lg font-bold text-[#0F172A]">Punto de Venta (POS)</h1>
          <p className="text-xs text-[#64748B]">
            Tasa aplicada:{' '}
            <strong className="tabular-nums text-[#0F172A]">
              {tasaBcv > 0 ? formatRate(tasaBcv) : '—'}
            </strong>{' '}
            · Cobro rápido bi-monetario (VES / USD)
          </p>
        </div>

        <div className="hidden items-center gap-2 text-[11px] text-slate-500 sm:flex">
          <span className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono font-semibold text-slate-700">
            F4
          </span>
          <span>Buscar</span>
          <span className="ml-1 rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono font-semibold text-slate-700">
            F2
          </span>
          <span>Procesar pago</span>
        </div>
      </div>

      {error && (
        <div className="shrink-0">
          <AlertBanner type="error" message={error} onClose={() => setError(null)} />
        </div>
      )}

      {/* Workspace principal a 2 columnas con altura controlada al viewport */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Columna izquierda: Buscador + Chips + Catálogo con scroll interno */}
        <section className="flex min-h-0 flex-col gap-2.5 xl:col-span-8">
          <div className="shrink-0 space-y-2 rounded-xl border border-[#E2E8F0] bg-white p-3 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[200px] flex-1">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar por SKU o nombre..."
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-14 text-xs text-[#0F172A] placeholder:text-slate-400 focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-[#EEF2FF]"
                />
                <div className="absolute right-2 top-1.5 flex items-center gap-1">
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                      aria-label="Limpiar búsqueda"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <span className="hidden rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-500 sm:inline">
                    F4
                  </span>
                </div>
              </div>

              <div
                className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5"
                role="group"
                aria-label="Modo de visualización"
              >
                <button
                  type="button"
                  onClick={() => setViewMode('cards')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                    viewMode === 'cards'
                      ? 'bg-[#4F46E5] text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  Tarjetas
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                    viewMode === 'list'
                      ? 'bg-[#4F46E5] text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <List className="h-3.5 w-3.5" />
                  Lista
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedCategoryId('')}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                    selectedCategoryId === ''
                      ? 'bg-[#4F46E5] text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Todos ({products.length})
                </button>
                {categories.map((cat) => {
                  const active = selectedCategoryId === String(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategoryId(active ? '' : String(cat.id))}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                        active
                          ? 'bg-[#4F46E5] text-white'
                          : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {cat.nombre}
                    </button>
                  );
                })}
              </div>

              <span className="text-[11px] text-[#64748B]">
                <strong className="text-[#0F172A]">{filteredProducts.length}</strong> artículos
              </span>
            </div>
          </div>

          {/* Área de catálogo con scroll propio en escritorio */}
          <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
            {loading ? (
              <p className="py-10 text-center text-sm text-slate-500">Cargando catálogo POS...</p>
            ) : filteredProducts.length === 0 ? (
              <EmptyState
                title="Sin coincidencias"
                description="Prueba con otro SKU, nombre de artículo o categoría."
              />
            ) : viewMode === 'cards' ? (
              <div className="grid grid-cols-1 gap-2.5 pb-2 sm:grid-cols-2 2xl:grid-cols-3">
                {filteredProducts.map((product) => {
                  const outOfStock = product.stock_actual <= 0;
                  const inCart = cart.find((i) => i.product.id === product.id);
                  return (
                    <div
                      key={product.id}
                      className={`flex flex-col justify-between rounded-xl border bg-white p-3 transition ${
                        outOfStock
                          ? 'border-slate-200 bg-slate-50 opacity-65'
                          : 'border-[#E2E8F0] hover:border-slate-300 hover:shadow-sm'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <ProductThumbnail
                          src={product.imagen_url}
                          alt={product.nombre}
                          size="md"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate font-mono text-[10px] font-medium uppercase tracking-wide text-[#64748B]">
                              {product.sku}
                            </span>
                            <PriceTypeBadge type={product.tipo_precio} />
                          </div>
                          <h3 className="mt-0.5 line-clamp-2 text-xs font-bold leading-snug text-[#0F172A]">
                            {product.nombre}
                          </h3>
                          <p className="truncate text-[11px] text-[#64748B]">
                            {product.categoria_nombre}
                          </p>
                        </div>
                      </div>

                      <div className="mt-2.5 flex items-end justify-between gap-2 border-t border-slate-100 pt-2">
                        <div>
                          <div className="text-base font-bold leading-tight tabular-nums text-[#0F172A]">
                            {formatBs(product.precio_bs)}
                          </div>
                          <div className="text-xs font-semibold tabular-nums text-[#4F46E5]">
                            {formatUsd(product.precio_usd_referencia)}{' '}
                            <span className="text-[10px] font-normal text-slate-400">ref</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <div className="text-right">
                            <div
                              className={`text-[11px] font-semibold tabular-nums ${
                                product.nivel_alerta === 'AGOTADO'
                                  ? 'text-red-600'
                                  : product.nivel_alerta === 'BAJO_STOCK'
                                    ? 'text-[#B45309]'
                                    : 'text-[#059669]'
                              }`}
                            >
                              {outOfStock ? 'Agotado' : `Disp: ${product.stock_actual}`}
                            </div>
                            {inCart && (
                              <div className="text-[10px] font-semibold text-[#4F46E5]">
                                En carrito: {inCart.cantidad}
                              </div>
                            )}
                          </div>

                          <button
                            type="button"
                            disabled={outOfStock}
                            onClick={() => addToCart(product)}
                            aria-label={`Agregar ${product.nombre} al carrito`}
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#4F46E5] text-white transition hover:bg-[#4338CA] active:scale-95 disabled:cursor-not-allowed disabled:bg-slate-300"
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[#64748B]">
                        <th className="px-3 py-2 font-semibold">Artículo</th>
                        <th className="px-3 py-2 font-semibold">Regla</th>
                        <th className="px-3 py-2 text-right font-semibold">Precio Bs. / USD</th>
                        <th className="px-3 py-2 text-center font-semibold">Stock</th>
                        <th className="px-3 py-2 text-right font-semibold">Añadir</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredProducts.map((product) => {
                        const outOfStock = product.stock_actual <= 0;
                        const inCart = cart.find((i) => i.product.id === product.id);
                        return (
                          <tr
                            key={product.id}
                            className={`hover:bg-slate-50 ${outOfStock ? 'opacity-60' : ''}`}
                          >
                            <td className="px-3 py-2">
                              <div className="flex items-center gap-2.5">
                                <ProductThumbnail
                                  src={product.imagen_url}
                                  alt={product.nombre}
                                  size="sm"
                                />
                                <div className="min-w-0">
                                  <div className="font-semibold text-[#0F172A]">
                                    {product.nombre}
                                  </div>
                                  <div className="flex items-center gap-1.5 text-[11px] text-[#64748B]">
                                    <span className="font-mono uppercase">{product.sku}</span>
                                    <span>·</span>
                                    <span>{product.categoria_nombre}</span>
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="px-3 py-2">
                              <PriceTypeBadge type={product.tipo_precio} />
                            </td>
                            <td className="px-3 py-2 text-right tabular-nums">
                              <div className="font-bold text-[#0F172A]">
                                {formatBs(product.precio_bs)}
                              </div>
                              <div className="text-[11px] font-semibold text-[#4F46E5]">
                                {formatUsd(product.precio_usd_referencia)}
                              </div>
                            </td>
                            <td className="px-3 py-2 text-center">
                              <div className="flex flex-col items-center gap-0.5">
                                <StockAlertBadge level={product.nivel_alerta} />
                                <span className="text-[11px] font-semibold tabular-nums text-slate-600">
                                  {product.stock_actual} und.
                                  {inCart ? ` (${inCart.cantidad})` : ''}
                                </span>
                              </div>
                            </td>
                            <td className="px-3 py-2 text-right">
                              <button
                                type="button"
                                disabled={outOfStock}
                                onClick={() => addToCart(product)}
                                aria-label={`Agregar ${product.nombre}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#4F46E5] text-white transition hover:bg-[#4338CA] disabled:cursor-not-allowed disabled:bg-slate-300"
                              >
                                <Plus className="h-4 w-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Columna derecha: SOLO Carrito de Compra (3 bloques limpios, pie siempre visible) */}
        <aside className="flex min-h-[340px] flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-sm xl:col-span-4 lg:min-h-0">
          {/* Bloque 1: Cabecera */}
          <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-4 py-3">
            <div className="flex items-center gap-2">
              <ShoppingCart className="h-4 w-4 text-[#4F46E5]" />
              <h2 className="text-sm font-bold text-[#0F172A]">Carrito de Compra</h2>
              <span className="rounded-full bg-[#EEF2FF] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#4338CA]">
                {cart.length} {cart.length === 1 ? 'ítem' : 'ítems'} ({cartTotals.totalUnits} und)
              </span>
            </div>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={clearCart}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50"
              >
                <Trash2 className="h-3 w-3" />
                Vaciar
              </button>
            )}
          </div>

          {/* Bloque 2: Lista de ítems con scroll interno controlado */}
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-2.5">
            {cart.length === 0 ? (
              <div className="flex h-full min-h-[160px] flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 px-4 text-center text-xs text-slate-500">
                <ShoppingCart className="mb-2 h-7 w-7 text-slate-300" />
                <p>El carrito está vacío.</p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Haz clic en <strong className="text-[#4F46E5]">+</strong> en cualquier artículo
                  para empezar.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {cart.map((item) => (
                  <li key={item.product.id} className="flex items-center gap-2.5 py-2.5">
                    <ProductThumbnail
                      src={item.product.imagen_url}
                      alt={item.product.nombre}
                      size="sm"
                    />

                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-semibold text-[#0F172A]">
                        {item.product.nombre}
                      </div>
                      <div className="text-[11px] tabular-nums text-[#64748B]">
                        {formatBs(item.product.precio_bs)} c/u ·{' '}
                        <span className="text-[#4F46E5]">
                          {formatUsd(item.product.precio_usd_referencia)}
                        </span>
                      </div>

                      <div className="mt-1.5 flex items-center justify-between gap-2">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.product.id, -1)}
                            className="flex h-6 w-6 items-center justify-center rounded border border-slate-300 text-slate-700 hover:bg-slate-100"
                            aria-label="Restar unidad"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-6 text-center text-xs font-bold tabular-nums">
                            {item.cantidad}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.product.id, 1)}
                            className="flex h-6 w-6 items-center justify-center rounded border border-slate-300 text-slate-700 hover:bg-slate-100"
                            aria-label="Sumar unidad"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>

                        <div className="text-right tabular-nums">
                          <div className="text-xs font-bold text-[#0F172A]">
                            {formatBs(round2(item.cantidad * item.product.precio_bs))}
                          </div>
                          <div className="text-[10px] text-[#64748B]">
                            {formatUsd(round2(item.cantidad * item.product.precio_usd_referencia))}
                          </div>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeFromCart(item.product.id)}
                      className="self-start rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      aria-label="Quitar artículo"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Bloque 3: Pie fijo con totales #0F172A y botón Procesar Pago (F2) */}
          <div className="shrink-0 space-y-3 border-t border-slate-200 bg-white p-4">
            <div className="flex items-end justify-between rounded-xl bg-[#0F172A] px-4 py-3 text-white">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Total a Pagar (VES)
                </div>
                <div className="text-2xl font-bold leading-tight tabular-nums text-white">
                  {formatBs(cartTotals.totalBs)}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Ref. Divisas
                </div>
                <div className="text-base font-semibold tabular-nums text-[#818CF8]">
                  {formatUsd(cartTotals.totalUsd)} USD
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={cart.length === 0}
              onClick={() => {
                setModalApiError(null);
                setPaymentModalOpen(true);
              }}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#10B981] text-sm font-bold text-white shadow-sm transition hover:bg-[#059669] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <CreditCard className="h-4 w-4" />
              Procesar Pago (F2)
            </button>
          </div>
        </aside>
      </div>

      {/* Modal único de primer nivel para Cliente y Métodos de Pago */}
      <ProcessPaymentModal
        isOpen={paymentModalOpen}
        totalBs={cartTotals.totalBs}
        totalUsd={cartTotals.totalUsd}
        tasaBcv={tasaBcv}
        itemCount={cart.length}
        unitCount={cartTotals.totalUnits}
        paymentMethods={paymentMethods}
        submitting={submittingSale}
        apiError={modalApiError}
        onClearApiError={() => setModalApiError(null)}
        onClose={() => setPaymentModalOpen(false)}
        onConfirmSale={handleConfirmSaleFromModal}
      />
    </div>
  );
}
