import { NextFunction, Request, Response } from 'express';
import { DailySummaryQuery } from '../schemas/report.schema';
import { reportService } from '../services/report.service';
import { sendSuccess } from '../utils/response';

export const reportController = {
  async dailySummary(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = req.query as unknown as DailySummaryQuery;
      const summary = await reportService.getDailySummary(query, req.user!);
      sendSuccess(res, summary, 'Cierre diario generado correctamente', 200);
    } catch (err) {
      next(err);
    }
  },

  async inventory(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const report = await reportService.getInventoryReport();
      sendSuccess(res, report, 'Reporte de inventario generado correctamente', 200);
    } catch (err) {
      next(err);
    }
  },
};
