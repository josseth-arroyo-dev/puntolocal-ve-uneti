import {
  InventoryMovementType,
  PriceType,
  SaleStatus,
  StockAlertLevel,
  UserRole,
} from '../../types/api';

type BadgeVariant = 'indigo' | 'teal' | 'red' | 'amber' | 'emerald' | 'slate' | 'sky';

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  indigo: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  teal: 'bg-teal-50 text-teal-700 ring-teal-200',
  red: 'bg-red-50 text-red-700 ring-red-200',
  amber: 'bg-amber-50 text-amber-800 ring-amber-200',
  emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  slate: 'bg-slate-100 text-slate-700 ring-slate-200',
  sky: 'bg-sky-50 text-sky-700 ring-sky-200',
};

export function StatusBadge({ label, variant }: { label: string; variant: BadgeVariant }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${VARIANT_CLASSES[variant]}`}
    >
      {label}
    </span>
  );
}

export function PriceTypeBadge({ type }: { type: PriceType }) {
  return type === 'BCV' ? (
    <StatusBadge label="BCV" variant="indigo" />
  ) : (
    <StatusBadge label="Fijo Bs" variant="teal" />
  );
}

export function StockAlertBadge({ level }: { level: StockAlertLevel }) {
  if (level === 'AGOTADO') return <StatusBadge label="Agotado" variant="red" />;
  if (level === 'BAJO_STOCK') return <StatusBadge label="Bajo Stock" variant="amber" />;
  return <StatusBadge label="Disponible" variant="emerald" />;
}

export function SaleStatusBadge({ status }: { status: SaleStatus }) {
  return status === 'COMPLETADA' ? (
    <StatusBadge label="Completada" variant="emerald" />
  ) : (
    <StatusBadge label="Anulada" variant="red" />
  );
}

export function RoleBadge({ role }: { role: UserRole }) {
  return role === 'ADMIN' ? (
    <StatusBadge label="ADMIN" variant="indigo" />
  ) : (
    <StatusBadge label="CAJERO" variant="sky" />
  );
}

export function MovementTypeBadge({ type }: { type: InventoryMovementType }) {
  switch (type) {
    case 'ENTRADA':
      return <StatusBadge label="Entrada" variant="emerald" />;
    case 'SALIDA_VENTA':
      return <StatusBadge label="Venta POS" variant="sky" />;
    case 'AJUSTE':
      return <StatusBadge label="Ajuste" variant="amber" />;
    case 'ANULACION_VENTA':
      return <StatusBadge label="Anulación" variant="indigo" />;
  }
}
