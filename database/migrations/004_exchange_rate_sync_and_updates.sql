-- ============================================================================
-- PuntoLocal VE — Migración 004: Sincronización BCV automática y fecha_referencia
-- Idempotente y compatible con MySQL 8.0+ y MariaDB 10.4+
-- ============================================================================

-- 1. Permitir user_id NULL en exchange_rates para sincronizaciones automáticas del sistema
ALTER TABLE exchange_rates
  MODIFY COLUMN user_id BIGINT UNSIGNED NULL DEFAULT NULL;

-- 2. Agregar fecha_referencia DATE NULL AFTER fuente (si no existe)
SET @col_fecha_exists := (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'exchange_rates'
    AND COLUMN_NAME = 'fecha_referencia'
);

SET @ddl_fecha := IF(
  @col_fecha_exists = 0,
  'ALTER TABLE exchange_rates ADD COLUMN fecha_referencia DATE NULL DEFAULT NULL AFTER fuente',
  'SELECT 1'
);

PREPARE stmt_fecha FROM @ddl_fecha;
EXECUTE stmt_fecha;
DEALLOCATE PREPARE stmt_fecha;

-- 3. Completar fecha_referencia en registros existentes y estandarizar fuente
UPDATE exchange_rates
SET fecha_referencia = DATE(created_at)
WHERE fecha_referencia IS NULL;

UPDATE exchange_rates
SET fuente = 'BCV_MANUAL'
WHERE fuente IS NULL OR fuente NOT IN ('BCV_API', 'BCV_MANUAL');
