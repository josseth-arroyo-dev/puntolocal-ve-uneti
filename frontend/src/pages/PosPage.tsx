import {
  CheckCircle2,
  Minus,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { SaleReceiptPrint } from '../components/receipts/SaleReceiptPrint';
import { AlertBanner } from '../components/ui/AlertBanner';
import { EmptyState } from '../components/ui/EmptyState';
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

interface PaymentLine {
  key: string;
  payment_method_id: number;
  monto_original: string;
  referencia: string;
}

export function PosPage() {
  const { currentRate } = useAuth();

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filtros de búsqueda rápida
  const [search, setSearch] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');

  // Carrito y cliente
  const [cart, setCart] = useState<CartItem[]>([]);
  const [clienteNombre, setClienteNombre] = useState('Consumidor Final');
  const [clienteDocumento, setClienteDocumento] = useState('');

  // Pagos simples o mixtos
  const [payments, setPayments] = useState<PaymentLine[]>([]);
  const [submitting, setSubmitting] = useState(false);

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
      if (methods.length > 0) {
        setPayments((prev) =>
          prev.length > 0
            ? prev
            : [
                {
                  key: 'pay-initial',
                  payment_method_id: methods[0].id,
                  monto_original: '',
                  referencia: '',
                },
              ],
        );
      }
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
    const totalBs = round2(
      cart.reduce((acc, item) => acc + round2(item.cantidad * item.product.precio_bs), 0),
    );
    const totalUsd = round2(
      cart.reduce(
        (acc, item) => acc + round2(item.cantidad * item.product.precio_usd_referencia),
        0,
      ),
    );
    return { totalBs, totalUsd };
  }, [cart]);

  const paymentSummary = useMemo(() => {
    let totalPagadoBs = 0;
    for (const line of payments) {
      const method = paymentMethods.find((m) => m.id === line.payment_method_id);
      const amount = Number(line.monto_original.replace(',', '.'));
      if (!method || !Number.isFinite(amount) || amount <= 0) continue;
      const eqBs = method.moneda === 'VES' ? round2(amount) : round2(amount * tasaBcv);
      totalPagadoBs = round2(totalPagadoBs + eqBs);
    }
    const restanteBs = round2(Math.max(0, cartTotals.totalBs - totalPagadoBs));
    const vueltoBs = round2(Math.max(0, totalPagadoBs - cartTotals.totalBs));
    const cubierto = cartTotals.totalBs > 0 && round2(totalPagadoBs + 0.01) >= cartTotals.totalBs;
    return { totalPagadoBs, restanteBs, vueltoBs, cubierto };
  }, [payments, paymentMethods, tasaBcv, cartTotals.totalBs]);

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
          setError(`Stock máximo alcanzado para "${product.nombre}" (${product.stock_actual} und.).`);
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

  function addPaymentLine() {
    if (paymentMethods.length === 0) return;
    setPayments((prev) => [
      ...prev,
      {
        key: `pay-${Date.now()}-${prev.length}`,
        payment_method_id: paymentMethods[0].id,
        monto_original: '',
        referencia: '',
      },
    ]);
  }

  function updatePaymentLine(key: string, patch: Partial<PaymentLine>) {
    setPayments((prev) => prev.map((line) => (line.key === key ? { ...line, ...patch } : line)));
  }

  function removePaymentLine(key: string) {
    setPayments((prev) => (prev.length <= 1 ? prev : prev.filter((line) => line.key !== key)));
  }

  function fillRemainingInLine(key: string) {
    const line = payments.find((l) => l.key === key);
    if (!line) return;
    const method = paymentMethods.find((m) => m.id === line.payment_method_id);
    if (!method || cartTotals.totalBs <= 0) return;

    // Calcular total pagado en otras líneas
    let othersBs = 0;
    for (const other of payments) {
      if (other.key === key) continue;
      const otherMethod = paymentMethods.find((m) => m.id === other.payment_method_id);
      const amt = Number(other.monto_original.replace(',', '.'));
      if (!otherMethod || !Number.isFinite(amt) || amt <= 0) continue;
      othersBs = round2(
        othersBs + (otherMethod.moneda === 'VES' ? round2(amt) : round2(amt * tasaBcv)),
      );
    }

    const neededBs = round2(Math.max(0, cartTotals.totalBs - othersBs));
    if (neededBs <= 0) return;

    const fillAmount =
      method.moneda === 'VES' ? neededBs : tasaBcv > 0 ? round2(neededBs / tasaBcv) : 0;
    updatePaymentLine(key, { monto_original: fillAmount.toFixed(2) });
  }

  async function handleConfirmSale(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (cart.length === 0) {
      setError('Agrega al menos un producto al carrito antes de cobrar.');
      return;
    }

    const validPayments = payments
      .map((line) => {
        const method = paymentMethods.find((m) => m.id === line.payment_method_id);
        const amount = Number(line.monto_original.replace(',', '.'));
        if (!method || !Number.isFinite(amount) || amount <= 0) return null;
        return {
          payment_method_id: method.id,
          moneda: method.moneda,
          monto_original: round2(amount),
          referencia: line.referencia.trim() || null,
        };
      })
      .filter((p): p is NonNullable<typeof p> => p !== null);

    if (validPayments.length === 0) {
      setError('Ingresa al menos un monto de pago mayor a 0.');
      return;
    }

    if (!paymentSummary.cubierto) {
      setError(
        `El monto pagado aún no cubre el total de la venta. Faltante: ${formatBs(paymentSummary.restanteBs)}.`,
      );
      return;
    }

    setSubmitting(true);
    try {
      const created = await salesApi.create({
        cliente_nombre: clienteNombre.trim() || 'Consumidor Final',
        cliente_documento: clienteDocumento.trim() || null,
        items: cart.map((item) => ({
          product_id: item.product.id,
          cantidad: item.cantidad,
        })),
        pagos: validPayments,
      });

      setCompletedSale(created);
      setCart([]);
      setClienteNombre('Consumidor Final');
      setClienteDocumento('');
      if (paymentMethods.length > 0) {
        setPayments([
          {
            key: `pay-${Date.now()}`,
            payment_method_id: paymentMethods[0].id,
            monto_original: '',
            referencia: '',
          },
        ]);
      }
      await loadPosData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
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
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Punto de Venta (POS)</h1>
          <p className="text-xs text-slate-600">
            Tasa activa aplicada: <strong>{tasaBcv > 0 ? formatRate(tasaBcv) : '—'}</strong> ·
            Pagos simples o combinados (VES / USD)
          </p>
        </div>
      </div>

      {error && <AlertBanner type="error" message={error} onClose={() => setError(null)} />}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Catálogo rápido */}
        <section className="space-y-4 xl:col-span-7">
          <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar rápido por SKU o nombre del artículo..."
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <select
              value={selectedCategoryId}
              onChange={(e) => setSelectedCategoryId(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none sm:w-52"
            >
              <option value="">Todas las categorías</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.nombre}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <p className="py-10 text-center text-sm text-slate-500">Cargando catálogo POS...</p>
          ) : filteredProducts.length === 0 ? (
            <EmptyState
              title="Sin coincidencias"
              description="Prueba con otro término de búsqueda o categoría."
            />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {filteredProducts.map((product) => {
                const outOfStock = product.stock_actual <= 0;
                const inCart = cart.find((i) => i.product.id === product.id);
                return (
                  <button
                    key={product.id}
                    type="button"
                    disabled={outOfStock}
                    onClick={() => addToCart(product)}
                    className={`flex flex-col justify-between rounded-xl border p-4 text-left transition ${
                      outOfStock
                        ? 'cursor-not-allowed border-slate-200 bg-slate-100 opacity-65'
                        : 'border-slate-200 bg-white hover:border-indigo-400 hover:shadow-sm'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[11px] font-mono text-slate-500">{product.sku}</span>
                        <PriceTypeBadge type={product.tipo_precio} />
                      </div>
                      <h3 className="mt-1 text-sm font-semibold text-slate-900">
                        {product.nombre}
                      </h3>
                      <p className="text-[11px] text-slate-500">{product.categoria_nombre}</p>
                    </div>

                    <div className="mt-3 flex items-end justify-between border-t border-slate-100 pt-2.5">
                      <div>
                        <div className="text-base font-bold text-slate-900">
                          {formatBs(product.precio_bs)}
                        </div>
                        <div className="text-xs font-medium text-indigo-700">
                          {formatUsd(product.precio_usd_referencia)}
                        </div>
                      </div>
                      <div className="text-right">
                        <StockAlertBadge level={product.nivel_alerta} />
                        <div className="mt-1 text-[11px] text-slate-600">
                          Stock: <strong>{product.stock_actual}</strong>
                          {inCart ? ` (En carrito: ${inCart.cantidad})` : ''}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Carrito y constructor de pagos */}
        <section className="xl:col-span-5">
          <form
            onSubmit={handleConfirmSale}
            className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <ShoppingCart className="h-5 w-5 text-indigo-600" />
                <h2 className="text-base font-bold text-slate-900">Carrito de Compra</h2>
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                {cart.reduce((acc, i) => acc + i.cantidad, 0)} und.
              </span>
            </div>

            {cart.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500">
                Haz clic en los artículos de la izquierda para agregarlos al carrito.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {cart.map((item) => (
                  <li key={item.product.id} className="flex items-center justify-between gap-2 py-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-semibold text-slate-900">
                        {item.product.nombre}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {formatBs(item.product.precio_bs)} ({formatUsd(item.product.precio_usd_referencia)}) c/u
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.product.id, -1)}
                        className="rounded border border-slate-300 p-1 text-slate-700 hover:bg-slate-100"
                        aria-label="Restar unidad"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-7 text-center text-xs font-bold">{item.cantidad}</span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.product.id, 1)}
                        className="rounded border border-slate-300 p-1 text-slate-700 hover:bg-slate-100"
                        aria-label="Sumar unidad"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.product.id)}
                        className="ml-1 rounded p-1 text-red-500 hover:bg-red-50"
                        aria-label="Eliminar del carrito"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="w-24 text-right text-xs font-bold text-slate-900">
                      {formatBs(round2(item.cantidad * item.product.precio_bs))}
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {/* Totales */}
            <div className="rounded-lg bg-slate-900 p-4 text-white">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span>Total en Bolívares</span>
                <span className="text-lg font-bold text-white">{formatBs(cartTotals.totalBs)}</span>
              </div>
              <div className="mt-1 flex items-center justify-between text-xs text-slate-300">
                <span>Total Referencial USD</span>
                <span className="text-sm font-semibold text-indigo-300">
                  {formatUsd(cartTotals.totalUsd)}
                </span>
              </div>
            </div>

            {/* Datos opcionales del cliente */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Cliente</label>
                <input
                  type="text"
                  value={clienteNombre}
                  onChange={(e) => setClienteNombre(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Cédula / RIF (opcional)
                </label>
                <input
                  type="text"
                  value={clienteDocumento}
                  onChange={(e) => setClienteDocumento(e.target.value)}
                  placeholder="V-00000000"
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Constructor de pagos simples/mixtos */}
            <div className="space-y-2.5 border-t border-slate-100 pt-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                  Métodos de Pago (Simple o Mixto)
                </h3>
                <button
                  type="button"
                  onClick={addPaymentLine}
                  className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Agregar pago
                </button>
              </div>

              {payments.map((line) => {
                const method = paymentMethods.find((m) => m.id === line.payment_method_id);
                const parsedAmt = Number(line.monto_original.replace(',', '.'));
                const eqBs =
                  method && Number.isFinite(parsedAmt) && parsedAmt > 0
                    ? method.moneda === 'USD'
                      ? round2(parsedAmt * tasaBcv)
                      : round2(parsedAmt)
                    : 0;

                return (
                  <div
                    key={line.key}
                    className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3"
                  >
                    <div className="flex items-center gap-2">
                      <select
                        value={line.payment_method_id}
                        onChange={(e) =>
                          updatePaymentLine(line.key, {
                            payment_method_id: Number(e.target.value),
                          })
                        }
                        className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none"
                      >
                        {paymentMethods.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.nombre} ({m.moneda})
                          </option>
                        ))}
                      </select>

                      {payments.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removePaymentLine(line.key)}
                          className="rounded p-1 text-red-500 hover:bg-red-100"
                          aria-label="Quitar método de pago"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div>
                        <div className="flex items-center justify-between">
                          <label className="text-[11px] font-semibold text-slate-600">
                            Monto ({method?.moneda ?? 'VES'})
                          </label>
                          <button
                            type="button"
                            onClick={() => fillRemainingInLine(line.key)}
                            className="text-[11px] font-semibold text-indigo-600 hover:underline"
                          >
                            Completar saldo
                          </button>
                        </div>
                        <input
                          type="number"
                          step="0.01"
                          min="0.01"
                          value={line.monto_original}
                          onChange={(e) =>
                            updatePaymentLine(line.key, { monto_original: e.target.value })
                          }
                          placeholder="0.00"
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                        />
                        {method?.moneda === 'USD' && eqBs > 0 && (
                          <p className="mt-0.5 text-[11px] text-indigo-700">
                            Equivale a {formatBs(eqBs)}
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="text-[11px] font-semibold text-slate-600">
                          Referencia {method?.requiere_referencia ? '(sugerida)' : '(opcional)'}
                        </label>
                        <input
                          type="text"
                          value={line.referencia}
                          onChange={(e) =>
                            updatePaymentLine(line.key, { referencia: e.target.value })
                          }
                          placeholder="N° confirmación / lote"
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Resumen de cuadre */}
              <div className="space-y-1 rounded-lg border border-slate-200 bg-white p-3 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Total abonado (Bs.)</span>
                  <span className="font-semibold text-slate-900">
                    {formatBs(paymentSummary.totalPagadoBs)}
                  </span>
                </div>
                {paymentSummary.restanteBs > 0.01 ? (
                  <div className="flex justify-between font-semibold text-amber-700">
                    <span>Faltante por cubrir</span>
                    <span>{formatBs(paymentSummary.restanteBs)}</span>
                  </div>
                ) : (
                  <div className="flex justify-between font-semibold text-emerald-700">
                    <span>Vuelto en Bs.</span>
                    <span>{formatBs(paymentSummary.vueltoBs)}</span>
                  </div>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || cart.length === 0 || !paymentSummary.cubierto}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 py-3 text-sm font-bold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              {submitting ? 'Registrando venta...' : 'Confirmar Venta y Emitir Comprobante'}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
