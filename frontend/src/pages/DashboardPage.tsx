import {
  AlertTriangle,
  ArrowRight,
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
  const [feedback, setFeedback] = useState<string | null>(null);

  // Formulario inline de actualización BCV (solo ADMIN)
  const [newRateInput, setNewRateInput] = useState('');
  const [rateSource, setRateSource] = useState('BCV_MANUAL');
  const [savingRate, setSavingRate] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const today = getTodayIsoLocal();
      const [summaryData, alertsData, historyData] = await Promise.all([
        reportsApi.getDailySummary({ fecha: today }),
        catalogApi.listAlerts(),
        exchangeRatesApi.getHistory(5),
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
        fuente: rateSource.trim() || 'BCV_MANUAL',
      });
      await refreshRate();
      await loadDashboard();
      setNewRateInput('');
      setFeedback(
        `Tasa BCV actualizada a ${formatRate(created.tasa_bs_por_usd)}. Los precios indexados a BCV ya fueron recalculados.`,
      );
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSavingRate(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Panel Operativo</h1>
          <p className="text-sm text-slate-600">
            Resumen del día ({getTodayIsoLocal()}){isAdmin ? ' — Vista general' : ' — Mi turno'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadDashboard()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Actualizar
          </button>
          <Link
            to="/pos"
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            Nueva Venta POS
          </Link>
        </div>
      </div>

      {error && <AlertBanner type="error" message={error} onClose={() => setError(null)} />}
      {feedback && (
        <AlertBanner type="success" message={feedback} onClose={() => setFeedback(null)} />
      )}

      {/* KPIs del día */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Ventas del día (Bs.)</span>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {loading ? '...' : formatBs(summary?.total_bs ?? 0)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Equivalente: {loading ? '...' : formatUsd(summary?.total_usd ?? 0)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Comprobantes emitidos</span>
            <Receipt className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {loading ? '...' : (summary?.cantidad_ventas ?? 0)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Anuladas hoy: {loading ? '...' : (summary?.cantidad_anuladas ?? 0)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Tasa BCV Vigente</span>
            <DollarSign className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-indigo-700">
            {currentRate ? formatRate(currentRate.tasa_bs_por_usd) : 'Sin tasa'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {currentRate ? formatDateTime(currentRate.created_at) : '—'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Alertas de inventario</span>
            <AlertTriangle className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-700">
            {loading ? '...' : alerts.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Agotados: {alerts.filter((a) => a.nivel_alerta === 'AGOTADO').length} · Bajo stock:{' '}
            {alerts.filter((a) => a.nivel_alerta === 'BAJO_STOCK').length}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Gestión de tasa BCV */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900">Tasa BCV e Historial Reciente</h2>
          <p className="mt-1 text-xs text-slate-500">
            Solo los artículos configurados como <strong>BCV</strong> cambian su precio en Bs. Los
            artículos <strong>Fijo Bs</strong> permanecen intactos.
          </p>

          {isAdmin && (
            <form
              onSubmit={handleUpdateRate}
              className="mt-4 space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5"
            >
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nueva tasa (Bs. por 1 USD)
                </label>
                <input
                  type="number"
                  step="0.0001"
                  min="0.0001"
                  value={newRateInput}
                  onChange={(e) => setNewRateInput(e.target.value)}
                  placeholder="Ej. 46.5000"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Fuente</label>
                <input
                  type="text"
                  value={rateSource}
                  onChange={(e) => setRateSource(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={savingRate}
                className="w-full rounded-lg bg-slate-900 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
              >
                {savingRate ? 'Guardando tasa...' : 'Actualizar tasa BCV'}
              </button>
            </form>
          )}

          <div className="mt-4">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Últimos registros
            </h3>
            <ul className="divide-y divide-slate-100 text-xs">
              {rateHistory.map((item) => (
                <li key={item.id} className="flex items-center justify-between py-2">
                  <div>
                    <span className="font-semibold text-slate-900">
                      {formatRate(item.tasa_bs_por_usd)}
                    </span>
                    <span className="ml-2 text-slate-500">{item.fuente}</span>
                    <div className="text-[11px] text-slate-400">
                      {formatDateTime(item.created_at)}
                    </div>
                  </div>
                  {item.vigente && (
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                      Vigente
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Alertas de inventario */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Alertas de Stock Mínimo y Agotados
              </h2>
              <p className="text-xs text-slate-500">
                Artículos activos con stock actual menor o igual al stock mínimo
              </p>
            </div>
            {isAdmin && (
              <Link
                to="/inventory"
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                Reponer en Inventario
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>

          {loading ? (
            <p className="py-8 text-center text-sm text-slate-500">Cargando alertas...</p>
          ) : alerts.length === 0 ? (
            <EmptyState
              title="Sin alertas de stock"
              description="Todos los productos activos tienen existencias por encima de su nivel mínimo."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 font-semibold">Producto</th>
                    <th className="py-2 font-semibold">Tipo</th>
                    <th className="py-2 text-right font-semibold">Precio</th>
                    <th className="py-2 text-center font-semibold">Stock / Mín.</th>
                    <th className="py-2 text-right font-semibold">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {alerts.map((product) => (
                    <tr key={product.id} className="hover:bg-slate-50">
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold text-slate-900">{product.nombre}</div>
                        <div className="text-[11px] text-slate-500">
                          {product.sku} · {product.categoria_nombre}
                        </div>
                      </td>
                      <td className="py-2.5">
                        <PriceTypeBadge type={product.tipo_precio} />
                      </td>
                      <td className="py-2.5 text-right">
                        <div className="font-semibold text-slate-900">
                          {formatBs(product.precio_bs)}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {formatUsd(product.precio_usd_referencia)}
                        </div>
                      </td>
                      <td className="py-2.5 text-center font-semibold text-slate-800">
                        {product.stock_actual} / {product.stock_minimo}
                      </td>
                      <td className="py-2.5 text-right">
                        <StockAlertBadge level={product.nivel_alerta} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
