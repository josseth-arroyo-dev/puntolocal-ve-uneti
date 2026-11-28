export type UserRole = 'ADMIN' | 'CAJERO';
export type PriceType = 'BCV' | 'FIJO_BS';
export type CurrencyCode = 'VES' | 'USD';
export type SaleStatus = 'COMPLETADA' | 'ANULADA';
export type InventoryMovementType = 'ENTRADA' | 'SALIDA_VENTA' | 'AJUSTE' | 'ANULACION_VENTA';
export type StockAlertLevel = 'AGOTADO' | 'BAJO_STOCK' | 'NORMAL';

export interface AuthUser {
  id: number;
  nombre: string;
  username: string;
  rol: UserRole;
  activo: boolean;
}

export interface UserRecord {
  id: number;
  nombre: string;
  username: string;
  password_hash: string;
  rol: UserRole;
  activo: number;
  created_at: Date;
  updated_at: Date;
}

export interface UserPublic {
  id: number;
  nombre: string;
  username: string;
  rol: UserRole;
  activo: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface ExchangeRateRecord {
  id: number;
  tasa_bs_por_usd: number;
  fuente: string;
  vigente: boolean;
  user_id: number;
  usuario_nombre?: string;
  usuario_username?: string;
  created_at: Date;
}

export interface CategoryRecord {
  id: number;
  nombre: string;
  activo: boolean;
  created_at: Date;
}

export interface PaymentMethodRecord {
  id: number;
  codigo: string;
  nombre: string;
  moneda: CurrencyCode;
  requiere_referencia: boolean;
  activo: boolean;
}

export interface ProductRecord {
  id: number;
  sku: string;
  nombre: string;
  descripcion: string | null;
  category_id: number;
  categoria_nombre?: string;
  tipo_precio: PriceType;
  precio_usd: number | null;
  precio_fijo_bs: number | null;
  costo_usd: number;
  stock_actual: number;
  stock_minimo: number;
  activo: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface ProductWithCalculatedPrices extends ProductRecord {
  precio_bs: number;
  precio_usd_referencia: number;
  tasa_bcv_aplicada: number;
  nivel_alerta: StockAlertLevel;
}
