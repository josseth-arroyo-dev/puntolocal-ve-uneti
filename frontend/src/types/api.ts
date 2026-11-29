export type UserRole = 'ADMIN' | 'CAJERO';
export type PriceType = 'BCV' | 'FIJO_BS';
export type CurrencyCode = 'VES' | 'USD';
export type SaleStatus = 'COMPLETADA' | 'ANULADA';
export type InventoryMovementType = 'ENTRADA' | 'SALIDA_VENTA' | 'AJUSTE' | 'ANULACION_VENTA';
export type StockAlertLevel = 'AGOTADO' | 'BAJO_STOCK' | 'NORMAL';

export interface ApiSuccessEnvelope<T> {
  ok: true;
  message: string;
  data: T;
}

export interface ApiErrorDetail {
  field?: string;
  message: string;
}

export interface ApiErrorEnvelope {
  ok: false;
  error: {
    code: string;
    message: string;
    details: ApiErrorDetail[];
  };
}

export interface HealthInfo {
  status: string;
  app_mode: 'local' | 'demo';
  database: string;
  timestamp: string;
}

export interface AuthUser {
  id: number;
  nombre: string;
  username: string;
  rol: UserRole;
  activo: boolean;
}

export interface UserPublic extends AuthUser {
  created_at: string;
  updated_at: string;
}

export interface LoginResponse {
  token: string;
  user: AuthUser;
}

export type ExchangeRateSource = 'BCV_API' | 'BCV_MANUAL';
export type ExchangeRateOriginType = 'EXTERNA' | 'MANUAL';

export interface ExchangeRate {
  id: number;
  tasa_bs_por_usd: number;
  fuente: ExchangeRateSource;
  origen_tipo: ExchangeRateOriginType;
  fecha_referencia: string;
  fecha_hoy_ve: string;
  esta_desactualizada: boolean;
  vigente: boolean;
  user_id: number | null;
  usuario_nombre?: string | null;
  usuario_username?: string | null;
  created_at: string;
}

export interface ExchangeRateSyncResult {
  tasa_vigente: ExchangeRate | null;
  actualizada: boolean;
  fuente_api_fecha: string | null;
  advertencia_desactualizada: boolean;
  mensaje: string;
}

export interface Category {
  id: number;
  nombre: string;
  activo: boolean;
  total_productos: number;
  created_at: string;
}

export interface PaymentMethod {
  id: number;
  codigo: string;
  nombre: string;
  moneda: CurrencyCode;
  requiere_referencia: boolean;
  activo: boolean;
}

export interface Product {
  id: number;
  sku: string;
  nombre: string;
  descripcion: string | null;
  imagen_url: string | null;
  category_id: number;
  categoria_nombre?: string;
  tipo_precio: PriceType;
  precio_usd: number | null;
  precio_fijo_bs: number | null;
  costo_usd: number;
  stock_actual: number;
  stock_minimo: number;
  activo: boolean;
  precio_bs: number;
  precio_usd_referencia: number;
  tasa_bcv_aplicada: number;
  nivel_alerta: StockAlertLevel;
  created_at: string;
  updated_at: string;
}

export interface InventoryMovement {
  id: number;
  product_id: number;
  producto_sku?: string;
  producto_nombre?: string;
  user_id: number;
  usuario_nombre?: string;
  usuario_username?: string;
  tipo: InventoryMovementType;
  cantidad: number;
  stock_anterior: number;
  stock_nuevo: number;
  referencia_id: number | null;
  motivo: string;
  created_at: string;
}

export interface StoreInfo {
  nombre: string;
  rif: string;
  direccion: string;
  telefono: string;
}

export interface SaleItem {
  id: number;
  sale_id: number;
  product_id: number;
  producto_sku?: string;
  producto_nombre_snapshot: string;
  tipo_precio_snapshot: PriceType;
  cantidad: number;
  precio_unitario_bs: number;
  precio_unitario_usd: number;
  subtotal_bs: number;
  subtotal_usd: number;
}

export interface SalePayment {
  id: number;
  sale_id: number;
  payment_method_id: number;
  metodo_codigo?: string;
  metodo_nombre?: string;
  moneda: CurrencyCode;
  monto_original: number;
  monto_equivalente_bs: number;
  referencia: string | null;
  created_at: string;
}

export interface SaleSummary {
  id: number;
  numero_comprobante: string;
  user_id: number;
  cajero_nombre?: string;
  cajero_username?: string;
  cliente_nombre: string;
  cliente_documento: string | null;
  tasa_bcv_aplicada: number;
  total_bs: number;
  total_usd: number;
  vuelto_bs: number;
  estado: SaleStatus;
  motivo_anulacion: string | null;
  anulada_por: number | null;
  anulada_por_nombre?: string | null;
  anulada_at: string | null;
  created_at: string;
}

export interface SaleDetail extends SaleSummary {
  items: SaleItem[];
  pagos: SalePayment[];
  comercio: StoreInfo;
}

export interface PaymentMethodSummary {
  payment_method_id: number;
  codigo: string;
  nombre: string;
  moneda: CurrencyCode;
  cantidad_pagos: number;
  total_original: number;
  total_equivalente_bs: number;
}

export interface DailySummarySaleItem {
  id: number;
  numero_comprobante: string;
  created_at: string;
  cliente_nombre: string;
  cajero_nombre: string;
  total_bs: number;
  total_usd: number;
  vuelto_bs: number;
  tasa_bcv_aplicada: number;
  estado: SaleStatus;
}

export interface DailySummaryReport {
  fecha_inicio: string;
  fecha_fin: string;
  user_id: number | null;
  cantidad_ventas: number;
  cantidad_anuladas: number;
  total_bs: number;
  total_usd: number;
  total_recibido_bs: number;
  total_vuelto_bs: number;
  por_metodo_pago: PaymentMethodSummary[];
  ventas: DailySummarySaleItem[];
}

export interface InventoryReportItem extends Product {
  valor_venta_bs: number;
  valor_venta_usd: number;
  valor_costo_usd: number;
}

export interface InventoryReport {
  tasa_bcv_vigente: number;
  resumen: {
    total_productos_activos: number;
    total_unidades_stock: number;
    productos_agotados: number;
    productos_bajo_stock: number;
    valor_inventario_venta_bs: number;
    valor_inventario_venta_usd: number;
    valor_inventario_costo_usd: number;
  };
  productos: InventoryReportItem[];
  productos_por_reponer: InventoryReportItem[];
}
