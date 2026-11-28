import { ArrowLeft, Printer } from 'lucide-react';
import { SaleDetail } from '../../types/api';
import { formatBs, formatDateTime, formatRate, formatUsd } from '../../utils/format';
import { PriceTypeBadge, SaleStatusBadge } from '../ui/StatusBadge';

interface SaleReceiptPrintProps {
  sale: SaleDetail;
  onBack?: () => void;
  backLabel?: string;
}

export function SaleReceiptPrint({
  sale,
  onBack,
  backLabel = 'Volver',
}: SaleReceiptPrintProps) {
  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            {backLabel}
          </button>
        ) : (
          <div />
        )}
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
        >
          <Printer className="h-4 w-4" />
          Imprimir / Guardar PDF
        </button>
      </div>

      <article className="print-sheet mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <header className="border-b border-dashed border-slate-300 pb-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">{sale.comercio.nombre}</h2>
              <p className="text-xs text-slate-600">RIF: {sale.comercio.rif}</p>
              <p className="text-xs text-slate-600">{sale.comercio.direccion}</p>
              <p className="text-xs text-slate-600">Tel: {sale.comercio.telefono}</p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Comprobante Interno / Nota de Entrega
              </p>
              <p className="mt-0.5 text-base font-bold text-slate-900">
                {sale.numero_comprobante}
              </p>
              <div className="mt-1">
                <SaleStatusBadge status={sale.estado} />
              </div>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-700 sm:grid-cols-2">
            <div>
              <span className="font-semibold text-slate-900">Fecha:</span>{' '}
              {formatDateTime(sale.created_at)}
            </div>
            <div>
              <span className="font-semibold text-slate-900">Cajero:</span>{' '}
              {sale.cajero_nombre ?? sale.cajero_username ?? `#${sale.user_id}`}
            </div>
            <div>
              <span className="font-semibold text-slate-900">Cliente:</span>{' '}
              {sale.cliente_nombre}
              {sale.cliente_documento ? ` (${sale.cliente_documento})` : ''}
            </div>
            <div>
              <span className="font-semibold text-slate-900">Tasa BCV aplicada:</span>{' '}
              {formatRate(sale.tasa_bcv_aplicada)} / USD
            </div>
          </div>

          {sale.estado === 'ANULADA' && (
            <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              <p className="font-bold">DOCUMENTO ANULADO</p>
              <p>Motivo: {sale.motivo_anulacion}</p>
              <p>
                Anulado por: {sale.anulada_por_nombre ?? `#${sale.anulada_por}`} ·{' '}
                {formatDateTime(sale.anulada_at)}
              </p>
            </div>
          )}
        </header>

        <section className="py-4">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 font-semibold">Artículo</th>
                <th className="py-2 text-center font-semibold">Cant.</th>
                <th className="py-2 text-right font-semibold">P. Unit (Bs.)</th>
                <th className="py-2 text-right font-semibold">Subtotal Bs.</th>
                <th className="py-2 text-right font-semibold">Subtotal USD</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-800">
              {sale.items.map((item) => (
                <tr key={item.id}>
                  <td className="py-2.5 pr-2">
                    <div className="font-medium text-slate-900">
                      {item.producto_nombre_snapshot}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500">
                      <span>{item.producto_sku}</span>
                      <PriceTypeBadge type={item.tipo_precio_snapshot} />
                    </div>
                  </td>
                  <td className="py-2.5 text-center font-medium">{item.cantidad}</td>
                  <td className="py-2.5 text-right">{formatBs(item.precio_unitario_bs)}</td>
                  <td className="py-2.5 text-right font-medium">{formatBs(item.subtotal_bs)}</td>
                  <td className="py-2.5 text-right text-slate-600">
                    {formatUsd(item.subtotal_usd)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="grid grid-cols-1 gap-4 border-t border-dashed border-slate-300 pt-4 sm:grid-cols-2">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Pagos Registrados
            </h3>
            <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
              {sale.pagos.map((pago) => (
                <li key={pago.id} className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-medium text-slate-900">
                      {pago.metodo_nombre ?? pago.metodo_codigo}
                    </span>
                    {pago.referencia && (
                      <span className="ml-1 text-[11px] text-slate-500">
                        (Ref: {pago.referencia})
                      </span>
                    )}
                  </div>
                  <div className="text-right">
                    <div className="font-medium text-slate-900">
                      {pago.moneda === 'USD'
                        ? formatUsd(pago.monto_original)
                        : formatBs(pago.monto_original)}
                    </div>
                    {pago.moneda === 'USD' && (
                      <div className="text-[11px] text-slate-500">
                        ≈ {formatBs(pago.monto_equivalente_bs)}
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-lg bg-slate-50 p-3.5 text-sm">
            <div className="flex items-center justify-between text-slate-700">
              <span>Total en Bolívares</span>
              <span className="text-base font-bold text-slate-900">
                {formatBs(sale.total_bs)}
              </span>
            </div>
            <div className="mt-1 flex items-center justify-between text-slate-600">
              <span>Equivalente USD</span>
              <span className="font-semibold text-slate-900">{formatUsd(sale.total_usd)}</span>
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-2 text-xs text-slate-600">
              <span>Vuelto entregado (Bs.)</span>
              <span className="font-semibold text-slate-900">{formatBs(sale.vuelto_bs)}</span>
            </div>
          </div>
        </section>

        <footer className="mt-6 border-t border-slate-100 pt-3 text-center text-[11px] text-slate-500">
          Documento de control interno no fiscal — Emitido con PuntoLocal VE
        </footer>
      </article>
    </div>
  );
}
