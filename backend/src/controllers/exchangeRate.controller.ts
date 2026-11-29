import { NextFunction, Request, Response } from 'express';
import { CreateExchangeRateInput } from '../schemas/exchangeRate.schema';
import { exchangeRateService } from '../services/exchangeRate.service';
import { exchangeRateSyncService } from '../services/exchangeRateSync.service';
import { sendSuccess } from '../utils/response';

export const exchangeRateController = {
  async getCurrent(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const current = await exchangeRateService.getCurrentRate();
      sendSuccess(res, current, 'Tasa BCV vigente', 200);
    } catch (err) {
      next(err);
    }
  },

  async listHistory(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const limit = Number(req.query.limit ?? 50);
      const history = await exchangeRateService.getHistory(limit);
      sendSuccess(res, history, 'Historial de tasas BCV', 200);
    } catch (err) {
      next(err);
    }
  },

  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.body as CreateExchangeRateInput;
      const rate = await exchangeRateService.updateRate(body, req.user!.id);
      sendSuccess(res, rate, 'Tasa BCV actualizada correctamente', 201);
    } catch (err) {
      next(err);
    }
  },

  async sync(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await exchangeRateSyncService.syncFromExternalApi({
        triggeredByUserId: req.user!.id,
      });
      sendSuccess(res, result, result.mensaje, 200);
    } catch (err) {
      next(err);
    }
  },
};
