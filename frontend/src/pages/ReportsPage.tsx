import { BarChart3, Boxes, Eye, Printer, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { SaleReceiptPrint } from '../components/receipts/SaleReceiptPrint';
import { AlertBanner } from '../components/ui/AlertBanner';
import { EmptyState } from '../components/ui/EmptyState';
import { SortableHeader } from '../components/ui/SortableHeader';
import { PriceTypeBadge, StockAlertBadge } from '../components/ui/StatusBadge';
import { useTableSort } from '../components/ui/useTableSort';
import { useAuth } from '../context/useAuth';
import { getErrorMessage } from '../services/httpClient';
import { reportsApi } from '../services/reports.api';
import { salesApi } from '../services/sales.api';
import {
  DailySummaryReport,
  DailySummarySaleItem,
  InventoryReport,
  InventoryReportItem,
  PaymentMethodSummary,
  SaleDetail,
} from '../types/api';
import {
  formatBs,
  formatDateTime,
  formatRate,
  formatUsd,
  getTodayIsoLocal,
} from '../utils/format';

type ReportTab = 'daily' | 'inventory';
type PaymentSortKey =
  | 'nombre'
  | 'moneda'
  | 'cantidad_pagos'
  | 'total_original'
  | 'total_equivalente_bs';
type PeriodSaleSortKey =
  | 'numero_comprobante'
  | 'created_at'
  | 'cliente_nombre'
  | 'cajero_nombre'
  | 'total_bs'
  | 'tasa_bcv_aplicada';
type InventorySortKey =
  | 'nombre'
  | 'tipo_precio'
  | 'stock_actual'
  | 'precio_bs'
  | 'valor_venta_bs'
  | 'nivel_alerta';

export function ReportsPage() {
  const { user } = useAuth();
  const isAdmin = user?.rol === 'ADMIN';

  const [tab, setTab] = useState<ReportTab>('daily');
  const [fechaInicio, setFechaInicio] = useState(getTodayIsoLocal());
  const [fechaFin, setFechaFin] = useState(getTodayIsoLocal());

  const [daily, setDaily] = useState<DailySummaryReport | null>(null);
  const [inventory, setInventory] = useState<InventoryReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modal de comprobante individual desde "Ventas del Período"
  const [receiptSale, setReceiptSale] = useState<SaleDetail | null>(null);
  const [loadingReceiptId, setLoadingReceiptId] = useState<number | null>(null);

  const loadDaily = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await reportsApi.getDailySummary({
        fecha_inicio: fechaInicio,
        fecha_fin: fechaFin,
      });
      setDaily(data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [fechaInicio, fechaFin]);

  const loadInventory = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const data = await reportsApi.getInventoryReport();
      setInventory(data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (tab === 'daily') {
      void loadDaily();
    } else if (isAdmin) {
      void loadInventory();
    }
  }, [tab, isAdmin, loadDaily, loadInventory]);

  // Cerrar modal de comprobante con Escape
  useEffect(() => {
    if (!receiptSale) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        setReceiptSale(null);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [receiptSale]);

  async function handleInspectSale(saleId: number) {
    setLoadingReceiptId(saleId);
    setError(null);
    try {
      const detail = await salesApi.getById(saleId);
      setReceiptSale(detail);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoadingReceiptId(null);
    }
  }

  const paymentAccessors = useMemo<
    Record<PaymentSortKey, (item: PaymentMethodSummary) => string | number>
  >(
    () => ({
      nombre: (m) => m.nombre,
      moneda: (m) => m.moneda,
      cantidad_pagos: (m) => m.cantidad_pagos,
      total_original: (m) => m.total_original,
      total_equivalente_bs: (m) => m.total_equivalente_bs,
    }),
    [],
  );

  const {
    sortedItems: sortedPayments,
    sortKey: paymentSortKey,
    sortDirection: paymentSortDir,
    toggleSort: togglePaymentSort,
  } = useTableSort(daily?.por_metodo_pago ?? [], paymentAccessors, 'total_equivalente_bs', 'desc');

  const periodSaleAccessors = useMemo<
    Record<PeriodSaleSortKey, (item: DailySummarySaleItem) => string | number>
  >(
    () => ({
      numero_comprobante: (s) => s.numero_comprobante,
      created_at: (s) => new Date(s.created_at).getTime() || 0,
      cliente_nombre: (s) => s.cliente_nombre,
      cajero_nombre: (s) => s.cajero_nombre,
      total_bs: (s) => s.total_bs,
      tasa_bcv_aplicada: (s) => s.tasa_bcv_aplicada,
    }),
    [],
  );

  const {
    sortedItems: sortedPeriodSales,
    sortKey: saleSortKey,
    sortDirection: saleSortDir,
    toggleSort: toggleSaleSort,
  } = useTableSort(daily?.ventas ?? [], periodSaleAccessors, 'created_at', 'desc');

  const inventoryAccessors = useMemo<
    Record<InventorySortKey, (item: InventoryReportItem) => string | number>
  >(
    () => ({
      nombre: (i) => i.nombre,
      tipo_precio: (i) => i.tipo_precio,
      stock_actual: (i) => i.stock_actual,
      precio_bs: (i) => i.precio_bs,
      valor_venta_bs: (i) => i.valor_venta_bs,
      nivel_alerta: (i) => (i.nivel_alerta === 'AGOTADO' ? 0 : i.nivel_alerta === 'BAJO_STOCK' ? 1 : 2),
    }),
    [],
  );

  const {
    sortedItems: sortedInventory,
    sortKey: invSortKey,
    sortDirection: invSortDir,
    toggleSort: toggleInvSort,
  } = useTableSort(inventory?.productos_por_reponer ?? [], inventoryAccessors, 'stock_actual', 'asc');

  return (
    <>
      <div
        className={`print-unlock flex flex-col gap-3.5 lg:h-full lg:overflow-hidden ${
          receiptSale ? 'no-print' : ''
        }`}
      >
        <div className="no-print flex shrink-0 flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-[#0F172A]">Reportes Operativos</h1>
            <p className="text-xs text-[#64748B]">
              Cierre de caja por método de pago (solo ventas completadas)
              {isAdmin ? ' y valoración del inventario' : ' — Mi turno'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Printer className="h-3.5 w-3.5" />
            Imprimir Reporte
          </button>
        </div>

        {error && (
          <div className="no-print shrink-0">
            <AlertBanner type="error" message={error} onClose={() => setError(null)} />
          </div>
        )}

        {/* Selector de pestaña */}
        <div className="no-print flex shrink-0 flex-wrap gap-2 border-b border-[#E2E8F0] pb-2.5">
          <button
            type="button"
            onClick={() => setTab('daily')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              tab === 'daily'
                ? 'bg-[#0F172A] text-white'
                : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            Cierre Diario / Rango
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => setTab('inventory')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                tab === 'inventory'
                  ? 'bg-[#0F172A] text-white'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Boxes className="h-3.5 w-3.5" />
              Valoración de Inventario y Reposición
            </button>
          )}
        </div>

        {/* Área desplazable del contenido del reporte */}
        <div className="print-unlock min-h-0 flex-1 overflow-y-auto pr-1">
          {/* Reporte Cierre Diario */}
          {tab === 'daily' && (
            <div className="print-sheet space-y-4">
              <div className="no-print flex flex-wrap items-end gap-3 rounded-xl border border-[#E2E8F0] bg-white p-3.5 shadow-sm">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Desde</label>
                  <input
                    type="date"
                    value={fechaInicio}
                    onChange={(e) => setFechaInicio(e.target.value)}
                    className="h-9 rounded-lg border border-slate-300 px-3 text-xs focus:border-[#4F46E5] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Hasta</label>
                  <input
                    type="date"
                    value={fechaFin}
                    onChange={(e) => setFechaFin(e.target.value)}
                    className="h-9 rounded-lg border border-slate-300 px-3 text-xs focus:border-[#4F46E5] focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const today = getTodayIsoLocal();
                    setFechaInicio(today);
                    setFechaFin(today);
                  }}
                  className="h-9 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Hoy
                </button>
              </div>

              {loading || !daily ? (
                <p className="py-10 text-center text-sm text-slate-500">Generando cierre...</p>
              ) : (
                <>
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
                      <p className="text-xs text-[#64748B]">Total Ventas Netas (Bs.)</p>
                      <p className="mt-1 text-xl font-bold text-[#0F172A] tabular-nums">
                        {formatBs(daily.total_bs)}
                      </p>
                      <p className="text-xs font-medium text-[#4338CA] tabular-nums">
                        {formatUsd(daily.total_usd)}
                      </p>
                    </div>

                    <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
                      <p className="text-xs text-[#64748B]">Tickets Completados</p>
                      <p className="mt-1 text-xl font-bold text-[#065F46] tabular-nums">
                        {daily.cantidad_ventas}
                      </p>
                      <p className="text-xs text-[#64748B]">
                        Anuladas excluidas: {daily.cantidad_anuladas}
                      </p>
                    </div>

                    <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
                      <p className="text-xs text-[#64748B]">Total Recibido en Caja (Bs.)</p>
                      <p className="mt-1 text-xl font-bold text-[#0F172A] tabular-nums">
                        {formatBs(daily.total_recibido_bs)}
                      </p>
                    </div>

                    <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
                      <p className="text-xs text-[#64748B]">Total Vueltos Entregados (Bs.)</p>
                      <p className="mt-1 text-xl font-bold text-[#B45309] tabular-nums">
                        {formatBs(daily.total_vuelto_bs)}
                      </p>
                    </div>
                  </div>

                  {/* Tabla Desglose por Método de Pago */}
                  <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-sm">
                    <div className="border-b border-slate-100 px-4 py-3">
                      <h2 className="text-sm font-bold text-[#0F172A]">
                        Desglose por Método de Pago ({daily.fecha_inicio} al {daily.fecha_fin})
                      </h2>
                    </div>

                    {sortedPayments.length === 0 ? (
                      <div className="p-5">
                        <EmptyState
                          title="Sin ventas completadas en el período"
                          description="Cuando se emitan ventas completadas aparecerá aquí el cuadre por método de pago."
                        />
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-slate-200 bg-slate-50">
                            <tr>
                              <SortableHeader
                                label="Método de Pago"
                                sortKey="nombre"
                                activeKey={paymentSortKey}
                                direction={paymentSortDir}
                                onSort={togglePaymentSort}
                              />
                              <SortableHeader
                                label="Moneda"
                                sortKey="moneda"
                                activeKey={paymentSortKey}
                                direction={paymentSortDir}
                                onSort={togglePaymentSort}
                                align="center"
                              />
                              <SortableHeader
                                label="N° Pagos"
                                sortKey="cantidad_pagos"
                                activeKey={paymentSortKey}
                                direction={paymentSortDir}
                                onSort={togglePaymentSort}
                                align="center"
                              />
                              <SortableHeader
                                label="Monto Original"
                                sortKey="total_original"
                                activeKey={paymentSortKey}
                                direction={paymentSortDir}
                                onSort={togglePaymentSort}
                                align="right"
                              />
                              <SortableHeader
                                label="Equivalente Bs."
                                sortKey="total_equivalente_bs"
                                activeKey={paymentSortKey}
                                direction={paymentSortDir}
                                onSort={togglePaymentSort}
                                align="right"
                              />
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {sortedPayments.map((m) => (
                              <tr key={m.payment_method_id} className="hover:bg-slate-50/70">
                                <td className="px-4 py-2.5 font-semibold text-[#0F172A]">
                                  {m.nombre}
                                </td>
                                <td className="px-4 py-2.5 text-center font-mono text-slate-600">
                                  {m.moneda}
                                </td>
                                <td className="px-4 py-2.5 text-center tabular-nums">
                                  {m.cantidad_pagos}
                                </td>
                                <td className="px-4 py-2.5 text-right font-medium text-[#0F172A] tabular-nums">
                                  {m.moneda === 'USD'
                                    ? formatUsd(m.total_original)
                                    : formatBs(m.total_original)}
                                </td>
                                <td className="px-4 py-2.5 text-right font-bold text-[#0F172A] tabular-nums">
                                  {formatBs(m.total_equivalente_bs)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>

                  {/* Tabla Ventas del Período */}
                  <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-sm">
                    <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                      <div>
                        <h2 className="text-sm font-bold text-[#0F172A]">
                          Ventas del Período ({sortedPeriodSales.length})
                        </h2>
                        <p className="text-[11px] text-[#64748B]">
                          Tickets completados incluidos en este cierre
                        </p>
                      </div>
                    </div>

                    {sortedPeriodSales.length === 0 ? (
                      <div className="p-5">
                        <EmptyState
                          title="Sin tickets en este rango"
                          description="No hay comprobantes completados para las fechas seleccionadas."
                        />
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-slate-200 bg-slate-50">
                            <tr>
                              <SortableHeader
                                label="Comprobante"
                                sortKey="numero_comprobante"
                                activeKey={saleSortKey}
                                direction={saleSortDir}
                                onSort={toggleSaleSort}
                              />
                              <SortableHeader
                                label="Fecha / Hora"
                                sortKey="created_at"
                                activeKey={saleSortKey}
                                direction={saleSortDir}
                                onSort={toggleSaleSort}
                              />
                              <SortableHeader
                                label="Cliente"
                                sortKey="cliente_nombre"
                                activeKey={saleSortKey}
                                direction={saleSortDir}
                                onSort={toggleSaleSort}
                              />
                              <SortableHeader
                                label="Cajero"
                                sortKey="cajero_nombre"
                                activeKey={saleSortKey}
                                direction={saleSortDir}
                                onSort={toggleSaleSort}
                              />
                              <SortableHeader
                                label="Tasa BCV"
                                sortKey="tasa_bcv_aplicada"
                                activeKey={saleSortKey}
                                direction={saleSortDir}
                                onSort={toggleSaleSort}
                                align="right"
                              />
                              <SortableHeader
                                label="Total Bs. / USD"
                                sortKey="total_bs"
                                activeKey={saleSortKey}
                                direction={saleSortDir}
                                onSort={toggleSaleSort}
                                align="right"
                              />
                              <th className="no-print px-4 py-2.5 text-right font-semibold text-[#64748B]">
                                Comprobante
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {sortedPeriodSales.map((sale) => (
                              <tr key={sale.id} className="hover:bg-slate-50/70">
                                <td className="px-4 py-2.5 font-mono font-bold text-[#0F172A]">
                                  {sale.numero_comprobante}
                                </td>
                                <td className="whitespace-nowrap px-4 py-2.5 text-slate-600 tabular-nums">
                                  {formatDateTime(sale.created_at)}
                                </td>
                                <td className="px-4 py-2.5 font-medium text-[#0F172A]">
                                  {sale.cliente_nombre}
                                </td>
                                <td className="px-4 py-2.5 text-slate-600">{sale.cajero_nombre}</td>
                                <td className="px-4 py-2.5 text-right text-slate-600 tabular-nums">
                                  {formatRate(sale.tasa_bcv_aplicada)}
                                </td>
                                <td className="px-4 py-2.5 text-right tabular-nums">
                                  <div className="font-bold text-[#0F172A]">
                                    {formatBs(sale.total_bs)}
                                  </div>
                                  <div className="text-[11px] text-[#4338CA]">
                                    {formatUsd(sale.total_usd)}
                                  </div>
                                </td>
                                <td className="no-print px-4 py-2.5 text-right">
                                  <button
                                    type="button"
                                    disabled={loadingReceiptId === sale.id}
                                    onClick={() => void handleInspectSale(sale.id)}
                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
                                  >
                                    <Eye className="h-3 w-3" />
                                    {loadingReceiptId === sale.id ? 'Cargando...' : 'Ver / Imprimir'}
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                </>
              )}
            </div>
          )}

          {/* Reporte Inventario (solo ADMIN) */}
          {tab === 'inventory' && isAdmin && (
            <div className="print-sheet space-y-4">
              {loading || !inventory ? (
                <p className="py-10 text-center text-sm text-slate-500">
                  Calculando valoración de inventario...
                </p>
              ) : (
                <>
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
                      <p className="text-xs text-[#64748B]">Artículos Activos / Unidades</p>
                      <p className="mt-1 text-xl font-bold text-[#0F172A] tabular-nums">
                        {inventory.resumen.total_productos_activos} SKUs
                      </p>
                      <p className="text-xs text-[#64748B] tabular-nums">
                        {inventory.resumen.total_unidades_stock} unidades totales
                      </p>
                    </div>

                    <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
                      <p className="text-xs text-[#64748B]">Valor a Precio de Venta</p>
                      <p className="mt-1 text-xl font-bold text-[#0F172A] tabular-nums">
                        {formatBs(inventory.resumen.valor_inventario_venta_bs)}
                      </p>
                      <p className="text-xs font-medium text-[#4338CA] tabular-nums">
                        {formatUsd(inventory.resumen.valor_inventario_venta_usd)} (Tasa{' '}
                        {formatRate(inventory.tasa_bcv_vigente)})
                      </p>
                    </div>

                    <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
                      <p className="text-xs text-[#64748B]">Costo Referencial Total (USD)</p>
                      <p className="mt-1 text-xl font-bold text-[#0F172A] tabular-nums">
                        {formatUsd(inventory.resumen.valor_inventario_costo_usd)}
                      </p>
                    </div>

                    <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
                      <p className="text-xs text-[#64748B]">Productos por Reponer</p>
                      <p className="mt-1 text-xl font-bold text-[#B45309] tabular-nums">
                        {inventory.productos_por_reponer.length}
                      </p>
                      <p className="text-xs text-[#64748B]">
                        Agotados: {inventory.resumen.productos_agotados} · Bajo stock:{' '}
                        {inventory.resumen.productos_bajo_stock}
                      </p>
                    </div>
                  </div>

                  <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-sm">
                    <div className="border-b border-slate-100 px-4 py-3">
                      <h2 className="text-sm font-bold text-[#0F172A]">
                        Listado de Productos por Reponer ({sortedInventory.length})
                      </h2>
                    </div>

                    {sortedInventory.length === 0 ? (
                      <div className="p-5">
                        <EmptyState
                          title="Sin productos por reponer"
                          description="Todos los artículos tienen existencias por encima de su umbral mínimo."
                        />
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50">
                            <tr>
                              <SortableHeader
                                label="SKU / Producto"
                                sortKey="nombre"
                                activeKey={invSortKey}
                                direction={invSortDir}
                                onSort={toggleInvSort}
                              />
                              <SortableHeader
                                label="Regla"
                                sortKey="tipo_precio"
                                activeKey={invSortKey}
                                direction={invSortDir}
                                onSort={toggleInvSort}
                              />
                              <SortableHeader
                                label="Stock / Mín."
                                sortKey="stock_actual"
                                activeKey={invSortKey}
                                direction={invSortDir}
                                onSort={toggleInvSort}
                                align="center"
                              />
                              <SortableHeader
                                label="Precio Bs."
                                sortKey="precio_bs"
                                activeKey={invSortKey}
                                direction={invSortDir}
                                onSort={toggleInvSort}
                                align="right"
                              />
                              <SortableHeader
                                label="Valor Stock (Bs.)"
                                sortKey="valor_venta_bs"
                                activeKey={invSortKey}
                                direction={invSortDir}
                                onSort={toggleInvSort}
                                align="right"
                              />
                              <SortableHeader
                                label="Estado"
                                sortKey="nivel_alerta"
                                activeKey={invSortKey}
                                direction={invSortDir}
                                onSort={toggleInvSort}
                                align="center"
                              />
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {sortedInventory.map((item) => (
                              <tr key={item.id} className="hover:bg-slate-50/70">
                                <td className="px-4 py-2.5">
                                  <div className="font-semibold text-[#0F172A]">{item.nombre}</div>
                                  <div className="font-mono text-[11px] text-[#64748B]">
                                    {item.sku}
                                  </div>
                                </td>
                                <td className="px-4 py-2.5">
                                  <PriceTypeBadge type={item.tipo_precio} />
                                </td>
                                <td className="px-4 py-2.5 text-center font-bold tabular-nums">
                                  {item.stock_actual} / {item.stock_minimo}
                                </td>
                                <td className="px-4 py-2.5 text-right tabular-nums">
                                  {formatBs(item.precio_bs)}
                                </td>
                                <td className="px-4 py-2.5 text-right font-semibold tabular-nums">
                                  {formatBs(item.valor_venta_bs)}
                                </td>
                                <td className="px-4 py-2.5 text-center">
                                  <StockAlertBadge level={item.nivel_alerta} />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Modal de primer nivel para ver e imprimir comprobante sin salir de Reportes */}
      {receiptSale && (
        <div
          className="print-unlock fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 print:static print:block print:bg-white print:p-0"
          role="dialog"
          aria-modal="true"
          aria-label={`Comprobante ${receiptSale.numero_comprobante}`}
          onClick={() => setReceiptSale(null)}
        >
          <div
            className="print-unlock flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-[#F8FAFC] shadow-2xl print:max-w-none print:rounded-none print:border-0 print:bg-white print:shadow-none"
            onClick={(e) => e.stopPropagation()}
          >
            <header className="no-print flex shrink-0 items-center justify-between border-b border-slate-200 bg-white px-5 py-3">
              <div>
                <h2 className="text-sm font-bold text-[#0F172A]">
                  Comprobante {receiptSale.numero_comprobante}
                </h2>
                <p className="text-[11px] text-[#64748B]">
                  Vista previa de reimpresión desde Cierre Diario
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReceiptSale(null)}
                aria-label="Cerrar comprobante"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </header>

            <div className="print-unlock min-h-0 flex-1 overflow-y-auto p-4 sm:p-5 print:p-0">
              <SaleReceiptPrint sale={receiptSale} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
