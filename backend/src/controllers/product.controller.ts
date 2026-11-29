import { NextFunction, Request, Response } from 'express';
import {
  CreateProductInput,
  ListProductsQuery,
  UpdateProductInput,
} from '../schemas/product.schema';
import { productService } from '../services/product.service';
import { sendSuccess } from '../utils/response';

export const productController = {
  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = req.query as unknown as ListProductsQuery;
      const products = await productService.listProducts(query);
      sendSuccess(res, products, 'Listado de productos', 200);
    } catch (err) {
      next(err);
    }
  },

  async alerts(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const alerts = await productService.listAlerts();
      sendSuccess(res, alerts, 'Alertas de inventario', 200);
    } catch (err) {
      next(err);
    }
  },

  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.body as CreateProductInput;
      const product = await productService.createProduct(body, req.user!.id);
      sendSuccess(res, product, 'Producto creado correctamente', 201);
    } catch (err) {
      next(err);
    }
  },

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = Number(req.params.id);
      const body = req.body as UpdateProductInput;
      const product = await productService.updateProduct(id, body);
      sendSuccess(res, product, 'Producto actualizado correctamente', 200);
    } catch (err) {
      next(err);
    }
  },

  async updateStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = Number(req.params.id);
      const { activo } = req.body as { activo: boolean };
      const product = await productService.updateProductStatus(id, activo);
      sendSuccess(res, product, 'Estado del producto actualizado', 200);
    } catch (err) {
      next(err);
    }
  },

  async uploadImage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = Number(req.params.id);
      const product = await productService.uploadProductImage(id, req.file!);
      sendSuccess(res, product, 'Imagen del producto guardada correctamente', 200);
    } catch (err) {
      next(err);
    }
  },

  async deleteImage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = Number(req.params.id);
      const product = await productService.deleteProductImage(id);
      sendSuccess(res, product, 'Imagen del producto eliminada correctamente', 200);
    } catch (err) {
      next(err);
    }
  },
};
