import { useEffect, useState, useCallback, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { ProductItem } from '../../types/productItem';
import { fetchProductList, ProductListResponse } from '../../services/productListService';
import { ProductListTable } from '../../components/ProductListTable';
import { Loader2 } from 'lucide-react';
import 'react-toastify/dist/ReactToastify.css';
import { ToastContainer } from 'react-toastify';

export const ProductList = () => {
  const location = useLocation();
  const [productList, setProductList] = useState<ProductItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0
  });
  const [currentLoadedCount, setCurrentLoadedCount] = useState(20); // Track how many products we've loaded
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  
  // Use ref to track if component is mounted to prevent state updates after unmount
  const isMountedRef = useRef(true);
  // Use ref to prevent duplicate requests
  const isLoadingRef = useRef(false);
  // Track previous location to detect navigation back from edit page
  const prevLocationRef = useRef(location.pathname);

  // Initial load: fetch first 20 products (4 pages × 5 products)
  // If category is selected, fetch ALL products in that category (use high limit)
  const loadProductList = useCallback(async (search?: string, sortBy?: string, sortOrder?: string, category?: string, reset: boolean = true, forceRefresh: boolean = false) => {
    // Prevent multiple simultaneous requests
    if (isLoadingRef.current) return;
    
    isLoadingRef.current = true;
    setLoading(true);
    try {
      // If category is selected, fetch all products in that category, otherwise fetch 20
      const limit = category ? 10000 : 20;
      
      const response: ProductListResponse = await fetchProductList({
        page: 1,
        limit: limit,
        search,
        category,
        sortBy: sortBy as 'Name' | 'Stock' | 'ExpiryDate' | undefined,
        sortOrder: sortOrder as 'asc' | 'desc' | undefined,
        onlyActive: true
      }, forceRefresh);
      
      // Only update state if component is still mounted
      if (!isMountedRef.current) {
        isLoadingRef.current = false;
        return;
      }
      
      if (reset) {
        setProductList(response.data);
        // If category is selected, we loaded all products, so set count to total
        // Otherwise, set to 20 (initial load)
        setCurrentLoadedCount(category ? response.pagination.total : 20);
      } else {
        // Append for load more
        setProductList(prev => [...prev, ...response.data]);
        setCurrentLoadedCount(prev => prev + response.data.length);
      }
        setPagination(response.pagination);
      setSearchTerm(search || '');
      if (category !== undefined) {
        setCategoryFilter(category);
      }
      setLoading(false);
    } catch (error) {
      console.error('Error loading products:', error);
      if (isMountedRef.current) {
        setLoading(false);
      }
    } finally {
      isLoadingRef.current = false;
      if (isMountedRef.current) {
        setLoading(false);
      }
    }
  }, []);

  // Load more: fetch next 40 products (8 pages × 5 products)
  const loadMoreProducts = useCallback(async () => {
    if (loadingMore || isLoadingRef.current) return;
    
    setLoadingMore(true);
    isLoadingRef.current = true;
    
    try {
      // Use consistent limit of 20 for all requests to avoid pagination issues
      // Backend calculates: offset = (page - 1) * limit
      // We've loaded currentLoadedCount items, so we need offset = currentLoadedCount
      // With limit 20, page = (currentLoadedCount / 20) + 1
      // But we want to load 40 items, so we'll load 2 consecutive pages
      const limitPerPage = 20;
      const itemsToLoad = 40;
      const pagesToLoad = Math.ceil(itemsToLoad / limitPerPage); // 2 pages
      
      // Calculate starting page based on current loaded count
      const startPage = Math.floor(currentLoadedCount / limitPerPage) + 1;
      
      // Fetch all pages we need sequentially
      const allNewProducts: any[] = [];
      let lastPagination = pagination;
      
      for (let i = 0; i < pagesToLoad; i++) {
        const page = startPage + i;
        const response: ProductListResponse = await fetchProductList({
          page: page,
          limit: limitPerPage,
          search: searchTerm || undefined,
          category: categoryFilter || undefined,
          onlyActive: true
        });
        
        if (response.data && response.data.length > 0) {
          allNewProducts.push(...response.data);
          lastPagination = response.pagination;
        } else {
          // No more data available
          break;
        }
      }
      
      if (!isMountedRef.current) {
        isLoadingRef.current = false;
        setLoadingMore(false);
        return;
      }
      
      // Append new products to existing list
      if (allNewProducts.length > 0) {
        setProductList(prev => [...prev, ...allNewProducts]);
        setCurrentLoadedCount(prev => prev + allNewProducts.length);
        setPagination(lastPagination);
      }
      setLoadingMore(false);
    } catch (error) {
      console.error('Error loading more products:', error);
      if (isMountedRef.current) {
        setLoadingMore(false);
      }
    } finally {
      isLoadingRef.current = false;
    }
  }, [currentLoadedCount, searchTerm, categoryFilter, pagination]);

  // Handle refresh (search/sort/category) - reset and load from beginning
  const handleRefresh = useCallback(async (_page?: number, search?: string, sortBy?: string, sortOrder?: string, category?: string) => {
    await loadProductList(search, sortBy, sortOrder, category, true);
  }, [loadProductList]);

  useEffect(() => {
    isMountedRef.current = true;
    loadProductList();
    
    return () => {
      isMountedRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Only run once on mount

  // Refresh data when navigating back from edit page
  useEffect(() => {
    // If we navigated from an edit page back to the product list, refresh the data
    const isProductListPage = location.pathname === '/products/list' || location.pathname === '/pharmacist/products/list';
    if (prevLocationRef.current !== location.pathname && isProductListPage) {
      const wasEditPage = prevLocationRef.current.includes('/products/edit/') || prevLocationRef.current.includes('/pharmacist/products/edit/');
      if (wasEditPage) {
        // Force a complete refresh by resetting state and reloading
        setProductList([]);
        setCurrentLoadedCount(20);
        // Add a small delay to ensure cache is cleared, then refresh with forceRefresh flag
        setTimeout(() => {
          loadProductList(searchTerm, 'Name', 'asc', categoryFilter, true, true);
        }, 100);
      }
    }
    prevLocationRef.current = location.pathname;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  // Don't show "Load More" if category is selected (we load all products in that category)
  const hasMore = !categoryFilter && productList.length < pagination.total;

  return (
    <div className="p-6 space-y-8">
      {loading && productList.length === 0 ? (
        <div className="flex flex-col justify-center items-center h-64 gap-4">
          <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
          <p className="text-lg text-gray-600 font-medium">Loading products...</p>
        </div>
      ) : (
        <ProductListTable 
          productList={productList} 
          onRefresh={handleRefresh}
          pagination={pagination}
          loading={loading}
          onLoadMore={loadMoreProducts}
          loadingMore={loadingMore}
          hasMore={hasMore}
        />
      )}
      <ToastContainer position="top-right" autoClose={3000} />
    </div>
  );
};
