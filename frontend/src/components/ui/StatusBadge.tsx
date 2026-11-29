import {
  InventoryMovementType,
  PriceType,
  SaleStatus,
  StockAlertLevel,
  UserRole,
} from '../../types/api';

type BadgeVariant = 'indigo' | 'mint' | 'red' | 'amber' | 'emerald' | 'slate' | 'sky';

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  indigo: 'bg-[#EEF2FF] text-[#4338CA] ring-[#C7D2FE]',
  mint: 'bg-[#ECFDF5] text-[#065F46] ring-[#A7F3D0]',
  red: 'bg-red-50 text-red-700 ring-red-200',
  amber: 'bg-[#FEF3C7] text-[#B45309] ring-[#FDE68A]',
  emerald: 'bg-[#ECFDF5] text-[#059669] ring-[#A7F3D0]',
  slate: 'bg-slate-100 text-slate-700 ring-slate-200',
  sky: 'bg-sky-50 text-sky-700 ring-sky-200',
};

export function StatusBadge({ label, variant }: { label: string; variant: BadgeVariant }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${VARIANT_CLASSES[variant]}`}
    >
      {label}
    </span>
  );
}

export function PriceTypeBadge({ type }: { type: PriceType }) {
  return type === 'BCV' ? (
    <StatusBadge label="BCV" variant="indigo" />
  ) : (
    <StatusBadge label="Fijo Bs" variant="mint" />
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
