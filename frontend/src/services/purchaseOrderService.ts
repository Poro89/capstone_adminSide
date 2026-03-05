import api from './api';
import { PurchaseOrder } from '../types/purchaseOrder';
import { PurchaseOrderForms } from '../types/PurchaseOrderForms';
import { Product } from '../types/product';

export const fetchProducts = async (): Promise<Product[]> => {
  const response = await api.get('/purchase-orders/products');
  return response.data;
};

export const fetchPurchaseOrders = async (cacheBust?: boolean): Promise<PurchaseOrder[]> => {
  const url = cacheBust ? `/purchase-orders?_t=${Date.now()}` : '/purchase-orders';
  const response = await api.get(url);
  return response.data;
};

export const createPurchaseOrder = async (purchaseorder: PurchaseOrderForms) => {
  const response = await api.post('/purchase-orders', purchaseorder);
  return response.data;
};

export const fetchPurchaseOrderById = async (id: string) => {
  const response = await api.get(`/purchase-orders/${id}`);
  return response.data;
};

export const updatePurchaseOrder = async (id: string, purchaseorder: PurchaseOrderForms) => {
  const response = await api.put(`/purchase-orders/${id}`, purchaseorder);
  return response.data;
};
