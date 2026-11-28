import { BarChart3, Boxes, Printer } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AlertBanner } from '../components/ui/AlertBanner';
import { EmptyState } from '../components/ui/EmptyState';
import { PriceTypeBadge, StockAlertBadge } from '../components/ui/StatusBadge';
import { useAuth } from '../context/useAuth';
import { getErrorMessage } from '../services/httpClient';
import { reportsApi } from '../services/reports.api';
import { DailySummaryReport, InventoryReport } from '../types/api';
import { formatBs, formatRate, formatUsd, getTodayIsoLocal } from '../utils/format';

type ReportTab = 'daily' | 'inventory';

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

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Reportes Operativos</h1>
          <p className="text-xs text-slate-600">
            Cierre de caja por método de pago (solo ventas completadas)
            {isAdmin ? ' y valoración del inventario' : ' — Mi turno'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
        >
          <Printer className="h-3.5 w-3.5" />
          Imprimir Reporte
        </button>
      </div>

      {error && <AlertBanner type="error" message={error} onClose={() => setError(null)} />}

      {/* Selector de pestaña */}
      <div className="no-print flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setTab('daily')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold ${
            tab === 'daily'
              ? 'bg-slate-900 text-white'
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
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold ${
              tab === 'inventory'
                ? 'bg-slate-900 text-white'
                : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Boxes className="h-3.5 w-3.5" />
            Valoración de Inventario y Reposición
          </button>
        )}
      </div>

      {/* Reporte Cierre Diario */}
      {tab === 'daily' && (
        <div className="print-sheet space-y-5">
          <div className="no-print flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Desde</label>
              <input
                type="date"
                value={fechaInicio}
                onChange={(e) => setFechaInicio(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Hasta</label>
              <input
                type="date"
                value={fechaFin}
                onChange={(e) => setFechaFin(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                const today = getTodayIsoLocal();
                setFechaInicio(today);
                setFechaFin(today);
              }}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Hoy
            </button>
          </div>

          {loading || !daily ? (
            <p className="py-10 text-center text-sm text-slate-500">Generando cierre...</p>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                  <p className="text-xs text-slate-500">Total Ventas Netas (Bs.)</p>
                  <p className="mt-1 text-xl font-bold text-slate-900">
                    {formatBs(daily.total_bs)}
                  </p>
                  <p className="text-xs text-indigo-700">{formatUsd(daily.total_usd)}</p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                  <p className="text-xs text-slate-500">Tickets Completados</p>
                  <p className="mt-1 text-xl font-bold text-emerald-700">
                    {daily.cantidad_ventas}
                  </p>
                  <p className="text-xs text-slate-500">
                    Anuladas excluidas: {daily.cantidad_anuladas}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                  <p className="text-xs text-slate-500">Total Recibido en Caja (Bs.)</p>
                  <p className="mt-1 text-xl font-bold text-slate-900">
                    {formatBs(daily.total_recibido_bs)}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                  <p className="text-xs text-slate-500">Total Vueltos Entregados (Bs.)</p>
                  <p className="mt-1 text-xl font-bold text-amber-700">
                    {formatBs(daily.total_vuelto_bs)}
                  </p>
                </div>
              </div>

              <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="mb-3 text-sm font-bold text-slate-900">
                  Desglose por Método de Pago ({daily.fecha_inicio} al {daily.fecha_fin})
                </h2>

                {daily.por_metodo_pago.length === 0 ? (
                  <EmptyState
                    title="Sin ventas completadas en el período"
                    description="Cuando se emitan ventas completadas aparecerá aquí el cuadre por método de pago."
                  />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                          <th className="px-4 py-3 font-semibold">Método de Pago</th>
                          <th className="px-4 py-3 text-center font-semibold">Moneda</th>
                          <th className="px-4 py-3 text-center font-semibold">N° Pagos</th>
                          <th className="px-4 py-3 text-right font-semibold">Monto Original</th>
                          <th className="px-4 py-3 text-right font-semibold">Equivalente Bs.</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {daily.por_metodo_pago.map((m) => (
                          <tr key={m.payment_method_id}>
                            <td className="px-4 py-3 font-semibold text-slate-900">{m.nombre}</td>
                            <td className="px-4 py-3 text-center">{m.moneda}</td>
                            <td className="px-4 py-3 text-center">{m.cantidad_pagos}</td>
                            <td className="px-4 py-3 text-right font-medium text-slate-900">
                              {m.moneda === 'USD'
                                ? formatUsd(m.total_original)
                                : formatBs(m.total_original)}
                            </td>
                            <td className="px-4 py-3 text-right font-bold text-slate-900">
                              {formatBs(m.total_equivalente_bs)}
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
        <div className="print-sheet space-y-5">
          {loading || !inventory ? (
            <p className="py-10 text-center text-sm text-slate-500">
              Calculando valoración de inventario...
            </p>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                  <p className="text-xs text-slate-500">Artículos Activos / Unidades</p>
                  <p className="mt-1 text-xl font-bold text-slate-900">
                    {inventory.resumen.total_productos_activos} SKUs
                  </p>
                  <p className="text-xs text-slate-500">
                    {inventory.resumen.total_unidades_stock} unidades totales
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                  <p className="text-xs text-slate-500">Valor a Precio de Venta</p>
                  <p className="mt-1 text-xl font-bold text-slate-900">
                    {formatBs(inventory.resumen.valor_inventario_venta_bs)}
                  </p>
                  <p className="text-xs text-indigo-700">
                    {formatUsd(inventory.resumen.valor_inventario_venta_usd)} (Tasa{' '}
                    {formatRate(inventory.tasa_bcv_vigente)})
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                  <p className="text-xs text-slate-500">Costo Referencial Total (USD)</p>
                  <p className="mt-1 text-xl font-bold text-slate-900">
                    {formatUsd(inventory.resumen.valor_inventario_costo_usd)}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                  <p className="text-xs text-slate-500">Productos por Reponer</p>
                  <p className="mt-1 text-xl font-bold text-amber-700">
                    {inventory.productos_por_reponer.length}
                  </p>
                  <p className="text-xs text-slate-500">
                    Agotados: {inventory.resumen.productos_agotados} · Bajo stock:{' '}
                    {inventory.resumen.productos_bajo_stock}
                  </p>
                </div>
              </div>

              <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="mb-3 text-sm font-bold text-slate-900">
                  Listado de Productos por Reponer ({inventory.productos_por_reponer.length})
                </h2>

                {inventory.productos_por_reponer.length === 0 ? (
                  <EmptyState
                    title="Sin productos por reponer"
                    description="Todos los artículos tienen existencias por encima de su umbral mínimo."
                  />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                          <th className="px-4 py-3 font-semibold">SKU / Producto</th>
                          <th className="px-4 py-3 font-semibold">Regla</th>
                          <th className="px-4 py-3 text-center font-semibold">Stock / Mín.</th>
                          <th className="px-4 py-3 text-right font-semibold">Precio Bs.</th>
                          <th className="px-4 py-3 text-right font-semibold">Valor Stock (Bs.)</th>
                          <th className="px-4 py-3 text-center font-semibold">Estado</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {inventory.productos_por_reponer.map((item) => (
                          <tr key={item.id}>
                            <td className="px-4 py-3">
                              <div className="font-semibold text-slate-900">{item.nombre}</div>
                              <div className="font-mono text-[11px] text-slate-500">{item.sku}</div>
                            </td>
                            <td className="px-4 py-3">
                              <PriceTypeBadge type={item.tipo_precio} />
                            </td>
                            <td className="px-4 py-3 text-center font-bold">
                              {item.stock_actual} / {item.stock_minimo}
                            </td>
                            <td className="px-4 py-3 text-right">{formatBs(item.precio_bs)}</td>
                            <td className="px-4 py-3 text-right font-semibold">
                              {formatBs(item.valor_venta_bs)}
                            </td>
                            <td className="px-4 py-3 text-center">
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
  );
}
