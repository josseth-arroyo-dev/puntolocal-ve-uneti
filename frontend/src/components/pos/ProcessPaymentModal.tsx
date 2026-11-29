import { Check, CheckCircle2, Pencil, Plus, Trash2, X } from 'lucide-react';
import { KeyboardEvent as ReactKeyboardEvent, useEffect, useMemo, useState } from 'react';
import { AlertBanner } from '../ui/AlertBanner';
import { CurrencyCode, PaymentMethod } from '../../types/api';
import { formatBs, formatRate, formatUsd, round2 } from '../../utils/format';

export interface ConfirmedPaymentPayload {
  payment_method_id: number;
  moneda: CurrencyCode;
  monto_original: number;
  referencia: string | null;
}

interface ModalPaymentRow {
  id: string;
  payment_method_id: number;
  monto_original: string;
  referencia: string;
  editing: boolean;
}

interface ProcessPaymentModalProps {
  isOpen: boolean;
  totalBs: number;
  totalUsd: number;
  tasaBcv: number;
  itemCount: number;
  unitCount: number;
  paymentMethods: PaymentMethod[];
  submitting: boolean;
  apiError: string | null;
  onClearApiError: () => void;
  onClose: () => void;
  onConfirmSale: (payload: {
    cliente_nombre: string;
    cliente_documento: string | null;
    pagos: ConfirmedPaymentPayload[];
  }) => Promise<void>;
}

const TOLERANCE_BS = 0.01;

export function ProcessPaymentModal({
  isOpen,
  totalBs,
  totalUsd,
  tasaBcv,
  itemCount,
  unitCount,
  paymentMethods,
  submitting,
  apiError,
  onClearApiError,
  onClose,
  onConfirmSale,
}: ProcessPaymentModalProps) {
  const [clienteNombre, setClienteNombre] = useState('Consumidor Final');
  const [clienteDocumento, setClienteDocumento] = useState('');
  const [rows, setRows] = useState<ModalPaymentRow[]>([]);
  const [localError, setLocalError] = useState<string | null>(null);

  // Al abrir el modal, inicializar con 1 fila en edición en la posición 0
  useEffect(() => {
    if (!isOpen) return;
    setClienteNombre('Consumidor Final');
    setClienteDocumento('');
    setLocalError(null);
    if (paymentMethods.length > 0) {
      setRows([
        {
          id: `pay-${Date.now()}`,
          payment_method_id: paymentMethods[0].id,
          monto_original: '',
          referencia: '',
          editing: true,
        },
      ]);
    } else {
      setRows([]);
    }
  }, [isOpen, paymentMethods]);

  // Cerrar con ESC si no se está enviando la venta
  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !submitting) {
        e.preventDefault();
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, submitting, onClose]);

  const hasEditingRow = useMemo(() => rows.some((r) => r.editing), [rows]);

  const totals = useMemo(() => {
    let totalPagadoBs = 0;
    for (const row of rows) {
      const method = paymentMethods.find((m) => m.id === row.payment_method_id);
      const amt = Number(row.monto_original.replace(',', '.'));
      if (!method || !Number.isFinite(amt) || amt <= 0) continue;
      const eqBs = method.moneda === 'VES' ? round2(amt) : round2(amt * tasaBcv);
      totalPagadoBs = round2(totalPagadoBs + eqBs);
    }

    const totalPagadoUsd = tasaBcv > 0 ? round2(totalPagadoBs / tasaBcv) : 0;
    const restanteBs = round2(Math.max(0, totalBs - totalPagadoBs));
    const restanteUsd = tasaBcv > 0 ? round2(restanteBs / tasaBcv) : 0;
    const vueltoBs = round2(Math.max(0, totalPagadoBs - totalBs));
    const vueltoUsd = tasaBcv > 0 ? round2(vueltoBs / tasaBcv) : 0;
    const cubierto = totalBs > 0 && round2(totalPagadoBs + TOLERANCE_BS) >= totalBs;

    return {
      totalPagadoBs,
      totalPagadoUsd,
      restanteBs,
      restanteUsd,
      vueltoBs,
      vueltoUsd,
      cubierto,
    };
  }, [rows, paymentMethods, tasaBcv, totalBs]);

  const addPaymentBlockReason = useMemo(() => {
    if (hasEditingRow) {
      return 'Confirma (✓) o descarta el pago abierto antes de agregar otro.';
    }
    if (totals.restanteBs <= TOLERANCE_BS) {
      return 'El monto total ya está cubierto.';
    }
    return null;
  }, [hasEditingRow, totals.restanteBs]);

  if (!isOpen) return null;

  function getMethod(methodId: number): PaymentMethod | undefined {
    return paymentMethods.find((m) => m.id === methodId);
  }

  function handleAddPayment() {
    setLocalError(null);
    if (addPaymentBlockReason || paymentMethods.length === 0) return;

    const latestMethodId = rows[0]?.payment_method_id;
    const nextMethod =
      paymentMethods.find((m) => m.id !== latestMethodId) ?? paymentMethods[0];

    const newRow: ModalPaymentRow = {
      id: `pay-${Date.now()}-${rows.length}`,
      payment_method_id: nextMethod.id,
      monto_original: '',
      referencia: '',
      editing: true,
    };

    // Orden invertido: el nuevo pago SIEMPRE se inserta en posición 0 (arriba)
    setRows((prev) => [newRow, ...prev]);
  }

  function updateRow(id: string, patch: Partial<ModalPaymentRow>) {
    setLocalError(null);
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }

  function handleConfirmRow(id: string) {
    setLocalError(null);
    const target = rows.find((r) => r.id === id);
    if (!target) return;

    const amt = Number(target.monto_original.replace(',', '.'));
    if (!Number.isFinite(amt) || amt <= 0) {
      setLocalError('Ingresa un monto válido mayor a 0 antes de aceptar el pago.');
      return;
    }

    setRows((prev) =>
      prev.map((r) =>
        r.id === id
          ? { ...r, monto_original: round2(amt).toFixed(2), editing: false }
          : r,
      ),
    );
  }

  function handleEditRow(id: string) {
    setLocalError(null);
    if (hasEditingRow) {
      setLocalError('Primero confirma (✓) o descarta el pago que estás editando.');
      return;
    }
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, editing: true } : r)));
  }

  function handleDeleteRow(id: string) {
    setLocalError(null);
    setRows((prev) => prev.filter((r) => r.id !== id));
  }

  function handleFillRemaining(id: string) {
    setLocalError(null);
    const target = rows.find((r) => r.id === id);
    if (!target) return;
    const method = getMethod(target.payment_method_id);
    if (!method) return;

    let othersBs = 0;
    for (const other of rows) {
      if (other.id === id) continue;
      const otherMethod = getMethod(other.payment_method_id);
      const amt = Number(other.monto_original.replace(',', '.'));
      if (!otherMethod || !Number.isFinite(amt) || amt <= 0) continue;
      othersBs = round2(
        othersBs + (otherMethod.moneda === 'VES' ? round2(amt) : round2(amt * tasaBcv)),
      );
    }

    const neededBs = round2(Math.max(0, totalBs - othersBs));
    if (neededBs <= 0) return;

    const value =
      method.moneda === 'VES' ? neededBs : tasaBcv > 0 ? round2(neededBs / tasaBcv) : 0;
    updateRow(id, { monto_original: value.toFixed(2) });
  }

  function handleRowKeyDown(e: ReactKeyboardEvent<HTMLInputElement>, rowId: string) {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleConfirmRow(rowId);
    }
  }

  async function handleFinalConfirm() {
    setLocalError(null);
    onClearApiError();

    if (hasEditingRow) {
      setLocalError('Acepta (✓) o descarta el pago abierto antes de confirmar la venta.');
      return;
    }

    if (rows.length === 0 || !totals.cubierto) {
      setLocalError('Debes cubrir el total de la venta con al menos un pago confirmado.');
      return;
    }

    const pagos: ConfirmedPaymentPayload[] = [];
    for (const row of rows) {
      const method = getMethod(row.payment_method_id);
      const amt = Number(row.monto_original.replace(',', '.'));
      if (!method || !Number.isFinite(amt) || amt <= 0) continue;
      pagos.push({
        payment_method_id: method.id,
        moneda: method.moneda,
        monto_original: round2(amt),
        referencia: row.referencia.trim() || null,
      });
    }

    await onConfirmSale({
      cliente_nombre: clienteNombre.trim() || 'Consumidor Final',
      cliente_documento: clienteDocumento.trim() || null,
      pagos,
    });
  }

  const canConfirmSale =
    !submitting && rows.length > 0 && !hasEditingRow && totals.cubierto;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-procesar-pago-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* 1. Cabecera fija */}
        <header className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <h2
              id="modal-procesar-pago-title"
              className="text-sm font-bold uppercase tracking-wide text-[#0F172A]"
            >
              PROCESAR PAGO
            </h2>
            <p className="text-[11px] text-[#64748B]">
              {itemCount} {itemCount === 1 ? 'ítem' : 'ítems'} ({unitCount} und.) · Tasa BCV{' '}
              <span className="font-semibold tabular-nums text-[#4338CA]">
                {tasaBcv > 0 ? formatRate(tasaBcv) : '—'}
              </span>
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40"
            aria-label="Cerrar modal (ESC)"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        {/* 2. Bloque superior compacto fijo: Cliente + Total a Pagar */}
        <div className="shrink-0 space-y-3 border-b border-slate-200 bg-slate-50/70 px-5 py-3.5">
          {(apiError || localError) && (
            <AlertBanner
              type="error"
              message={(apiError || localError)!}
              onClose={() => {
                setLocalError(null);
                onClearApiError();
              }}
            />
          )}

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Cliente
              </label>
              <input
                type="text"
                value={clienteNombre}
                onChange={(e) => setClienteNombre(e.target.value)}
                placeholder="Consumidor Final"
                className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-[#0F172A] placeholder:text-slate-400 focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-[#EEF2FF]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Cédula / RIF (opcional)
              </label>
              <input
                type="text"
                value={clienteDocumento}
                onChange={(e) => setClienteDocumento(e.target.value)}
                placeholder="Ej. V-12345678"
                className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-[#0F172A] placeholder:text-slate-400 focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-[#EEF2FF]"
              />
            </div>
          </div>

          <div className="flex items-end justify-between rounded-xl bg-[#0F172A] px-4 py-3 text-white">
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Total a Pagar
              </span>
              <div className="text-2xl font-bold leading-tight tabular-nums text-white">
                {formatBs(totalBs)}
              </div>
            </div>
            <div className="text-right">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Equivalente USD
              </span>
              <div className="text-base font-semibold tabular-nums text-[#818CF8]">
                {formatUsd(totalUsd)} USD
              </div>
            </div>
          </div>
        </div>

        {/* 3. Sección MÉTODOS DE PAGO (nuevo pago SIEMPRE arriba, scroll interno controlado) */}
        <div className="flex min-h-0 flex-1 flex-col px-5 py-3.5">
          <div className="mb-2.5 flex shrink-0 items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#0F172A]">
                MÉTODOS DE PAGO
              </h3>
              {addPaymentBlockReason && (
                <p className="text-[11px] text-slate-500">{addPaymentBlockReason}</p>
              )}
            </div>

            <button
              type="button"
              disabled={Boolean(addPaymentBlockReason)}
              onClick={handleAddPayment}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#4F46E5] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#4338CA] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
            >
              <Plus className="h-3.5 w-3.5" />
              Agregar pago
            </button>
          </div>

          <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
            {rows.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 py-6 text-center text-xs text-slate-500">
                Pulsa <strong className="text-[#4F46E5]">+ Agregar pago</strong> para registrar un
                método de pago.
              </div>
            ) : (
              rows.map((row) => {
                const method = getMethod(row.payment_method_id);
                const isUsd = method?.moneda === 'USD';
                const parsedAmt = Number(row.monto_original.replace(',', '.'));
                const validAmt = Number.isFinite(parsedAmt) && parsedAmt > 0 ? round2(parsedAmt) : 0;
                const eqBs = isUsd ? round2(validAmt * tasaBcv) : validAmt;
                const eqUsd = isUsd ? validAmt : tasaBcv > 0 ? round2(validAmt / tasaBcv) : 0;

                if (row.editing) {
                  /* ESTADO ABIERTO / EDICIÓN */
                  return (
                    <div
                      key={row.id}
                      className="space-y-2.5 rounded-xl border-2 border-[#C7D2FE] bg-[#F8F9FF] p-3"
                    >
                      <div className="flex items-center gap-2">
                        <select
                          value={row.payment_method_id}
                          onChange={(e) =>
                            updateRow(row.id, { payment_method_id: Number(e.target.value) })
                          }
                          className="h-9 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-[#0F172A] focus:border-[#4F46E5] focus:outline-none"
                        >
                          {paymentMethods.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.nombre} ({m.moneda})
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          onClick={() => handleConfirmRow(row.id)}
                          title="Aceptar y confirmar pago (Enter)"
                          aria-label="Aceptar pago"
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#4F46E5] text-white shadow-sm transition hover:bg-[#4338CA]"
                        >
                          <Check className="h-4 w-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteRow(row.id)}
                          title="Descartar pago"
                          aria-label="Descartar pago"
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-red-200 bg-white text-red-600 transition hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <div className="mb-1 flex items-center justify-between gap-1">
                            <label className="text-[11px] font-semibold text-slate-700">
                              {isUsd ? 'Monto USD' : 'Monto Bs'}
                            </label>
                            <button
                              type="button"
                              onClick={() => handleFillRemaining(row.id)}
                              className="text-[11px] font-semibold text-[#4F46E5] hover:underline"
                            >
                              Completar saldo
                            </button>
                          </div>
                          <input
                            type="number"
                            step="0.01"
                            min="0.01"
                            autoFocus
                            value={row.monto_original}
                            onChange={(e) =>
                              updateRow(row.id, { monto_original: e.target.value })
                            }
                            onKeyDown={(e) => handleRowKeyDown(e, row.id)}
                            placeholder="0.00"
                            className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-bold tabular-nums text-[#0F172A] placeholder:text-slate-400 focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-[#EEF2FF]"
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-slate-500">
                            {isUsd ? 'Monto Bs (calculado)' : 'Monto USD (calculado)'}
                          </label>
                          <input
                            type="text"
                            readOnly
                            tabIndex={-1}
                            value={isUsd ? formatBs(eqBs) : formatUsd(eqUsd)}
                            className="h-9 w-full cursor-default rounded-lg border border-slate-200 bg-slate-100 px-2.5 text-xs font-semibold tabular-nums text-slate-600"
                          />
                        </div>
                      </div>

                      <div>
                        <input
                          type="text"
                          value={row.referencia}
                          onChange={(e) => updateRow(row.id, { referencia: e.target.value })}
                          onKeyDown={(e) => handleRowKeyDown(e, row.id)}
                          placeholder={
                            method?.requiere_referencia
                              ? 'Nro. de referencia (sugerido para este método)'
                              : 'Nro. de referencia (opcional)'
                          }
                          className={`h-8 w-full rounded-lg border px-2.5 text-xs placeholder:text-slate-400 focus:border-[#4F46E5] focus:outline-none ${
                            method?.requiere_referencia
                              ? 'border-indigo-300 bg-white text-[#0F172A]'
                              : 'border-slate-200 bg-white text-slate-700'
                          }`}
                        />
                      </div>
                    </div>
                  );
                }

                /* ESTADO CERRADO / CONFIRMADO (fila compacta de 1 línea) */
                return (
                  <div
                    key={row.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                  >
                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
                          isUsd
                            ? 'bg-[#ECFDF5] text-[#065F46] ring-[#A7F3D0]'
                            : 'bg-[#EEF2FF] text-[#4338CA] ring-[#C7D2FE]'
                        }`}
                      >
                        {method?.nombre ?? 'Método'}
                      </span>

                      <span className="font-bold tabular-nums text-[#0F172A]">
                        {isUsd ? formatUsd(validAmt) : formatBs(validAmt)}
                      </span>

                      <span className="tabular-nums text-slate-500">
                        ({isUsd ? formatBs(eqBs) : formatUsd(eqUsd)})
                      </span>

                      {row.referencia && (
                        <span className="truncate rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                          Ref: {row.referencia}
                        </span>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleEditRow(row.id)}
                        title="Editar pago"
                        aria-label="Editar pago"
                        className="rounded-md p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-[#4F46E5]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteRow(row.id)}
                        title="Eliminar pago"
                        aria-label="Eliminar pago"
                        className="rounded-md p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* 4. Resumen y botón CONFIRMAR VENTA fijos abajo */}
        <footer className="shrink-0 space-y-2.5 border-t border-slate-200 bg-slate-50 px-5 py-3.5">
          <div className="space-y-1 text-xs tabular-nums">
            <div className="flex items-center justify-between text-slate-700">
              <span>Total pagado</span>
              <span className="font-bold text-[#0F172A]">
                {formatBs(totals.totalPagadoBs)}{' '}
                <span className="font-normal text-slate-500">
                  ({formatUsd(totals.totalPagadoUsd)})
                </span>
              </span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-slate-700">Restante</span>
              <span
                className={`font-bold ${
                  totals.restanteBs <= TOLERANCE_BS ? 'text-[#059669]' : 'text-[#B45309]'
                }`}
              >
                {formatBs(totals.restanteBs)}{' '}
                <span className="font-normal opacity-80">
                  ({formatUsd(totals.restanteUsd)})
                </span>
              </span>
            </div>
          </div>

          {totals.vueltoBs > 0 && (
            <div className="flex items-center justify-between rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-2 text-xs tabular-nums text-[#065F46]">
              <span className="font-semibold">Cambio / Vuelto</span>
              <span className="font-bold">
                {formatBs(totals.vueltoBs)}{' '}
                <span className="font-medium opacity-80">({formatUsd(totals.vueltoUsd)})</span>
              </span>
            </div>
          )}

          <button
            type="button"
            disabled={!canConfirmSale}
            onClick={() => void handleFinalConfirm()}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#10B981] text-sm font-bold uppercase tracking-wide text-white shadow-sm transition hover:bg-[#059669] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" />
            {submitting ? 'Registrando venta...' : 'CONFIRMAR VENTA'}
          </button>
        </footer>
      </div>
    </div>
  );
}
