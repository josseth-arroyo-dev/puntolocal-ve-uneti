import { AppError } from '../middlewares/errorHandler';
import { exchangeRateRepository } from '../repositories/exchangeRate.repository';
import { productRepository } from '../repositories/product.repository';
import { reportRepository } from '../repositories/report.repository';
import { DailySummaryQuery } from '../schemas/report.schema';
import {
  AuthUser,
  DailySummaryReport,
  InventoryReport,
  InventoryReportItem,
} from '../types/domain';
import { calculateProductPrices, getStockAlertLevel, round2 } from '../utils/pricing';
import { getLocalDateString } from '../utils/saleCalculations';

export const reportService = {
  async getDailySummary(
    query: DailySummaryQuery,
    actingUser: AuthUser,
  ): Promise<DailySummaryReport> {
    const today = getLocalDateString();
    const fechaInicio = query.fecha ?? query.fecha_inicio ?? today;
    const fechaFin = query.fecha ?? query.fecha_fin ?? fechaInicio;

    if (fechaInicio > fechaFin) {
      throw new AppError(
        400,
        'RANGO_FECHAS_INVALIDO',
        'La fecha de inicio no puede ser posterior a la fecha de fin',
      );
    }

    // Precisión #1: CAJERO solo consulta su propio cierre/turno.
    const scopedUserId = actingUser.rol === 'CAJERO' ? actingUser.id : query.user_id;

    const aggregates = await reportRepository.getDailySummaryAggregates({
      fechaInicio,
      fechaFin,
      userId: scopedUserId,
    });

    const totalRecibidoBs = round2(
      aggregates.porMetodoPago.reduce((acc, item) => acc + item.total_equivalente_bs, 0),
    );

    return {
      fecha_inicio: fechaInicio,
      fecha_fin: fechaFin,
      user_id: scopedUserId ?? null,
      cantidad_ventas: aggregates.cantidadVentas,
      cantidad_anuladas: aggregates.cantidadAnuladas,
      total_bs: aggregates.totalBs,
      total_usd: aggregates.totalUsd,
      total_recibido_bs: totalRecibidoBs,
      total_vuelto_bs: aggregates.totalVueltoBs,
      por_metodo_pago: aggregates.porMetodoPago,
      ventas: aggregates.ventas,
    };
  },

  async getInventoryReport(): Promise<InventoryReport> {
    const currentRate = await exchangeRateRepository.findCurrent();
    if (!currentRate) {
      throw new AppError(
        409,
        'TASA_BCV_NO_CONFIGURADA',
        'Debe existir una tasa BCV vigente para valorar el inventario',
      );
    }

    const tasaBcv = currentRate.tasa_bs_por_usd;
    const activeProducts = await productRepository.findAll({ includeInactive: false });

    const items: InventoryReportItem[] = activeProducts.map((product) => {
      const prices = calculateProductPrices(
        {
          tipo_precio: product.tipo_precio,
          precio_usd: product.precio_usd,
          precio_fijo_bs: product.precio_fijo_bs,
        },
        tasaBcv,
      );

      return {
        ...product,
        precio_bs: prices.precio_bs,
        precio_usd_referencia: prices.precio_usd_referencia,
        tasa_bcv_aplicada: tasaBcv,
        nivel_alerta: getStockAlertLevel(product.stock_actual, product.stock_minimo),
        valor_venta_bs: round2(product.stock_actual * prices.precio_bs),
        valor_venta_usd: round2(product.stock_actual * prices.precio_usd_referencia),
        valor_costo_usd: round2(product.stock_actual * product.costo_usd),
      };
    });

    const productosPorReponer = items.filter((item) => item.stock_actual <= item.stock_minimo);
    const totalUnidades = items.reduce((acc, item) => acc + item.stock_actual, 0);
    const productosAgotados = items.filter((item) => item.stock_actual === 0).length;
    const productosBajoStock = items.filter(
      (item) => item.stock_actual > 0 && item.stock_actual <= item.stock_minimo,
    ).length;

    return {
      tasa_bcv_vigente: tasaBcv,
      resumen: {
        total_productos_activos: items.length,
        total_unidades_stock: totalUnidades,
        productos_agotados: productosAgotados,
        productos_bajo_stock: productosBajoStock,
        valor_inventario_venta_bs: round2(
          items.reduce((acc, item) => acc + item.valor_venta_bs, 0),
        ),
        valor_inventario_venta_usd: round2(
          items.reduce((acc, item) => acc + item.valor_venta_usd, 0),
        ),
        valor_inventario_costo_usd: round2(
          items.reduce((acc, item) => acc + item.valor_costo_usd, 0),
        ),
      },
      productos: items,
      productos_por_reponer: productosPorReponer,
    };
  },
};
