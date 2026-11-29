-- ============================================================================
-- PuntoLocal VE — Migración 003: Imagen local opcional en products
-- Idempotente y compatible con MySQL 8.0+ y MariaDB 10.4+
-- ============================================================================

SET @col_exists := (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'products'
    AND COLUMN_NAME = 'imagen_url'
);

SET @ddl := IF(
  @col_exists = 0,
  'ALTER TABLE products ADD COLUMN imagen_url VARCHAR(255) NULL DEFAULT NULL AFTER descripcion',
  'SELECT 1'
);

PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
