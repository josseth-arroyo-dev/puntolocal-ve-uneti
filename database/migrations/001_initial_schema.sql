-- ============================================================================
-- PuntoLocal VE — Migración 001: Esquema Relacional Inicial (9 Tablas InnoDB)
-- Motor compatible: MySQL 8.0+ y MariaDB 10.4+
-- Charset: utf8mb4 / utf8mb4_unicode_ci
-- ============================================================================

CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  nombre VARCHAR(120) NOT NULL,
  username VARCHAR(60) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  rol ENUM('ADMIN', 'CAJERO') NOT NULL DEFAULT 'CAJERO',
  activo TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS exchange_rates (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  tasa_bs_por_usd DECIMAL(12, 4) NOT NULL,
  fuente VARCHAR(60) NOT NULL DEFAULT 'BCV_MANUAL',
  vigente TINYINT(1) NOT NULL DEFAULT 1,
  user_id BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT chk_exchange_rates_positive CHECK (tasa_bs_por_usd > 0),
  CONSTRAINT fk_exchange_rates_user FOREIGN KEY (user_id) REFERENCES users (id)
    ON UPDATE RESTRICT ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS categories (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  nombre VARCHAR(80) NOT NULL,
  activo TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_categories_nombre (nombre)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS products (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  sku VARCHAR(50) NOT NULL,
  nombre VARCHAR(160) NOT NULL,
  descripcion VARCHAR(255) NULL DEFAULT NULL,
  category_id BIGINT UNSIGNED NOT NULL,
  tipo_precio ENUM('BCV', 'FIJO_BS') NOT NULL DEFAULT 'BCV',
  precio_usd DECIMAL(12, 2) NULL DEFAULT NULL,
  precio_fijo_bs DECIMAL(12, 2) NULL DEFAULT NULL,
  costo_usd DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  stock_actual INT NOT NULL DEFAULT 0,
  stock_minimo INT NOT NULL DEFAULT 5,
  activo TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_products_sku (sku),
  CONSTRAINT chk_products_stock_actual CHECK (stock_actual >= 0),
  CONSTRAINT chk_products_stock_minimo CHECK (stock_minimo >= 0),
  CONSTRAINT fk_products_category FOREIGN KEY (category_id) REFERENCES categories (id)
    ON UPDATE RESTRICT ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payment_methods (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  codigo VARCHAR(40) NOT NULL,
  nombre VARCHAR(80) NOT NULL,
  moneda ENUM('VES', 'USD') NOT NULL,
  requiere_referencia TINYINT(1) NOT NULL DEFAULT 0,
  activo TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (id),
  UNIQUE KEY uq_payment_methods_codigo (codigo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sales (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  numero_comprobante VARCHAR(30) NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  cliente_nombre VARCHAR(120) NOT NULL DEFAULT 'Consumidor Final',
  cliente_documento VARCHAR(30) NULL DEFAULT NULL,
  tasa_bcv_aplicada DECIMAL(12, 4) NOT NULL,
  total_bs DECIMAL(14, 2) NOT NULL,
  total_usd DECIMAL(14, 2) NOT NULL,
  vuelto_bs DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
  estado ENUM('COMPLETADA', 'ANULADA') NOT NULL DEFAULT 'COMPLETADA',
  motivo_anulacion VARCHAR(255) NULL DEFAULT NULL,
  anulada_por BIGINT UNSIGNED NULL DEFAULT NULL,
  anulada_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_sales_numero_comprobante (numero_comprobante),
  CONSTRAINT fk_sales_user FOREIGN KEY (user_id) REFERENCES users (id)
    ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_sales_anulada_por FOREIGN KEY (anulada_por) REFERENCES users (id)
    ON UPDATE RESTRICT ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sale_items (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  sale_id BIGINT UNSIGNED NOT NULL,
  product_id BIGINT UNSIGNED NOT NULL,
  producto_nombre_snapshot VARCHAR(160) NOT NULL,
  tipo_precio_snapshot ENUM('BCV', 'FIJO_BS') NOT NULL,
  cantidad INT NOT NULL,
  precio_unitario_bs DECIMAL(12, 2) NOT NULL,
  precio_unitario_usd DECIMAL(12, 2) NOT NULL,
  subtotal_bs DECIMAL(14, 2) NOT NULL,
  subtotal_usd DECIMAL(14, 2) NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT chk_sale_items_cantidad CHECK (cantidad > 0),
  CONSTRAINT fk_sale_items_sale FOREIGN KEY (sale_id) REFERENCES sales (id)
    ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_sale_items_product FOREIGN KEY (product_id) REFERENCES products (id)
    ON UPDATE RESTRICT ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sale_payments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  sale_id BIGINT UNSIGNED NOT NULL,
  payment_method_id BIGINT UNSIGNED NOT NULL,
  moneda ENUM('VES', 'USD') NOT NULL,
  monto_original DECIMAL(14, 2) NOT NULL,
  monto_equivalente_bs DECIMAL(14, 2) NOT NULL,
  referencia VARCHAR(80) NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT chk_sale_payments_monto CHECK (monto_original > 0),
  CONSTRAINT fk_sale_payments_sale FOREIGN KEY (sale_id) REFERENCES sales (id)
    ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_sale_payments_method FOREIGN KEY (payment_method_id) REFERENCES payment_methods (id)
    ON UPDATE RESTRICT ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS inventory_movements (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  product_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  tipo ENUM('ENTRADA', 'SALIDA_VENTA', 'AJUSTE', 'ANULACION_VENTA') NOT NULL,
  cantidad INT NOT NULL,
  stock_anterior INT NOT NULL,
  stock_nuevo INT NOT NULL,
  referencia_id BIGINT UNSIGNED NULL DEFAULT NULL,
  motivo VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_inventory_movements_product FOREIGN KEY (product_id) REFERENCES products (id)
    ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_inventory_movements_user FOREIGN KEY (user_id) REFERENCES users (id)
    ON UPDATE RESTRICT ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
