-- ============================================================================
-- PuntoLocal VE — Seed 001: Métodos de Pago, Categorías y Catálogo Papelería
-- Idempotente: utiliza INSERT IGNORE sobre claves UNIQUE.
-- ============================================================================

-- 1. Métodos de pago (6 métodos estándar Venezuela)
INSERT IGNORE INTO payment_methods (codigo, nombre, moneda, requiere_referencia, activo) VALUES
  ('EFECTIVO_BS', 'Efectivo Bs', 'VES', 0, 1),
  ('PAGO_MOVIL', 'Pago Móvil', 'VES', 1, 1),
  ('PUNTO_VENTA', 'Punto de Venta', 'VES', 1, 1),
  ('DIVISA_USD', 'Divisa USD', 'USD', 0, 1),
  ('ZELLE', 'Zelle', 'USD', 1, 1),
  ('TRANSFERENCIA_BS', 'Transferencia Bs', 'VES', 1, 1);

-- 2. Categorías base (Caso Papelería)
INSERT IGNORE INTO categories (nombre, activo) VALUES
  ('Cuadernos y Libretas', 1),
  ('Escritura', 1),
  ('Artículos de Oficina', 1),
  ('Escolar y Manualidades', 1);

-- 3. Productos iniciales (12 artículos: mezcla BCV y FIJO_BS, incluye 3 alertas de stock)
INSERT IGNORE INTO products (
  sku, nombre, descripcion, category_id, tipo_precio, precio_usd, precio_fijo_bs, costo_usd, stock_actual, stock_minimo, activo
) VALUES
  (
    'PAP-RESMA-CARTA',
    'Resma de Papel Bond Carta 500 Hojas',
    'Resma tamaño carta 75g marca Alpes',
    (SELECT id FROM categories WHERE nombre = 'Artículos de Oficina' LIMIT 1),
    'BCV', 6.50, NULL, 4.80, 24, 5, 1
  ),
  (
    'CUA-EMP-100',
    'Cuaderno Empastado 100 Hojas Una Línea',
    'Tapa dura cosido tamaño escolar',
    (SELECT id FROM categories WHERE nombre = 'Cuadernos y Libretas' LIMIT 1),
    'BCV', 2.40, NULL, 1.50, 40, 10, 1
  ),
  (
    'CUA-ESP-80',
    'Libreta Espiral 80 Hojas Cuadriculada',
    'Libreta universitaria espiral metálico',
    (SELECT id FROM categories WHERE nombre = 'Cuadernos y Libretas' LIMIT 1),
    'BCV', 1.85, NULL, 1.10, 18, 8, 1
  ),
  (
    'ESC-BOL-AZUL',
    'Bolígrafo Punta Fina Azul',
    'Trazo suave tinta azul 0.7mm',
    (SELECT id FROM categories WHERE nombre = 'Escritura' LIMIT 1),
    'FIJO_BS', NULL, 25.00, 0.25, 85, 20, 1
  ),
  (
    'ESC-LAP-HB2',
    'Lápiz de Grafito HB #2 con Borrador',
    'Lápiz escolar madera resistente',
    (SELECT id FROM categories WHERE nombre = 'Escritura' LIMIT 1),
    'FIJO_BS', NULL, 15.00, 0.15, 110, 25, 1
  ),
  (
    'ESC-MARC-PIZ',
    'Marcador para Pizarra Acrílica Negro',
    'Punta biselada borrable en seco',
    (SELECT id FROM categories WHERE nombre = 'Escritura' LIMIT 1),
    'BCV', 1.25, NULL, 0.70, 4, 8, 1
  ),
  (
    'OFI-CARP-MAN',
    'Carpeta Manila Tamaño Carta',
    'Cartulina manila estándar con pestaña',
    (SELECT id FROM categories WHERE nombre = 'Artículos de Oficina' LIMIT 1),
    'FIJO_BS', NULL, 20.00, 0.18, 60, 15, 1
  ),
  (
    'OFI-GRAP-5000',
    'Caja de Grapas Estándar 26/6 x 5000',
    'Grapas galvanizadas para oficina',
    (SELECT id FROM categories WHERE nombre = 'Artículos de Oficina' LIMIT 1),
    'BCV', 1.60, NULL, 0.95, 15, 5, 1
  ),
  (
    'OFI-FOT-BN',
    'Servicio Fotocopia Blanco y Negro Carta',
    'Impresión/copia en papel bond carta por cara',
    (SELECT id FROM categories WHERE nombre = 'Artículos de Oficina' LIMIT 1),
    'FIJO_BS', NULL, 10.00, 0.05, 500, 50, 1
  ),
  (
    'MAN-COL-12',
    'Caja de Colores Largos 12 Unidades',
    'Lápices de colores escolares punta resistente',
    (SELECT id FROM categories WHERE nombre = 'Escolar y Manualidades' LIMIT 1),
    'BCV', 2.90, NULL, 1.80, 3, 6, 1
  ),
  (
    'MAN-PEGA-BLAN',
    'Pega Escolar Blanca 120ml',
    'Adhesivo líquido lavable no tóxico',
    (SELECT id FROM categories WHERE nombre = 'Escolar y Manualidades' LIMIT 1),
    'BCV', 1.50, NULL, 0.85, 22, 6, 1
  ),
  (
    'MAN-CART-ESC',
    'Pliego de Cartulina Escolar Varios Colores',
    'Cartulina 180g para láminas y maquetas',
    (SELECT id FROM categories WHERE nombre = 'Escolar y Manualidades' LIMIT 1),
    'FIJO_BS', NULL, 35.00, 0.40, 0, 10, 1
  );
