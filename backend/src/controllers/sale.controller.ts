import { NextFunction, Request, Response } from 'express';
import { CancelSaleInput, CreateSaleInput, ListSalesQuery } from '../schemas/sale.schema';
import { saleService } from '../services/sale.service';
import { sendSuccess } from '../utils/response';

export const saleController = {
  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.body as CreateSaleInput;
      const sale = await saleService.createSale(body, req.user!);
      sendSuccess(res, sale, 'Venta registrada correctamente', 201);
    } catch (err) {
      next(err);
    }
  },

  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = req.query as unknown as ListSalesQuery;
      const sales = await saleService.listSales(query, req.user!);
      sendSuccess(res, sales, 'Historial de ventas', 200);
    } catch (err) {
      next(err);
    }
  },

  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = Number(req.params.id);
      const sale = await saleService.getSaleById(id, req.user!);
      sendSuccess(res, sale, 'Detalle de venta y comprobante', 200);
    } catch (err) {
      next(err);
    }
  },

  async cancel(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = Number(req.params.id);
      const body = req.body as CancelSaleInput;
      const cancelled = await saleService.cancelSale(id, body, req.user!);
      sendSuccess(res, cancelled, 'Venta anulada e inventario reintegrado correctamente', 200);
    } catch (err) {
      next(err);
    }
  },
};
