import { Ban, Eye, Search } from 'lucide-react';
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { SaleReceiptPrint } from '../components/receipts/SaleReceiptPrint';
import { AlertBanner } from '../components/ui/AlertBanner';
import { EmptyState } from '../components/ui/EmptyState';
import { SortableHeader } from '../components/ui/SortableHeader';
import { SaleStatusBadge } from '../components/ui/StatusBadge';
import { useTableSort } from '../components/ui/useTableSort';
import { useAuth } from '../context/useAuth';
import { getErrorMessage } from '../services/httpClient';
import { salesApi } from '../services/sales.api';
import { SaleDetail, SaleStatus, SaleSummary } from '../types/api';
import { formatBs, formatDateTime, formatRate, formatUsd } from '../utils/format';

type SaleSortKey =
  | 'numero_comprobante'
  | 'created_at'
  | 'cliente_nombre'
  | 'cajero_nombre'
  | 'tasa_bcv_aplicada'
  | 'total_bs'
  | 'estado';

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

  const saleAccessors = useMemo<Record<SaleSortKey, (item: SaleSummary) => string | number>>(
    () => ({
      numero_comprobante: (s) => s.numero_comprobante,
      created_at: (s) => new Date(s.created_at).getTime() || 0,
      cliente_nombre: (s) => s.cliente_nombre,
      cajero_nombre: (s) => s.cajero_nombre ?? s.cajero_username ?? '',
      tasa_bcv_aplicada: (s) => s.tasa_bcv_aplicada,
      total_bs: (s) => s.total_bs,
      estado: (s) => s.estado,
    }),
    [],
  );

  const {
    sortedItems: sortedSales,
    sortKey,
    sortDirection,
    toggleSort,
  } = useTableSort(sales, saleAccessors, 'created_at', 'desc');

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
      <div className="print-unlock h-full overflow-y-auto pr-1">
        <SaleReceiptPrint
          sale={selectedSale}
          onBack={() => setSelectedSale(null)}
          backLabel="Volver al historial de ventas"
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3.5 lg:h-full lg:overflow-hidden">
      <div className="shrink-0">
        <h1 className="text-lg font-bold tracking-tight text-[#0F172A]">Historial de Ventas</h1>
        <p className="text-xs text-[#64748B]">
          {isAdmin
            ? 'Consulta de todos los comprobantes emitidos, reimpresión y anulación controlada'
            : 'Consulta y reimpresión de tus ventas del turno'}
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

      {/* Panel inline de anulación (solo ADMIN) */}
      {isAdmin && cancelTarget && (
        <section className="shrink-0 rounded-xl border border-red-200 bg-red-50/70 p-4">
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
      <div className="grid shrink-0 grid-cols-1 gap-2.5 rounded-xl border border-[#E2E8F0] bg-white p-3.5 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="N° comprobante o cliente..."
            className="h-9 w-full rounded-lg border border-slate-300 pl-9 pr-3 text-xs focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-[#EEF2FF]"
          />
        </div>

        <select
          value={estado}
          onChange={(e) => setEstado(e.target.value)}
          className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs focus:border-[#4F46E5] focus:outline-none"
        >
          <option value="">Todos los estados</option>
          <option value="COMPLETADA">Completadas</option>
          <option value="ANULADA">Anuladas</option>
        </select>

        <input
          type="date"
          value={fechaInicio}
          onChange={(e) => setFechaInicio(e.target.value)}
          className="h-9 rounded-lg border border-slate-300 px-3 text-xs focus:border-[#4F46E5] focus:outline-none"
          aria-label="Fecha inicio"
        />

        <input
          type="date"
          value={fechaFin}
          onChange={(e) => setFechaFin(e.target.value)}
          className="h-9 rounded-lg border border-slate-300 px-3 text-xs focus:border-[#4F46E5] focus:outline-none"
          aria-label="Fecha fin"
        />
      </div>

      {/* Tabla de ventas */}
      <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-sm">
        {loading ? (
          <p className="py-10 text-center text-sm text-slate-500">Cargando ventas...</p>
        ) : sortedSales.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="Sin ventas para los filtros seleccionados"
              description="Registra una venta en el POS o amplía el rango de fechas."
            />
          </div>
        ) : (
          <div className="min-h-0 flex-1 overflow-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50">
                <tr>
                  <SortableHeader
                    label="Comprobante"
                    sortKey="numero_comprobante"
                    activeKey={sortKey}
                    direction={sortDirection}
                    onSort={toggleSort}
                  />
                  <SortableHeader
                    label="Fecha"
                    sortKey="created_at"
                    activeKey={sortKey}
                    direction={sortDirection}
                    onSort={toggleSort}
                  />
                  <SortableHeader
                    label="Cliente"
                    sortKey="cliente_nombre"
                    activeKey={sortKey}
                    direction={sortDirection}
                    onSort={toggleSort}
                  />
                  <SortableHeader
                    label="Cajero"
                    sortKey="cajero_nombre"
                    activeKey={sortKey}
                    direction={sortDirection}
                    onSort={toggleSort}
                  />
                  <SortableHeader
                    label="Tasa BCV"
                    sortKey="tasa_bcv_aplicada"
                    activeKey={sortKey}
                    direction={sortDirection}
                    onSort={toggleSort}
                    align="right"
                  />
                  <SortableHeader
                    label="Total Bs. / USD"
                    sortKey="total_bs"
                    activeKey={sortKey}
                    direction={sortDirection}
                    onSort={toggleSort}
                    align="right"
                  />
                  <SortableHeader
                    label="Estado"
                    sortKey="estado"
                    activeKey={sortKey}
                    direction={sortDirection}
                    onSort={toggleSort}
                    align="center"
                  />
                  <th className="px-4 py-2.5 text-right font-semibold text-[#64748B]">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sortedSales.map((sale) => (
                  <tr key={sale.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-2.5 font-mono font-bold text-[#0F172A]">
                      {sale.numero_comprobante}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-slate-600 tabular-nums">
                      {formatDateTime(sale.created_at)}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="font-medium text-[#0F172A]">{sale.cliente_nombre}</div>
                      {sale.cliente_documento && (
                        <div className="text-[11px] text-[#64748B]">{sale.cliente_documento}</div>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">
                      {sale.cajero_nombre ?? sale.cajero_username}
                    </td>
                    <td className="px-4 py-2.5 text-right text-slate-600 tabular-nums">
                      {formatRate(sale.tasa_bcv_aplicada)}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      <div className="font-bold text-[#0F172A]">{formatBs(sale.total_bs)}</div>
                      <div className="text-[11px] text-[#4338CA]">{formatUsd(sale.total_usd)}</div>
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      <SaleStatusBadge status={sale.estado} />
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={loadingDetail}
                          onClick={() => void handleInspectSale(sale.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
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
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50"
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
