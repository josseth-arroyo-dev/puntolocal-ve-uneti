import {
  AlertTriangle,
  ArrowRight,
  CloudDownload,
  DollarSign,
  Receipt,
  RefreshCw,
  ShoppingCart,
  TrendingUp,
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertBanner } from '../components/ui/AlertBanner';
import { EmptyState } from '../components/ui/EmptyState';
import { PriceTypeBadge, StockAlertBadge } from '../components/ui/StatusBadge';
import { useAuth } from '../context/useAuth';
import { catalogApi } from '../services/catalog.api';
import { exchangeRatesApi } from '../services/exchangeRates.api';
import { getErrorMessage } from '../services/httpClient';
import { reportsApi } from '../services/reports.api';
import { DailySummaryReport, ExchangeRate, Product } from '../types/api';
import {
  formatBs,
  formatDateTime,
  formatRate,
  formatUsd,
  getTodayIsoLocal,
} from '../utils/format';

export function DashboardPage() {
  const { user, currentRate, refreshRate } = useAuth();
  const isAdmin = user?.rol === 'ADMIN';

  const [summary, setSummary] = useState<DailySummaryReport | null>(null);
  const [alerts, setAlerts] = useState<Product[]>([]);
  const [rateHistory, setRateHistory] = useState<ExchangeRate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'info'; text: string } | null>(
    null,
  );

  // Actualización manual BCV y sincronización API (solo ADMIN)
  const [newRateInput, setNewRateInput] = useState('');
  const [savingRate, setSavingRate] = useState(false);
  const [syncingRate, setSyncingRate] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const today = getTodayIsoLocal();
      const [summaryData, alertsData, historyData] = await Promise.all([
        reportsApi.getDailySummary({ fecha: today }),
        catalogApi.listAlerts(),
        exchangeRatesApi.getHistory(10),
      ]);
      setSummary(summaryData);
      setAlerts(alertsData);
      setRateHistory(historyData);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  async function handleUpdateRate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);

    const parsed = Number(newRateInput.replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setError('Ingresa una tasa BCV válida mayor a 0 (ej. 46.2500).');
      return;
    }

    setSavingRate(true);
    try {
      const created = await exchangeRatesApi.create({
        tasa_bs_por_usd: parsed,
        fuente: 'BCV_MANUAL',
      });
      await refreshRate();
      await loadDashboard();
      setNewRateInput('');
      setFeedback({
        type: 'success',
        text: `Tasa manual actualizada a ${formatRate(created.tasa_bs_por_usd)} (${created.fecha_referencia}). Los precios BCV ya fueron recalculados.`,
      });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSavingRate(false);
    }
  }

  async function handleSyncBcvApi() {
    setError(null);
    setFeedback(null);
    setSyncingRate(true);
    try {
      const result = await exchangeRatesApi.sync();
      await refreshRate();
      await loadDashboard();
      setFeedback({
        type: result.actualizada && !result.advertencia_desactualizada ? 'success' : 'info',
        text: result.mensaje,
      });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSyncingRate(false);
    }
  }

  return (
    <div className="flex flex-col gap-4 lg:h-full lg:overflow-hidden">
      {/* Cabecera */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-[#0F172A]">Panel Operativo</h1>
          <p className="text-xs text-[#64748B]">
            Resumen del día ({getTodayIsoLocal()}){isAdmin ? ' — Vista general' : ' — Mi turno'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadDashboard()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Actualizar
          </button>
          <Link
            to="/pos"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#4F46E5] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#4338CA]"
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            Nueva Venta POS
          </Link>
        </div>
      </div>

      {/* Banner de tasa desactualizada */}
      {currentRate?.esta_desactualizada && (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FDE68A] bg-[#FEF3C7] px-4 py-2.5 text-xs text-[#92400E]">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <p className="font-medium">
              <strong>Tasa BCV desactualizada:</strong> la tasa vigente corresponde al{' '}
              <span className="font-mono font-bold">{currentRate.fecha_referencia}</span> (hoy en
              Venezuela: <span className="font-mono font-bold">{currentRate.fecha_hoy_ve}</span>).
              {isAdmin
                ? ' Sincroniza con la API oficial o ingresa la tasa del día manualmente.'
                : ' Solicita al administrador actualizar la tasa del día.'}
            </p>
          </div>
          {isAdmin && (
            <button
              type="button"
              disabled={syncingRate}
              onClick={() => void handleSyncBcvApi()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#92400E] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-amber-900 disabled:opacity-60"
            >
              <CloudDownload className="h-3.5 w-3.5" />
              {syncingRate ? 'Sincronizando...' : 'Sincronizar ahora'}
            </button>
          )}
        </div>
      )}

      {error && (
        <div className="shrink-0">
          <AlertBanner type="error" message={error} onClose={() => setError(null)} />
        </div>
      )}
      {feedback && (
        <div className="shrink-0">
          <AlertBanner
            type={feedback.type}
            message={feedback.text}
            onClose={() => setFeedback(null)}
          />
        </div>
      )}

      {/* KPIs del día */}
      <div className="grid shrink-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
            <span>Ventas del día (Bs.)</span>
            <TrendingUp className="h-4 w-4 text-[#10B981]" />
          </div>
          <p className="mt-1.5 text-xl font-bold tabular-nums text-[#0F172A]">
            {loading ? '...' : formatBs(summary?.total_bs ?? 0)}
          </p>
          <p className="mt-0.5 text-xs tabular-nums text-[#4F46E5]">
            Equivalente: {loading ? '...' : formatUsd(summary?.total_usd ?? 0)}
          </p>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
            <span>Comprobantes emitidos</span>
            <Receipt className="h-4 w-4 text-[#4F46E5]" />
          </div>
          <p className="mt-1.5 text-xl font-bold tabular-nums text-[#0F172A]">
            {loading ? '...' : (summary?.cantidad_ventas ?? 0)}
          </p>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Anuladas hoy: {loading ? '...' : (summary?.cantidad_anuladas ?? 0)}
          </p>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
            <span>Tasa BCV Vigente</span>
            <DollarSign className="h-4 w-4 text-[#4338CA]" />
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <p className="text-xl font-bold tabular-nums text-[#4338CA]">
              {currentRate ? formatRate(currentRate.tasa_bs_por_usd) : 'Sin tasa'}
            </p>
            {currentRate && (
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  currentRate.origen_tipo === 'EXTERNA'
                    ? 'bg-[#EEF2FF] text-[#4338CA]'
                    : 'bg-slate-200 text-slate-700'
                }`}
              >
                {currentRate.origen_tipo === 'EXTERNA' ? 'BCV API' : 'Manual'}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Ref: <span className="font-mono">{currentRate?.fecha_referencia ?? '—'}</span>
          </p>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
            <span>Alertas de inventario</span>
            <AlertTriangle className="h-4 w-4 text-[#F59E0B]" />
          </div>
          <p className="mt-1.5 text-xl font-bold tabular-nums text-[#B45309]">
            {loading ? '...' : alerts.length}
          </p>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Agotados: {alerts.filter((a) => a.nivel_alerta === 'AGOTADO').length} · Bajo stock:{' '}
            {alerts.filter((a) => a.nivel_alerta === 'BAJO_STOCK').length}
          </p>
        </div>
      </div>

      {/* Área principal con scroll interno independiente */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Panel izquierdo: Tasa BCV + Sincronización + Historial */}
        <section className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm lg:col-span-5">
          <div className="shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#0F172A]">Tasa BCV e Historial</h2>
              {isAdmin && (
                <button
                  type="button"
                  disabled={syncingRate}
                  onClick={() => void handleSyncBcvApi()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#4F46E5] px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-[#4338CA] disabled:opacity-60"
                >
                  <CloudDownload className="h-3.5 w-3.5" />
                  {syncingRate ? 'Sincronizando...' : 'Sincronizar BCV (API)'}
                </button>
              )}
            </div>
            <p className="mt-1 text-[11px] text-[#64748B]">
              Sincronización automática diaria <strong>09:00 AM</strong> y <strong>01:00 PM</strong>{' '}
              (hora Venezuela). En modo offline se conserva la última tasa guardada.
            </p>

            {isAdmin && (
              <form
                onSubmit={handleUpdateRate}
                className="mt-3 flex flex-wrap items-end gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3"
              >
                <div className="min-w-[140px] flex-1">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                    Carga manual (Bs. por 1 USD)
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    min="0.0001"
                    value={newRateInput}
                    onChange={(e) => setNewRateInput(e.target.value)}
                    placeholder="Ej. 46.5000"
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold tabular-nums focus:border-[#4F46E5] focus:outline-none"
                    required
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingRate}
                  className="h-9 rounded-lg bg-[#0F172A] px-3.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  {savingRate ? 'Guardando...' : 'Guardar Manual'}
                </button>
              </form>
            )}
          </div>

          <div className="mt-3 min-h-0 flex-1 overflow-y-auto border-t border-slate-100 pt-2">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-white text-[11px] text-[#64748B]">
                <tr className="border-b border-slate-200">
                  <th className="py-1.5 font-semibold">Tasa</th>
                  <th className="py-1.5 font-semibold">Origen</th>
                  <th className="py-1.5 font-semibold">Fecha Ref.</th>
                  <th className="py-1.5 text-right font-semibold">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rateHistory.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2 pr-2">
                      <div className="font-bold tabular-nums text-[#0F172A]">
                        {formatRate(item.tasa_bs_por_usd)}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {formatDateTime(item.created_at)}
                      </div>
                    </td>
                    <td className="py-2 pr-2">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          item.origen_tipo === 'EXTERNA'
                            ? 'bg-[#EEF2FF] text-[#4338CA]'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {item.origen_tipo === 'EXTERNA' ? 'BCV API (Externa)' : 'Manual'}
                      </span>
                    </td>
                    <td className="py-2 pr-2 font-mono text-[11px] text-slate-600">
                      {item.fecha_referencia}
                    </td>
                    <td className="py-2 text-right">
                      {item.vigente ? (
                        <span className="rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-semibold text-[#059669]">
                          Vigente
                        </span>
                      ) : (
                        <span className="text-[10px] text-slate-400">Histórica</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Panel derecho: Alertas de inventario con scroll interno */}
        <section className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm lg:col-span-7">
          <div className="mb-3 flex shrink-0 items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#0F172A]">
                Alertas de Stock Mínimo y Agotados
              </h2>
              <p className="text-[11px] text-[#64748B]">
                Artículos activos con stock actual menor o igual al stock mínimo
              </p>
            </div>
            {isAdmin && (
              <Link
                to="/inventory"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#4F46E5] hover:text-[#4338CA]"
              >
                Reponer en Inventario
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {loading ? (
              <p className="py-8 text-center text-sm text-slate-500">Cargando alertas...</p>
            ) : alerts.length === 0 ? (
              <EmptyState
                title="Sin alertas de stock"
                description="Todos los productos activos tienen existencias por encima de su nivel mínimo."
              />
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 z-10 bg-slate-50 text-[#64748B]">
                  <tr className="border-b border-slate-200">
                    <th className="px-3 py-2 font-semibold">Producto</th>
                    <th className="px-3 py-2 font-semibold">Tipo</th>
                    <th className="px-3 py-2 text-right font-semibold">Precio</th>
                    <th className="px-3 py-2 text-center font-semibold">Stock / Mín.</th>
                    <th className="px-3 py-2 text-right font-semibold">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {alerts.map((product) => (
                    <tr key={product.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2">
                        <div className="font-semibold text-[#0F172A]">{product.nombre}</div>
                        <div className="font-mono text-[11px] text-[#64748B]">
                          {product.sku} · {product.categoria_nombre}
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <PriceTypeBadge type={product.tipo_precio} />
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        <div className="font-semibold text-[#0F172A]">
                          {formatBs(product.precio_bs)}
                        </div>
                        <div className="text-[11px] text-[#4F46E5]">
                          {formatUsd(product.precio_usd_referencia)}
                        </div>
                      </td>
                      <td className="px-3 py-2 text-center font-semibold tabular-nums text-slate-800">
                        {product.stock_actual} / {product.stock_minimo}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <StockAlertBadge level={product.nivel_alerta} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
