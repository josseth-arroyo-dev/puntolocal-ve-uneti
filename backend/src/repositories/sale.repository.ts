import crypto from 'node:crypto';
import { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database';
import { AppError } from '../middlewares/errorHandler';
import {
  CurrencyCode,
  PriceType,
  SaleDetail,
  SaleItemRecord,
  SalePaymentRecord,
  SaleRecord,
  SaleStatus,
  StoreInfo,
} from '../types/domain';
import {
  calculatePaymentsAndChange,
  calculateSaleLineItem,
  calculateSaleTotals,
  consolidateSaleItems,
  RawCartItem,
  RawSalePayment,
} from '../utils/saleCalculations';

interface ExchangeRateLockRow extends RowDataPacket {
  id: number;
  tasa_bs_por_usd: number;
}

interface ProductLockRow extends RowDataPacket {
  id: number;
  sku: string;
  nombre: string;
  tipo_precio: PriceType;
  precio_usd: number | null;
  precio_fijo_bs: number | null;
  stock_actual: number;
  activo: number;
}

interface PaymentMethodRow extends RowDataPacket {
  id: number;
  codigo: string;
  nombre: string;
  moneda: CurrencyCode;
  requiere_referencia: number;
  activo: number;
}

interface SaleRow extends RowDataPacket {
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
  anulada_at: Date | null;
  created_at: Date;
}

interface SaleItemRow extends RowDataPacket {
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

interface SalePaymentRow extends RowDataPacket {
  id: number;
  sale_id: number;
  payment_method_id: number;
  metodo_codigo?: string;
  metodo_nombre?: string;
  moneda: CurrencyCode;
  monto_original: number;
  monto_equivalente_bs: number;
  referencia: string | null;
  created_at: Date;
}

export interface SaleListFilters {
  fechaInicio?: string;
  fechaFin?: string;
  estado?: SaleStatus;
  userId?: number;
  search?: string;
  limit: number;
}

function mapSale(row: SaleRow): SaleRecord {
  return {
    id: Number(row.id),
    numero_comprobante: row.numero_comprobante,
    user_id: Number(row.user_id),
    ...(row.cajero_nombre ? { cajero_nombre: row.cajero_nombre } : {}),
    ...(row.cajero_username ? { cajero_username: row.cajero_username } : {}),
    cliente_nombre: row.cliente_nombre,
    cliente_documento: row.cliente_documento,
    tasa_bcv_aplicada: Number(row.tasa_bcv_aplicada),
    total_bs: Number(row.total_bs),
    total_usd: Number(row.total_usd),
    vuelto_bs: Number(row.vuelto_bs),
    estado: row.estado,
    motivo_anulacion: row.motivo_anulacion,
    anulada_por: row.anulada_por === null ? null : Number(row.anulada_por),
    anulada_por_nombre: row.anulada_por_nombre ?? null,
    anulada_at: row.anulada_at,
    created_at: row.created_at,
  };
}

function mapSaleItem(row: SaleItemRow): SaleItemRecord {
  return {
    id: Number(row.id),
    sale_id: Number(row.sale_id),
    product_id: Number(row.product_id),
    ...(row.producto_sku ? { producto_sku: row.producto_sku } : {}),
    producto_nombre_snapshot: row.producto_nombre_snapshot,
    tipo_precio_snapshot: row.tipo_precio_snapshot,
    cantidad: Number(row.cantidad),
    precio_unitario_bs: Number(row.precio_unitario_bs),
    precio_unitario_usd: Number(row.precio_unitario_usd),
    subtotal_bs: Number(row.subtotal_bs),
    subtotal_usd: Number(row.subtotal_usd),
  };
}

function mapSalePayment(row: SalePaymentRow): SalePaymentRecord {
  return {
    id: Number(row.id),
    sale_id: Number(row.sale_id),
    payment_method_id: Number(row.payment_method_id),
    ...(row.metodo_codigo ? { metodo_codigo: row.metodo_codigo } : {}),
    ...(row.metodo_nombre ? { metodo_nombre: row.metodo_nombre } : {}),
    moneda: row.moneda,
    monto_original: Number(row.monto_original),
    monto_equivalente_bs: Number(row.monto_equivalente_bs),
    referencia: row.referencia,
    created_at: row.created_at,
  };
}

async function fetchSaleDetailWithExecutor(
  executor: PoolConnection | typeof pool,
  saleId: number,
  comercio: StoreInfo,
): Promise<SaleDetail | null> {
  const [saleRows] = await executor.execute<SaleRow[]>(
    `SELECT s.id, s.numero_comprobante, s.user_id,
            u.nombre AS cajero_nombre, u.username AS cajero_username,
            s.cliente_nombre, s.cliente_documento, s.tasa_bcv_aplicada,
            s.total_bs, s.total_usd, s.vuelto_bs, s.estado,
            s.motivo_anulacion, s.anulada_por, ua.nombre AS anulada_por_nombre,
            s.anulada_at, s.created_at
     FROM sales s
     INNER JOIN users u ON u.id = s.user_id
     LEFT JOIN users ua ON ua.id = s.anulada_por
     WHERE s.id = ?
     LIMIT 1`,
    [saleId],
  );

  if (saleRows.length === 0) {
    return null;
  }

  const [itemRows] = await executor.execute<SaleItemRow[]>(
    `SELECT si.id, si.sale_id, si.product_id, p.sku AS producto_sku,
            si.producto_nombre_snapshot, si.tipo_precio_snapshot,
            si.cantidad, si.precio_unitario_bs, si.precio_unitario_usd,
            si.subtotal_bs, si.subtotal_usd
     FROM sale_items si
     INNER JOIN products p ON p.id = si.product_id
     WHERE si.sale_id = ?
     ORDER BY si.id ASC`,
    [saleId],
  );

  const [paymentRows] = await executor.execute<SalePaymentRow[]>(
    `SELECT sp.id, sp.sale_id, sp.payment_method_id,
            pm.codigo AS metodo_codigo, pm.nombre AS metodo_nombre,
            sp.moneda, sp.monto_original, sp.monto_equivalente_bs,
            sp.referencia, sp.created_at
     FROM sale_payments sp
     INNER JOIN payment_methods pm ON pm.id = sp.payment_method_id
     WHERE sp.sale_id = ?
     ORDER BY sp.id ASC`,
    [saleId],
  );

  return {
    ...mapSale(saleRows[0]),
    items: itemRows.map(mapSaleItem),
    pagos: paymentRows.map(mapSalePayment),
    comercio,
  };
}

export const saleRepository = {
  async createSaleTransactional(params: {
    userId: number;
    clienteNombre: string;
    clienteDocumento: string | null;
    items: RawCartItem[];
    pagos: RawSalePayment[];
    comercio: StoreInfo;
  }): Promise<SaleDetail> {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      // 1. Obtener tasa BCV vigente
      const [rateRows] = await conn.execute<ExchangeRateLockRow[]>(
        `SELECT id, tasa_bs_por_usd
         FROM exchange_rates
         WHERE vigente = 1
         ORDER BY id DESC
         LIMIT 1`,
      );
      if (rateRows.length === 0) {
        throw new AppError(
          409,
          'TASA_BCV_NO_CONFIGURADA',
          'No existe una tasa BCV vigente para emitir ventas',
        );
      }
      const tasaBcv = Number(rateRows[0].tasa_bs_por_usd);

      // 2. Consolidar ítems repetidos y bloquear filas de productos ordenados por id ASC (FOR UPDATE)
      const consolidatedItems = consolidateSaleItems(params.items);
      const productIds = consolidatedItems.map((item) => item.product_id);
      const productPlaceholders = productIds.map(() => '?').join(', ');

      const [lockedProducts] = await conn.execute<ProductLockRow[]>(
        `SELECT id, sku, nombre, tipo_precio, precio_usd, precio_fijo_bs, stock_actual, activo
         FROM products
         WHERE id IN (${productPlaceholders})
         ORDER BY id ASC
         FOR UPDATE`,
        productIds,
      );

      const productsById = new Map<number, ProductLockRow>();
      for (const product of lockedProducts) {
        productsById.set(Number(product.id), product);
      }

      // 3. Validar existencia, estado activo y stock suficiente
      const stockErrors: Array<{ field?: string; message: string }> = [];
      for (const item of consolidatedItems) {
        const product = productsById.get(item.product_id);
        if (!product) {
          throw new AppError(
            404,
            'PRODUCTO_NO_ENCONTRADO',
            `El producto con id ${item.product_id} no existe`,
          );
        }
        if (Number(product.activo) !== 1) {
          throw new AppError(
            400,
            'PRODUCTO_INACTIVO',
            `El producto "${product.nombre}" (${product.sku}) está inactivo`,
          );
        }
        const stockActual = Number(product.stock_actual);
        if (stockActual < item.cantidad) {
          stockErrors.push({
            field: `product_id:${product.id}`,
            message: `${product.nombre} (${product.sku}): disponible ${stockActual}, solicitado ${item.cantidad}`,
          });
        }
      }

      if (stockErrors.length > 0) {
        throw new AppError(
          409,
          'STOCK_INSUFICIENTE',
          'No hay suficiente inventario para completar la venta',
          stockErrors,
        );
      }

      // 4. Calcular líneas congeladas y totales de venta
      const calculatedLines = consolidatedItems.map((item) => {
        const product = productsById.get(item.product_id)!;
        return calculateSaleLineItem(
          {
            id: Number(product.id),
            nombre: product.nombre,
            tipo_precio: product.tipo_precio,
            precio_usd: product.precio_usd === null ? null : Number(product.precio_usd),
            precio_fijo_bs:
              product.precio_fijo_bs === null ? null : Number(product.precio_fijo_bs),
          },
          item.cantidad,
          tasaBcv,
        );
      });

      const totals = calculateSaleTotals(calculatedLines);

      // 5. Validar métodos de pago activos y consistencia de moneda
      const uniqueMethodIds = Array.from(
        new Set(params.pagos.map((pago) => pago.payment_method_id)),
      );
      const methodPlaceholders = uniqueMethodIds.map(() => '?').join(', ');

      const [methodRows] = await conn.execute<PaymentMethodRow[]>(
        `SELECT id, codigo, nombre, moneda, requiere_referencia, activo
         FROM payment_methods
         WHERE id IN (${methodPlaceholders})`,
        uniqueMethodIds,
      );

      const methodsById = new Map<number, PaymentMethodRow>();
      for (const method of methodRows) {
        methodsById.set(Number(method.id), method);
      }

      for (const pago of params.pagos) {
        const method = methodsById.get(pago.payment_method_id);
        if (!method || Number(method.activo) !== 1) {
          throw new AppError(
            400,
            'METODO_PAGO_INVALIDO',
            `El método de pago id ${pago.payment_method_id} no existe o está inactivo`,
          );
        }
        if (method.moneda !== pago.moneda) {
          throw new AppError(
            400,
            'MONEDA_METODO_INCONSISTENTE',
            `El método "${method.nombre}" opera en ${method.moneda}, pero se envió ${pago.moneda}`,
          );
        }
      }

      // 6. Evaluar cuadre de pagos mixtos y vuelto
      const paymentEval = calculatePaymentsAndChange(params.pagos, totals.total_bs, tasaBcv);
      if (!paymentEval.is_sufficient) {
        throw new AppError(
          400,
          'PAGO_INSUFICIENTE',
          `El monto pagado (Bs. ${paymentEval.total_pagado_bs.toFixed(2)}) no cubre el total de la venta (Bs. ${totals.total_bs.toFixed(2)}). Faltante: Bs. ${paymentEval.faltante_bs.toFixed(2)}`,
        );
      }

      // 7. Insertar cabecera de venta y asignar correlativo atómico NV-YYYY-000001
      const tempReceipt = `TMP-${crypto.randomBytes(8).toString('hex')}`;
      const [saleInsert] = await conn.execute<ResultSetHeader>(
        `INSERT INTO sales (
          numero_comprobante, user_id, cliente_nombre, cliente_documento,
          tasa_bcv_aplicada, total_bs, total_usd, vuelto_bs, estado
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'COMPLETADA')`,
        [
          tempReceipt,
          params.userId,
          params.clienteNombre,
          params.clienteDocumento,
          tasaBcv,
          totals.total_bs,
          totals.total_usd,
          paymentEval.vuelto_bs,
        ],
      );

      const saleId = saleInsert.insertId;
      const year = new Date().getFullYear();
      const numeroComprobante = `NV-${year}-${String(saleId).padStart(6, '0')}`;

      await conn.execute('UPDATE sales SET numero_comprobante = ? WHERE id = ?', [
        numeroComprobante,
        saleId,
      ]);

      // 8. Insertar sale_items, descontar stock y registrar kardex SALIDA_VENTA
      for (const line of calculatedLines) {
        await conn.execute(
          `INSERT INTO sale_items (
            sale_id, product_id, producto_nombre_snapshot, tipo_precio_snapshot,
            cantidad, precio_unitario_bs, precio_unitario_usd, subtotal_bs, subtotal_usd
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            saleId,
            line.product_id,
            line.producto_nombre_snapshot,
            line.tipo_precio_snapshot,
            line.cantidad,
            line.precio_unitario_bs,
            line.precio_unitario_usd,
            line.subtotal_bs,
            line.subtotal_usd,
          ],
        );

        const product = productsById.get(line.product_id)!;
        const stockAnterior = Number(product.stock_actual);
        const stockNuevo = stockAnterior - line.cantidad;

        await conn.execute('UPDATE products SET stock_actual = ? WHERE id = ?', [
          stockNuevo,
          line.product_id,
        ]);

        await conn.execute(
          `INSERT INTO inventory_movements (
            product_id, user_id, tipo, cantidad, stock_anterior, stock_nuevo, referencia_id, motivo
          ) VALUES (?, ?, 'SALIDA_VENTA', ?, ?, ?, ?, ?)`,
          [
            line.product_id,
            params.userId,
            -line.cantidad,
            stockAnterior,
            stockNuevo,
            saleId,
            `Venta ${numeroComprobante}`,
          ],
        );
      }

      // 9. Insertar sale_payments
      for (const pago of paymentEval.pagos) {
        await conn.execute(
          `INSERT INTO sale_payments (
            sale_id, payment_method_id, moneda, monto_original, monto_equivalente_bs, referencia
          ) VALUES (?, ?, ?, ?, ?, ?)`,
          [
            saleId,
            pago.payment_method_id,
            pago.moneda,
            pago.monto_original,
            pago.monto_equivalente_bs,
            pago.referencia,
          ],
        );
      }

      const detail = await fetchSaleDetailWithExecutor(conn, saleId, params.comercio);
      await conn.commit();
      return detail!;
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  },

  async cancelSaleTransactional(params: {
    saleId: number;
    adminUserId: number;
    motivoAnulacion: string;
    comercio: StoreInfo;
  }): Promise<SaleDetail> {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      // 1. Bloquear la venta con FOR UPDATE
      const [saleRows] = await conn.execute<SaleRow[]>(
        `SELECT id, numero_comprobante, estado
         FROM sales
         WHERE id = ?
         FOR UPDATE`,
        [params.saleId],
      );

      if (saleRows.length === 0) {
        throw new AppError(404, 'VENTA_NO_ENCONTRADA', 'La venta solicitada no existe');
      }

      const sale = saleRows[0];
      if (sale.estado === 'ANULADA') {
        throw new AppError(409, 'VENTA_YA_ANULADA', 'La venta ya se encuentra anulada');
      }

      // 2. Obtener ítems de la venta ordenados por product_id ASC y bloquear productos
      const [itemRows] = await conn.execute<SaleItemRow[]>(
        `SELECT id, sale_id, product_id, cantidad
         FROM sale_items
         WHERE sale_id = ?
         ORDER BY product_id ASC`,
        [params.saleId],
      );

      if (itemRows.length > 0) {
        const productIds = Array.from(new Set(itemRows.map((i) => Number(i.product_id)))).sort(
          (a, b) => a - b,
        );
        const placeholders = productIds.map(() => '?').join(', ');

        const [lockedProducts] = await conn.execute<ProductLockRow[]>(
          `SELECT id, stock_actual
           FROM products
           WHERE id IN (${placeholders})
           ORDER BY id ASC
           FOR UPDATE`,
          productIds,
        );

        const stockByProduct = new Map<number, number>();
        for (const p of lockedProducts) {
          stockByProduct.set(Number(p.id), Number(p.stock_actual));
        }

        for (const item of itemRows) {
          const productId = Number(item.product_id);
          const cantidad = Number(item.cantidad);
          const stockAnterior = stockByProduct.get(productId) ?? 0;
          const stockNuevo = stockAnterior + cantidad;
          stockByProduct.set(productId, stockNuevo);

          await conn.execute('UPDATE products SET stock_actual = ? WHERE id = ?', [
            stockNuevo,
            productId,
          ]);

          await conn.execute(
            `INSERT INTO inventory_movements (
              product_id, user_id, tipo, cantidad, stock_anterior, stock_nuevo, referencia_id, motivo
            ) VALUES (?, ?, 'ANULACION_VENTA', ?, ?, ?, ?, ?)`,
            [
              productId,
              params.adminUserId,
              cantidad,
              stockAnterior,
              stockNuevo,
              params.saleId,
              `Anulación ${sale.numero_comprobante}: ${params.motivoAnulacion}`,
            ],
          );
        }
      }

      // 3. Actualizar cabecera de venta a ANULADA
      await conn.execute(
        `UPDATE sales
         SET estado = 'ANULADA',
             motivo_anulacion = ?,
             anulada_por = ?,
             anulada_at = NOW()
         WHERE id = ?`,
        [params.motivoAnulacion, params.adminUserId, params.saleId],
      );

      const detail = await fetchSaleDetailWithExecutor(conn, params.saleId, params.comercio);
      await conn.commit();
      return detail!;
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  },

  async findAll(filters: SaleListFilters): Promise<SaleRecord[]> {
    const conditions: string[] = [];
    const params: Array<string | number> = [];

    if (filters.fechaInicio) {
      conditions.push('s.created_at >= ?');
      params.push(`${filters.fechaInicio} 00:00:00`);
    }

    if (filters.fechaFin) {
      conditions.push('s.created_at <= ?');
      params.push(`${filters.fechaFin} 23:59:59`);
    }

    if (filters.estado) {
      conditions.push('s.estado = ?');
      params.push(filters.estado);
    }

    if (filters.userId) {
      conditions.push('s.user_id = ?');
      params.push(filters.userId);
    }

    if (filters.search && filters.search.trim().length > 0) {
      const likeTerm = `%${filters.search.trim()}%`;
      conditions.push(
        '(s.numero_comprobante LIKE ? OR s.cliente_nombre LIKE ? OR s.cliente_documento LIKE ?)',
      );
      params.push(likeTerm, likeTerm, likeTerm);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const safeLimit = Math.max(1, Math.min(200, Math.trunc(filters.limit)));

    const [rows] = await pool.query<SaleRow[]>(
      `SELECT s.id, s.numero_comprobante, s.user_id,
              u.nombre AS cajero_nombre, u.username AS cajero_username,
              s.cliente_nombre, s.cliente_documento, s.tasa_bcv_aplicada,
              s.total_bs, s.total_usd, s.vuelto_bs, s.estado,
              s.motivo_anulacion, s.anulada_por, ua.nombre AS anulada_por_nombre,
              s.anulada_at, s.created_at
       FROM sales s
       INNER JOIN users u ON u.id = s.user_id
       LEFT JOIN users ua ON ua.id = s.anulada_por
       ${whereClause}
       ORDER BY s.created_at DESC, s.id DESC
       LIMIT ?`,
      [...params, safeLimit],
    );

    return rows.map(mapSale);
  },

  async findById(saleId: number, comercio: StoreInfo): Promise<SaleDetail | null> {
    return fetchSaleDetailWithExecutor(pool, saleId, comercio);
  },
};
