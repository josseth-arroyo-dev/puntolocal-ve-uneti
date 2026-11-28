import { Ban, Eye, Search } from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { SaleReceiptPrint } from '../components/receipts/SaleReceiptPrint';
import { AlertBanner } from '../components/ui/AlertBanner';
import { EmptyState } from '../components/ui/EmptyState';
import { SaleStatusBadge } from '../components/ui/StatusBadge';
import { useAuth } from '../context/useAuth';
import { getErrorMessage } from '../services/httpClient';
import { salesApi } from '../services/sales.api';
import { SaleDetail, SaleStatus, SaleSummary } from '../types/api';
import { formatBs, formatDateTime, formatRate, formatUsd } from '../utils/format';

export function SalesHistoryPage() {
  const { user } = useAuth();
  const isAdmin = user?.rol === 'ADMIN';

  const [sales, setSales] = useState<SaleSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Filtros
  const [fechaInicio, setFechaInicio] = useState('');
  const [fechaFin, setFechaFin] = useState('');
  const [estado, setEstado] = useState('');
  const [search, setSearch] = useState('');

  // Detalle / comprobante
  const [selectedSale, setSelectedSale] = useState<SaleDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Panel inline de anulación (solo ADMIN)
  const [cancelTarget, setCancelTarget] = useState<SaleSummary | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const loadSales = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await salesApi.list({
        fecha_inicio: fechaInicio || undefined,
        fecha_fin: fechaFin || undefined,
        estado: (estado as SaleStatus) || undefined,
        search: search.trim() || undefined,
        limit: 150,
      });
      setSales(list);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [fechaInicio, fechaFin, estado, search]);

  useEffect(() => {
    void loadSales();
  }, [loadSales]);

  async function handleInspectSale(saleId: number) {
    setLoadingDetail(true);
    setError(null);
    try {
      const detail = await salesApi.getById(saleId);
      setSelectedSale(detail);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoadingDetail(false);
    }
  }

  async function handleCancelSubmit(e: FormEvent) {
    e.preventDefault();
    if (!cancelTarget) return;
    setError(null);
    setFeedback(null);

    if (cancelReason.trim().length < 5) {
      setError('El motivo de anulación debe tener al menos 5 caracteres.');
      return;
    }

    setCancelling(true);
    try {
      const cancelled = await salesApi.cancel(cancelTarget.id, cancelReason.trim());
      setFeedback(
        `Venta ${cancelled.numero_comprobante} anulada correctamente. El inventario fue reintegrado en kardex.`,
      );
      setCancelTarget(null);
      setCancelReason('');
      await loadSales();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setCancelling(false);
    }
  }

  if (selectedSale) {
    return (
      <SaleReceiptPrint
        sale={selectedSale}
        onBack={() => setSelectedSale(null)}
        backLabel="Volver al historial de ventas"
      />
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Historial de Ventas</h1>
        <p className="text-xs text-slate-600">
          {isAdmin
            ? 'Consulta de todos los comprobantes emitidos, reimpresión y anulación controlada'
            : 'Consulta y reimpresión de tus ventas del turno'}
        </p>
      </div>

      {error && <AlertBanner type="error" message={error} onClose={() => setError(null)} />}
      {feedback && (
        <AlertBanner type="success" message={feedback} onClose={() => setFeedback(null)} />
      )}

      {/* Panel inline de anulación (solo ADMIN) */}
      {isAdmin && cancelTarget && (
        <section className="rounded-xl border border-red-200 bg-red-50/70 p-5">
          <h2 className="text-sm font-bold text-red-900">
            Anular Comprobante {cancelTarget.numero_comprobante}
          </h2>
          <p className="mt-1 text-xs text-red-800">
            Esta acción cambiará el estado a <strong>ANULADA</strong> y devolverá automáticamente
            las unidades vendidas al inventario registrando <code>ANULACION_VENTA</code> en el
            kardex.
          </p>
          <form onSubmit={handleCancelSubmit} className="mt-3 flex flex-col gap-3 sm:flex-row">
            <input
              type="text"
              minLength={5}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Escribe el motivo obligatorio de la anulación (mín. 5 caracteres)..."
              className="flex-1 rounded-lg border border-red-300 bg-white px-3 py-2 text-xs focus:border-red-500 focus:outline-none"
              required
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setCancelTarget(null);
                  setCancelReason('');
                }}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={cancelling}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {cancelling ? 'Anulando...' : 'Confirmar Anulación'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Filtros */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="N° comprobante o cliente..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-xs focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <select
          value={estado}
          onChange={(e) => setEstado(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
        >
          <option value="">Todos los estados</option>
          <option value="COMPLETADA">Completadas</option>
          <option value="ANULADA">Anuladas</option>
        </select>

        <input
          type="date"
          value={fechaInicio}
          onChange={(e) => setFechaInicio(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
          aria-label="Fecha inicio"
        />

        <input
          type="date"
          value={fechaFin}
          onChange={(e) => setFechaFin(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
          aria-label="Fecha fin"
        />
      </div>

      {/* Tabla de ventas */}
      <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <p className="py-10 text-center text-sm text-slate-500">Cargando ventas...</p>
        ) : sales.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="Sin ventas para los filtros seleccionados"
              description="Registra una venta en el POS o amplía el rango de fechas."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="px-4 py-3 font-semibold">Comprobante</th>
                  <th className="px-4 py-3 font-semibold">Fecha</th>
                  <th className="px-4 py-3 font-semibold">Cliente</th>
                  <th className="px-4 py-3 font-semibold">Cajero</th>
                  <th className="px-4 py-3 text-right font-semibold">Tasa BCV</th>
                  <th className="px-4 py-3 text-right font-semibold">Total Bs. / USD</th>
                  <th className="px-4 py-3 text-center font-semibold">Estado</th>
                  <th className="px-4 py-3 text-right font-semibold">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sales.map((sale) => (
                  <tr key={sale.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono font-bold text-slate-900">
                      {sale.numero_comprobante}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                      {formatDateTime(sale.created_at)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{sale.cliente_nombre}</div>
                      {sale.cliente_documento && (
                        <div className="text-[11px] text-slate-500">{sale.cliente_documento}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {sale.cajero_nombre ?? sale.cajero_username}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-600">
                      {formatRate(sale.tasa_bcv_aplicada)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="font-bold text-slate-900">{formatBs(sale.total_bs)}</div>
                      <div className="text-[11px] text-indigo-700">{formatUsd(sale.total_usd)}</div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <SaleStatusBadge status={sale.estado} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={loadingDetail}
                          onClick={() => void handleInspectSale(sale.id)}
                          className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <Eye className="h-3 w-3" />
                          Ver / Imprimir
                        </button>
                        {isAdmin && sale.estado === 'COMPLETADA' && (
                          <button
                            type="button"
                            onClick={() => {
                              setCancelTarget(sale);
                              setCancelReason('');
                              setError(null);
                            }}
                            className="inline-flex items-center gap-1 rounded border border-red-200 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50"
                          >
                            <Ban className="h-3 w-3" />
                            Anular
                          </button>
                        )}
                      </div>
                    </td>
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
