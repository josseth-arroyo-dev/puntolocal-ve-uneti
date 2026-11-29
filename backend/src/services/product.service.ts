import { AppError } from '../middlewares/errorHandler';
import {
  deleteLocalProductImage,
  saveProductImageToDisk,
} from '../middlewares/upload.middleware';
import { categoryRepository } from '../repositories/category.repository';
import { exchangeRateRepository } from '../repositories/exchangeRate.repository';
import { productRepository } from '../repositories/product.repository';
import {
  CreateProductInput,
  ListProductsQuery,
  UpdateProductInput,
} from '../schemas/product.schema';
import { ProductRecord, ProductWithCalculatedPrices } from '../types/domain';
import { calculateProductPrices, getStockAlertLevel, round2 } from '../utils/pricing';

function isDuplicateError(err: unknown): boolean {
  const mysqlErr = err as { errno?: number; code?: string };
  return mysqlErr?.errno === 1062 || mysqlErr?.code === 'ER_DUP_ENTRY';
}

function enrichProduct(product: ProductRecord, tasaBcv: number): ProductWithCalculatedPrices {
  const calculated = calculateProductPrices(
    {
      tipo_precio: product.tipo_precio,
      precio_usd: product.precio_usd,
      precio_fijo_bs: product.precio_fijo_bs,
    },
    tasaBcv,
  );

  return {
    ...product,
    precio_bs: calculated.precio_bs,
    precio_usd_referencia: calculated.precio_usd_referencia,
    tasa_bcv_aplicada: tasaBcv,
    nivel_alerta: getStockAlertLevel(product.stock_actual, product.stock_minimo),
  };
}

async function getActiveBcvRateOrThrow(): Promise<number> {
  const current = await exchangeRateRepository.findCurrent();
  if (!current) {
    throw new AppError(
      409,
      'TASA_BCV_NO_CONFIGURADA',
      'Debe existir una tasa BCV vigente para calcular precios del catálogo',
    );
  }
  return current.tasa_bs_por_usd;
}

export const productService = {
  async listProducts(query: ListProductsQuery): Promise<ProductWithCalculatedPrices[]> {
    const [tasaBcv, products] = await Promise.all([
      getActiveBcvRateOrThrow(),
      productRepository.findAll({
        search: query.search,
        categoryId: query.category_id,
        tipoPrecio: query.tipo_precio,
        includeInactive: query.include_inactive,
      }),
    ]);

    return products.map((product) => enrichProduct(product, tasaBcv));
  },

  async listAlerts(): Promise<ProductWithCalculatedPrices[]> {
    const [tasaBcv, products] = await Promise.all([
      getActiveBcvRateOrThrow(),
      productRepository.findAlerts(),
    ]);

    return products.map((product) => enrichProduct(product, tasaBcv));
  },

  async createProduct(
    input: CreateProductInput,
    userId: number,
  ): Promise<ProductWithCalculatedPrices> {
    const category = await categoryRepository.findById(input.category_id);
    if (!category || !category.activo) {
      throw new AppError(400, 'CATEGORIA_NO_EXISTE', 'La categoría seleccionada no existe o está inactiva');
    }

    const tasaBcv = await getActiveBcvRateOrThrow();

    const normalizedPrecioUsd =
      input.tipo_precio === 'BCV' && input.precio_usd !== null ? round2(input.precio_usd) : null;
    const normalizedPrecioFijoBs =
      input.tipo_precio === 'FIJO_BS' && input.precio_fijo_bs !== null
        ? round2(input.precio_fijo_bs)
        : null;

    try {
      const created = await productRepository.createWithInitialStock(
        {
          sku: input.sku,
          nombre: input.nombre,
          descripcion: input.descripcion ?? null,
          category_id: input.category_id,
          tipo_precio: input.tipo_precio,
          precio_usd: normalizedPrecioUsd,
          precio_fijo_bs: normalizedPrecioFijoBs,
          costo_usd: round2(input.costo_usd),
          stock_actual: input.stock_actual,
          stock_minimo: input.stock_minimo,
        },
        userId,
      );

      return enrichProduct(created, tasaBcv);
    } catch (err) {
      if (isDuplicateError(err)) {
        throw new AppError(409, 'SKU_DUPLICADO', 'Ya existe un producto registrado con ese SKU');
      }
      throw err;
    }
  },

  async updateProduct(
    id: number,
    input: UpdateProductInput,
  ): Promise<ProductWithCalculatedPrices> {
    const existing = await productRepository.findById(id);
    if (!existing) {
      throw new AppError(404, 'PRODUCTO_NO_ENCONTRADO', 'El producto solicitado no existe');
    }

    const category = await categoryRepository.findById(input.category_id);
    if (!category || !category.activo) {
      throw new AppError(400, 'CATEGORIA_NO_EXISTE', 'La categoría seleccionada no existe o está inactiva');
    }

    const tasaBcv = await getActiveBcvRateOrThrow();

    const normalizedPrecioUsd =
      input.tipo_precio === 'BCV' && input.precio_usd !== null ? round2(input.precio_usd) : null;
    const normalizedPrecioFijoBs =
      input.tipo_precio === 'FIJO_BS' && input.precio_fijo_bs !== null
        ? round2(input.precio_fijo_bs)
        : null;

    try {
      const updated = await productRepository.update(id, {
        sku: input.sku,
        nombre: input.nombre,
        descripcion: input.descripcion ?? null,
        category_id: input.category_id,
        tipo_precio: input.tipo_precio,
        precio_usd: normalizedPrecioUsd,
        precio_fijo_bs: normalizedPrecioFijoBs,
        costo_usd: round2(input.costo_usd),
        stock_minimo: input.stock_minimo,
      });

      if (!updated) {
        throw new AppError(404, 'PRODUCTO_NO_ENCONTRADO', 'El producto solicitado no existe');
      }

      return enrichProduct(updated, tasaBcv);
    } catch (err) {
      if (isDuplicateError(err)) {
        throw new AppError(409, 'SKU_DUPLICADO', 'Ya existe otro producto con ese SKU');
      }
      throw err;
    }
  },

  async updateProductStatus(id: number, activo: boolean): Promise<ProductWithCalculatedPrices> {
    const tasaBcv = await getActiveBcvRateOrThrow();
    const updated = await productRepository.updateStatus(id, activo);
    if (!updated) {
      throw new AppError(404, 'PRODUCTO_NO_ENCONTRADO', 'El producto solicitado no existe');
    }
    return enrichProduct(updated, tasaBcv);
  },

  async uploadProductImage(
    id: number,
    file: Express.Multer.File,
  ): Promise<ProductWithCalculatedPrices> {
    const existing = await productRepository.findById(id);
    if (!existing) {
      throw new AppError(404, 'PRODUCTO_NO_ENCONTRADO', 'El producto solicitado no existe');
    }

    const tasaBcv = await getActiveBcvRateOrThrow();
    const newImageUrl = saveProductImageToDisk(id, file);

    try {
      const updated = await productRepository.updateImageUrl(id, newImageUrl);
      if (!updated) {
        deleteLocalProductImage(newImageUrl);
        throw new AppError(404, 'PRODUCTO_NO_ENCONTRADO', 'El producto solicitado no existe');
      }

      // Eliminar la imagen anterior del disco para evitar basura acumulada
      if (existing.imagen_url && existing.imagen_url !== newImageUrl) {
        deleteLocalProductImage(existing.imagen_url);
      }

      return enrichProduct(updated, tasaBcv);
    } catch (err) {
      deleteLocalProductImage(newImageUrl);
      throw err;
    }
  },

  async deleteProductImage(id: number): Promise<ProductWithCalculatedPrices> {
    const existing = await productRepository.findById(id);
    if (!existing) {
      throw new AppError(404, 'PRODUCTO_NO_ENCONTRADO', 'El producto solicitado no existe');
    }

    const tasaBcv = await getActiveBcvRateOrThrow();
    const updated = await productRepository.updateImageUrl(id, null);
    if (!updated) {
      throw new AppError(404, 'PRODUCTO_NO_ENCONTRADO', 'El producto solicitado no existe');
    }

    if (existing.imagen_url) {
      deleteLocalProductImage(existing.imagen_url);
    }

    return enrichProduct(updated, tasaBcv);
  },
};
