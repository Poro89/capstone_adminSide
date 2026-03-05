import { useEffect, useState, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { fetchPurchaseOrders } from '../services/purchaseOrderService';
import { PurchaseOrder } from '../types/purchaseOrder';
import { PurchaseOrderTable } from '../components/purchaseOrderTable';

export const PurchaseOrders = () => {
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const location = useLocation();
  const prevLocationRef = useRef(location.pathname);

  const loadPurchaseOrders = async (forceRefresh: boolean = false) => {
    try {
      const response = await fetchPurchaseOrders(forceRefresh);
      setOrders(response);
    } catch (error) {
      console.error('Error loading purchase orders:', error);
    }
  };

  useEffect(() => {
    loadPurchaseOrders();
  }, []);

  // Refresh data when navigating back from edit page
  useEffect(() => {
    const isPurchaseOrdersPage = location.pathname === '/purchase-orders';
    if (prevLocationRef.current !== location.pathname && isPurchaseOrdersPage) {
      const wasEditPage = prevLocationRef.current.includes('/purchase-orders/') && 
                         prevLocationRef.current !== '/purchase-orders' &&
                         prevLocationRef.current !== '/purchase-orders/new';
      if (wasEditPage) {
        // Force a complete refresh by resetting state and reloading with cache-busting
        setOrders([]);
        setTimeout(() => {
          loadPurchaseOrders(true);
        }, 100);
      }
    }
    prevLocationRef.current = location.pathname;
  }, [location.pathname]);

  return <PurchaseOrderTable orders={orders} />;
    
};
