import { env } from '../config/env';
import { AppError } from '../middlewares/errorHandler';
import { saleRepository } from '../repositories/sale.repository';
import { CancelSaleInput, CreateSaleInput, ListSalesQuery } from '../schemas/sale.schema';
import { AuthUser, SaleDetail, SaleRecord, StoreInfo } from '../types/domain';

function getStoreInfo(): StoreInfo {
  return {
    nombre: env.STORE_NAME,
    rif: env.STORE_RIF,
    direccion: env.STORE_ADDRESS,
    telefono: env.STORE_PHONE,
  };
}

export const saleService = {
  async createSale(input: CreateSaleInput, actingUser: AuthUser): Promise<SaleDetail> {
    return saleRepository.createSaleTransactional({
      userId: actingUser.id,
      clienteNombre: input.cliente_nombre,
      clienteDocumento: input.cliente_documento ?? null,
      items: input.items,
      pagos: input.pagos,
      comercio: getStoreInfo(),
    });
  },

  async listSales(query: ListSalesQuery, actingUser: AuthUser): Promise<SaleRecord[]> {
    // Precisión #1: CAJERO solo consulta sus propias ventas del turno.
    const scopedUserId = actingUser.rol === 'CAJERO' ? actingUser.id : query.user_id;

    return saleRepository.findAll({
      fechaInicio: query.fecha_inicio,
      fechaFin: query.fecha_fin,
      estado: query.estado,
      userId: scopedUserId,
      search: query.search,
      limit: query.limit,
    });
  },

  async getSaleById(saleId: number, actingUser: AuthUser): Promise<SaleDetail> {
    const sale = await saleRepository.findById(saleId, getStoreInfo());
    if (!sale) {
      throw new AppError(404, 'VENTA_NO_ENCONTRADA', 'La venta solicitada no existe');
    }

    // Precisión #1: CAJERO no puede inspeccionar comprobantes de otro usuario.
    if (actingUser.rol === 'CAJERO' && sale.user_id !== actingUser.id) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'No tienes permiso para consultar ventas registradas por otro usuario',
      );
    }

    return sale;
  },

  async cancelSale(
    saleId: number,
    input: CancelSaleInput,
    actingAdmin: AuthUser,
  ): Promise<SaleDetail> {
    return saleRepository.cancelSaleTransactional({
      saleId,
      adminUserId: actingAdmin.id,
      motivoAnulacion: input.motivo_anulacion,
      comercio: getStoreInfo(),
    });
  },
};
