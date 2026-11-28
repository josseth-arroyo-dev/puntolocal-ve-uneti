-- ============================================================================
-- PuntoLocal VE — Migración 002: Índices de Rendimiento (04_MODELO_DATOS.md)
-- ============================================================================

CREATE INDEX idx_products_nombre_activo ON products (nombre, activo);
CREATE INDEX idx_products_stock_alerta ON products (activo, stock_actual, stock_minimo);
CREATE INDEX idx_sales_fecha_estado ON sales (created_at, estado);
CREATE INDEX idx_exchange_rates_vigente ON exchange_rates (vigente, created_at);
CREATE INDEX idx_kardex_product_fecha ON inventory_movements (product_id, created_at);
