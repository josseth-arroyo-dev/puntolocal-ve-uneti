import { AlertTriangle, ArrowDownUp, History, PlusCircle } from 'lucide-react';
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { AlertBanner } from '../components/ui/AlertBanner';
import { EmptyState } from '../components/ui/EmptyState';
import { SearchableOption, SearchableSelect } from '../components/ui/SearchableSelect';
import { SortableHeader } from '../components/ui/SortableHeader';
import { MovementTypeBadge, StockAlertBadge } from '../components/ui/StatusBadge';
import { useTableSort } from '../components/ui/useTableSort';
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

  // Formulario de movimiento manual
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

  // Opciones SearchableSelect de productos (buscable por SKU y nombre)
  const productSelectOptions: SearchableOption[] = useMemo(
    () =>
      products.map((p) => ({
        value: String(p.id),
        label: p.nombre,
        subtitle: `${p.sku} · Stock actual: ${p.stock_actual} und.`,
        searchText: `${p.sku} ${p.nombre} ${p.categoria_nombre ?? ''}`,
      })),
    [products],
  );

  const kardexProductOptions: SearchableOption[] = useMemo(
    () => [{ value: '', label: 'Todos los productos' }, ...productSelectOptions],
    [productSelectOptions],
  );

  // Ordenamiento tabla Alertas
  const alertAccessors = useMemo(
    () => ({
      nombre: (p: Product) => p.nombre,
      categoria: (p: Product) => p.categoria_nombre ?? '',
      stock_actual: (p: Product) => p.stock_actual,
      stock_minimo: (p: Product) => p.stock_minimo,
      nivel_alerta: (p: Product) => p.nivel_alerta,
    }),
    [],
  );

  const {
    sortedItems: sortedAlerts,
    sortKey: alertSortKey,
    sortDirection: alertSortDir,
    toggleSort: toggleAlertSort,
  } = useTableSort(alerts, alertAccessors, 'stock_actual', 'asc');

  // Ordenamiento tabla Kardex
  const kardexAccessors = useMemo(
    () => ({
      created_at: (m: InventoryMovement) => m.created_at,
      producto: (m: InventoryMovement) => m.producto_nombre ?? '',
      tipo: (m: InventoryMovement) => m.tipo,
      cantidad: (m: InventoryMovement) => m.cantidad,
      stock_nuevo: (m: InventoryMovement) => m.stock_nuevo,
      usuario: (m: InventoryMovement) => m.usuario_nombre ?? m.usuario_username ?? '',
    }),
    [],
  );

  const {
    sortedItems: sortedMovements,
    sortKey: kardexSortKey,
    sortDirection: kardexSortDir,
    toggleSort: toggleKardexSort,
  } = useTableSort(movements, kardexAccessors, 'created_at', 'desc');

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
    <div className="flex flex-col gap-3.5 lg:h-full lg:overflow-hidden">
      <div className="shrink-0">
        <h1 className="text-lg font-bold text-[#0F172A]">Inventario y Kardex</h1>
        <p className="text-xs text-[#64748B]">
          Alertas de reposición, entradas de mercancía, ajustes auditables e historial completo
        </p>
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

      {/* Pestañas fijas */}
      <div className="flex shrink-0 flex-wrap gap-2 border-b border-slate-200 pb-2.5">
        <button
          type="button"
          onClick={() => setActiveTab('alerts')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
            activeTab === 'alerts'
              ? 'bg-[#0F172A] text-white'
              : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <AlertTriangle className="h-3.5 w-3.5" />
          Alertas de Reposición ({alerts.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('movement')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
            activeTab === 'movement'
              ? 'bg-[#0F172A] text-white'
              : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <ArrowDownUp className="h-3.5 w-3.5" />
          Registrar Entrada / Ajuste
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('kardex')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
            activeTab === 'kardex'
              ? 'bg-[#0F172A] text-white'
              : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <History className="h-3.5 w-3.5" />
          Kardex de Movimientos
        </button>
      </div>

      {/* Tab 1: Alertas */}
      {activeTab === 'alerts' && (
        <section className="min-h-0 flex-1 overflow-y-auto rounded-xl border border-[#E2E8F0] bg-white shadow-sm">
          {loading ? (
            <p className="py-10 text-center text-sm text-slate-500">Cargando alertas...</p>
          ) : sortedAlerts.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="Inventario saludable"
                description="No hay productos agotados ni por debajo del stock mínimo."
              />
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 z-10 bg-slate-50">
                <tr className="border-b border-slate-200">
                  <SortableHeader
                    label="Producto"
                    sortKey="nombre"
                    activeKey={alertSortKey}
                    direction={alertSortDir}
                    onSort={toggleAlertSort}
                  />
                  <SortableHeader
                    label="Categoría"
                    sortKey="categoria"
                    activeKey={alertSortKey}
                    direction={alertSortDir}
                    onSort={toggleAlertSort}
                  />
                  <SortableHeader
                    label="Stock Actual"
                    sortKey="stock_actual"
                    activeKey={alertSortKey}
                    direction={alertSortDir}
                    onSort={toggleAlertSort}
                    align="center"
                  />
                  <SortableHeader
                    label="Stock Mínimo"
                    sortKey="stock_minimo"
                    activeKey={alertSortKey}
                    direction={alertSortDir}
                    onSort={toggleAlertSort}
                    align="center"
                  />
                  <SortableHeader
                    label="Estado"
                    sortKey="nivel_alerta"
                    activeKey={alertSortKey}
                    direction={alertSortDir}
                    onSort={toggleAlertSort}
                    align="center"
                  />
                  <th className="px-4 py-2.5 text-right font-semibold text-[#64748B]">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sortedAlerts.map((product) => (
                  <tr key={product.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5">
                      <div className="font-semibold text-[#0F172A]">{product.nombre}</div>
                      <div className="font-mono text-[11px] text-[#64748B]">{product.sku}</div>
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">{product.categoria_nombre}</td>
                    <td className="px-4 py-2.5 text-center font-bold tabular-nums text-[#0F172A]">
                      {product.stock_actual}
                    </td>
                    <td className="px-4 py-2.5 text-center tabular-nums text-slate-600">
                      {product.stock_minimo}
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      <StockAlertBadge level={product.nivel_alerta} />
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => openReplenishFor(product)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#10B981] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#059669]"
                      >
                        <PlusCircle className="h-3.5 w-3.5" />
                        Cargar Entrada
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}

      {/* Tab 2: Registrar entrada o ajuste con SearchableSelect */}
      {activeTab === 'movement' && (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <section className="max-w-2xl rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-sm">
            <h2 className="text-sm font-bold text-[#0F172A]">
              Movimiento Manual de Inventario (Transaccional)
            </h2>
            <p className="mt-1 text-xs text-[#64748B]">
              Para <strong>ENTRADA</strong> ingresa un número positivo. Para <strong>AJUSTE</strong>{' '}
              puedes ingresar un número positivo o negativo (nunca menor al stock actual).
            </p>

            <form onSubmit={handleSubmitMovement} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Producto (buscar por SKU o nombre) *
                </label>
                <SearchableSelect
                  options={productSelectOptions}
                  value={movProductId}
                  onChange={setMovProductId}
                  placeholder="Selecciona un producto..."
                  searchPlaceholder="Escribir SKU o nombre del producto..."
                  clearable={false}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Tipo de Movimiento *
                  </label>
                  <select
                    value={movType}
                    onChange={(e) => setMovType(e.target.value as 'ENTRADA' | 'AJUSTE')}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs focus:border-[#4F46E5] focus:outline-none"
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
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs tabular-nums focus:border-[#4F46E5] focus:outline-none"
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
                  className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-[#4F46E5] focus:outline-none"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={savingMov}
                className="rounded-lg bg-[#0F172A] px-5 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
              >
                {savingMov ? 'Registrando...' : 'Guardar Movimiento en Kardex'}
              </button>
            </form>
          </section>
        </div>
      )}

      {/* Tab 3: Kardex con SearchableSelect y tabla ordenable */}
      {activeTab === 'kardex' && (
        <div className="flex min-h-0 flex-1 flex-col gap-3">
          <div className="grid shrink-0 grid-cols-1 gap-2.5 rounded-xl border border-[#E2E8F0] bg-white p-3 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
            <SearchableSelect
              options={kardexProductOptions}
              value={kardexProductId}
              onChange={setKardexProductId}
              placeholder="Todos los productos"
              searchPlaceholder="Buscar por SKU o nombre..."
              ariaLabel="Filtrar kardex por producto"
            />

            <select
              value={kardexTipo}
              onChange={(e) => setKardexTipo(e.target.value)}
              className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs"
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
              className="h-9 rounded-lg border border-slate-300 px-3 text-xs"
              aria-label="Fecha inicio"
            />

            <input
              type="date"
              value={kardexEnd}
              onChange={(e) => setKardexEnd(e.target.value)}
              className="h-9 rounded-lg border border-slate-300 px-3 text-xs"
              aria-label="Fecha fin"
            />
          </div>

          <section className="min-h-0 flex-1 overflow-y-auto rounded-xl border border-[#E2E8F0] bg-white shadow-sm">
            {loading ? (
              <p className="py-10 text-center text-sm text-slate-500">Cargando kardex...</p>
            ) : sortedMovements.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="Sin movimientos registrados"
                  description="Los movimientos aparecerán aquí al cargar entradas, ajustes o realizar ventas."
                />
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 z-10 bg-slate-50">
                  <tr className="border-b border-slate-200">
                    <SortableHeader
                      label="Fecha"
                      sortKey="created_at"
                      activeKey={kardexSortKey}
                      direction={kardexSortDir}
                      onSort={toggleKardexSort}
                    />
                    <SortableHeader
                      label="Producto"
                      sortKey="producto"
                      activeKey={kardexSortKey}
                      direction={kardexSortDir}
                      onSort={toggleKardexSort}
                    />
                    <SortableHeader
                      label="Tipo"
                      sortKey="tipo"
                      activeKey={kardexSortKey}
                      direction={kardexSortDir}
                      onSort={toggleKardexSort}
                    />
                    <SortableHeader
                      label="Cant."
                      sortKey="cantidad"
                      activeKey={kardexSortKey}
                      direction={kardexSortDir}
                      onSort={toggleKardexSort}
                      align="center"
                    />
                    <SortableHeader
                      label="Stock Ant. → Nuevo"
                      sortKey="stock_nuevo"
                      activeKey={kardexSortKey}
                      direction={kardexSortDir}
                      onSort={toggleKardexSort}
                      align="center"
                    />
                    <th className="px-4 py-2.5 font-semibold text-[#64748B]">Motivo</th>
                    <SortableHeader
                      label="Usuario"
                      sortKey="usuario"
                      activeKey={kardexSortKey}
                      direction={kardexSortDir}
                      onSort={toggleKardexSort}
                    />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sortedMovements.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50">
                      <td className="whitespace-nowrap px-4 py-2.5 text-slate-600">
                        {formatDateTime(m.created_at)}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-[#0F172A]">{m.producto_nombre}</div>
                        <div className="font-mono text-[11px] text-[#64748B]">
                          {m.producto_sku}
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        <MovementTypeBadge type={m.tipo} />
                      </td>
                      <td
                        className={`px-4 py-2.5 text-center font-bold tabular-nums ${
                          m.cantidad > 0 ? 'text-[#059669]' : 'text-red-700'
                        }`}
                      >
                        {m.cantidad > 0 ? `+${m.cantidad}` : m.cantidad}
                      </td>
                      <td className="px-4 py-2.5 text-center tabular-nums text-slate-700">
                        {m.stock_anterior} → <strong>{m.stock_nuevo}</strong>
                      </td>
                      <td className="px-4 py-2.5 text-slate-700">{m.motivo}</td>
                      <td className="px-4 py-2.5 text-slate-600">
                        {m.usuario_nombre ?? m.usuario_username}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
