import { Category, PaymentMethod, PriceType, Product } from '../types/api';
import { apiRequest } from './httpClient';

export interface ProductPayload {
  sku: string;
  nombre: string;
  descripcion?: string | null;
  category_id: number;
  tipo_precio: PriceType;
  precio_usd: number | null;
  precio_fijo_bs: number | null;
  costo_usd: number;
  stock_actual?: number;
  stock_minimo: number;
}

export const catalogApi = {
  listCategories: (includeInactive = false) =>
    apiRequest<Category[]>('/categories', {
      query: includeInactive ? { includeInactive: true } : undefined,
    }),
  createCategory: (nombre: string) =>
    apiRequest<Category>('/categories', { method: 'POST', body: { nombre } }),
  updateCategory: (id: number, nombre: string) =>
    apiRequest<Category>(`/categories/${id}`, { method: 'PUT', body: { nombre } }),
  updateCategoryStatus: (id: number, activo: boolean) =>
    apiRequest<Category>(`/categories/${id}/status`, { method: 'PATCH', body: { activo } }),
  listPaymentMethods: () => apiRequest<PaymentMethod[]>('/payment-methods'),
  listProducts: (filters?: {
    search?: string;
    category_id?: number;
    tipo_precio?: PriceType;
    include_inactive?: boolean;
  }) => apiRequest<Product[]>('/products', { query: filters }),
  listAlerts: () => apiRequest<Product[]>('/products/alerts'),
  createProduct: (payload: ProductPayload) =>
    apiRequest<Product>('/products', { method: 'POST', body: payload }),
  updateProduct: (id: number, payload: Omit<ProductPayload, 'stock_actual'>) =>
    apiRequest<Product>(`/products/${id}`, { method: 'PUT', body: payload }),
  updateProductStatus: (id: number, activo: boolean) =>
    apiRequest<Product>(`/products/${id}/status`, { method: 'PATCH', body: { activo } }),
  uploadProductImage: (id: number, file: File) => {
    const formData = new FormData();
    formData.append('image', file);
    return apiRequest<Product>(`/products/${id}/image`, { method: 'POST', body: formData });
  },
  deleteProductImage: (id: number) =>
    apiRequest<Product>(`/products/${id}/image`, { method: 'DELETE' }),
};
