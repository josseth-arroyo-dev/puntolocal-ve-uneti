import { AlertTriangle, ArrowDownUp, History, PlusCircle } from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { AlertBanner } from '../components/ui/AlertBanner';
import { EmptyState } from '../components/ui/EmptyState';
import { MovementTypeBadge, StockAlertBadge } from '../components/ui/StatusBadge';
import { catalogApi } from '../services/catalog.api';
import { getErrorMessage } from '../services/httpClient';
import { inventoryApi } from '../services/inventory.api';
import { InventoryMovement, InventoryMovementType, Product } from '../types/api';
import { formatDateTime } from '../utils/format';

type ActiveTab = 'alerts' | 'movement' | 'kardex';

export function InventoryPage() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('alerts');
  const [products, setProducts] = useState<Product[]>([]);
  const [alerts, setAlerts] = useState<Product[]>([]);
  const [movements, setMovements] = useState<InventoryMovement[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Formulario inline de movimiento manual (ENTRADA / AJUSTE)
  const [movProductId, setMovProductId] = useState('');
  const [movType, setMovType] = useState<'ENTRADA' | 'AJUSTE'>('ENTRADA');
  const [movQty, setMovQty] = useState('');
  const [movReason, setMovReason] = useState('');
  const [savingMov, setSavingMov] = useState(false);

  // Filtros Kardex
  const [kardexProductId, setKardexProductId] = useState('');
  const [kardexTipo, setKardexTipo] = useState('');
  const [kardexStart, setKardexStart] = useState('');
  const [kardexEnd, setKardexEnd] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [prods, alertList, movList] = await Promise.all([
        catalogApi.listProducts({ include_inactive: false }),
        catalogApi.listAlerts(),
        inventoryApi.listMovements({
          product_id: kardexProductId ? Number(kardexProductId) : undefined,
          tipo: (kardexTipo as InventoryMovementType) || undefined,
          fecha_inicio: kardexStart || undefined,
          fecha_fin: kardexEnd || undefined,
          limit: 150,
        }),
      ]);
      setProducts(prods);
      setAlerts(alertList);
      setMovements(movList);
      setMovProductId((prev) => prev || (prods[0] ? String(prods[0].id) : ''));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [kardexProductId, kardexTipo, kardexStart, kardexEnd]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function openReplenishFor(product: Product) {
    setMovProductId(String(product.id));
    setMovType('ENTRADA');
    setMovQty('');
    setMovReason(`Reposición de inventario — ${product.sku}`);
    setActiveTab('movement');
    setError(null);
  }

  async function handleSubmitMovement(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);

    const parsedQty = Number(movQty);
    if (!movProductId || !Number.isInteger(parsedQty) || parsedQty === 0) {
      setError('Selecciona un producto e ingresa una cantidad entera distinta de 0.');
      return;
    }

    setSavingMov(true);
    try {
      const created = await inventoryApi.createMovement({
        product_id: Number(movProductId),
        tipo: movType,
        cantidad: parsedQty,
        motivo: movReason.trim(),
      });
      setMovQty('');
      setMovReason('');
      setFeedback(
        `Movimiento ${created.tipo} registrado para "${created.producto_nombre}". Stock actualizado: ${created.stock_anterior} → ${created.stock_nuevo}.`,
      );
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSavingMov(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Inventario y Kardex</h1>
        <p className="text-xs text-slate-600">
          Alertas de reposición, entradas de mercancía, ajustes auditables e historial completo
        </p>
      </div>

      {error && <AlertBanner type="error" message={error} onClose={() => setError(null)} />}
      {feedback && (
        <AlertBanner type="success" message={feedback} onClose={() => setFeedback(null)} />
      )}

      {/* Pestañas limpias */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('alerts')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold ${
            activeTab === 'alerts'
              ? 'bg-slate-900 text-white'
              : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <AlertTriangle className="h-3.5 w-3.5" />
          Alertas de Reposición ({alerts.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('movement')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold ${
            activeTab === 'movement'
              ? 'bg-slate-900 text-white'
              : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <ArrowDownUp className="h-3.5 w-3.5" />
          Registrar Entrada / Ajuste
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('kardex')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold ${
            activeTab === 'kardex'
              ? 'bg-slate-900 text-white'
              : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <History className="h-3.5 w-3.5" />
          Kardex de Movimientos
        </button>
      </div>

      {/* Tab 1: Alertas */}
      {activeTab === 'alerts' && (
        <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
          {loading ? (
            <p className="py-10 text-center text-sm text-slate-500">Cargando alertas...</p>
          ) : alerts.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="Inventario saludable"
                description="No hay productos agotados ni por debajo del stock mínimo."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="px-4 py-3 font-semibold">Producto</th>
                    <th className="px-4 py-3 font-semibold">Categoría</th>
                    <th className="px-4 py-3 text-center font-semibold">Stock Actual</th>
                    <th className="px-4 py-3 text-center font-semibold">Stock Mínimo</th>
                    <th className="px-4 py-3 text-center font-semibold">Estado</th>
                    <th className="px-4 py-3 text-right font-semibold">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {alerts.map((product) => (
                    <tr key={product.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{product.nombre}</div>
                        <div className="font-mono text-[11px] text-slate-500">{product.sku}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{product.categoria_nombre}</td>
                      <td className="px-4 py-3 text-center font-bold text-slate-900">
                        {product.stock_actual}
                      </td>
                      <td className="px-4 py-3 text-center text-slate-600">
                        {product.stock_minimo}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <StockAlertBadge level={product.nivel_alerta} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openReplenishFor(product)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
                        >
                          <PlusCircle className="h-3.5 w-3.5" />
                          Cargar Entrada
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Tab 2: Registrar entrada o ajuste */}
      {activeTab === 'movement' && (
        <section className="max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900">
            Movimiento Manual de Inventario (Transaccional)
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Para <strong>ENTRADA</strong> ingresa un número positivo. Para <strong>AJUSTE</strong>{' '}
            puedes ingresar un número positivo o negativo (nunca menor al stock actual).
          </p>

          <form onSubmit={handleSubmitMovement} className="mt-4 space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Producto *</label>
              <select
                value={movProductId}
                onChange={(e) => setMovProductId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                required
              >
                <option value="">Selecciona un producto</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.sku} — {p.nombre} (Stock actual: {p.stock_actual})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Tipo de Movimiento *
                </label>
                <select
                  value={movType}
                  onChange={(e) => setMovType(e.target.value as 'ENTRADA' | 'AJUSTE')}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                >
                  <option value="ENTRADA">ENTRADA (Reposición / Compra)</option>
                  <option value="AJUSTE">AJUSTE (Conteo físico +/-)</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Cantidad (entero) *
                </label>
                <input
                  type="number"
                  step="1"
                  value={movQty}
                  onChange={(e) => setMovQty(e.target.value)}
                  placeholder={movType === 'ENTRADA' ? 'Ej. 25' : 'Ej. 5 o -3'}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                  required
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Motivo obligatorio *
              </label>
              <input
                type="text"
                minLength={3}
                value={movReason}
                onChange={(e) => setMovReason(e.target.value)}
                placeholder="Ej. Reposición factura proveedor #4421"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                required
              />
            </div>

            <button
              type="submit"
              disabled={savingMov}
              className="rounded-lg bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {savingMov ? 'Registrando...' : 'Guardar Movimiento en Kardex'}
            </button>
          </form>
        </section>
      )}

      {/* Tab 3: Kardex */}
      {activeTab === 'kardex' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
            <select
              value={kardexProductId}
              onChange={(e) => setKardexProductId(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              <option value="">Todos los productos</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.sku} — {p.nombre}
                </option>
              ))}
            </select>

            <select
              value={kardexTipo}
              onChange={(e) => setKardexTipo(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              <option value="">Todos los tipos</option>
              <option value="ENTRADA">Entrada</option>
              <option value="SALIDA_VENTA">Salida Venta</option>
              <option value="AJUSTE">Ajuste</option>
              <option value="ANULACION_VENTA">Anulación Venta</option>
            </select>

            <input
              type="date"
              value={kardexStart}
              onChange={(e) => setKardexStart(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              aria-label="Fecha inicio"
            />

            <input
              type="date"
              value={kardexEnd}
              onChange={(e) => setKardexEnd(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              aria-label="Fecha fin"
            />
          </div>

          <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
            {loading ? (
              <p className="py-10 text-center text-sm text-slate-500">Cargando kardex...</p>
            ) : movements.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="Sin movimientos registrados"
                  description="Los movimientos aparecerán aquí al cargar entradas, ajustes o realizar ventas."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="px-4 py-3 font-semibold">Fecha</th>
                      <th className="px-4 py-3 font-semibold">Producto</th>
                      <th className="px-4 py-3 font-semibold">Tipo</th>
                      <th className="px-4 py-3 text-center font-semibold">Cant.</th>
                      <th className="px-4 py-3 text-center font-semibold">Stock Ant. → Nuevo</th>
                      <th className="px-4 py-3 font-semibold">Motivo</th>
                      <th className="px-4 py-3 font-semibold">Usuario</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {movements.map((m) => (
                      <tr key={m.id} className="hover:bg-slate-50">
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                          {formatDateTime(m.created_at)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">{m.producto_nombre}</div>
                          <div className="font-mono text-[11px] text-slate-500">
                            {m.producto_sku}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <MovementTypeBadge type={m.tipo} />
                        </td>
                        <td
                          className={`px-4 py-3 text-center font-bold ${
                            m.cantidad > 0 ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {m.cantidad > 0 ? `+${m.cantidad}` : m.cantidad}
                        </td>
                        <td className="px-4 py-3 text-center text-slate-700">
                          {m.stock_anterior} → <strong>{m.stock_nuevo}</strong>
                        </td>
                        <td className="px-4 py-3 text-slate-700">{m.motivo}</td>
                        <td className="px-4 py-3 text-slate-600">
                          {m.usuario_nombre ?? m.usuario_username}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
