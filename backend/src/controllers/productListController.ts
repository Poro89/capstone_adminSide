import { supabase } from '../config/database';
import { RequestHandler } from 'express';

// Get all unique categories from active products
export const getCategories: RequestHandler = async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('Product')
            .select('Category')
            .eq('IsActive', true);
        
        if (error) throw error;
        
        // Extract unique categories
        const categories = new Set<string>();
        data?.forEach(product => {
            if (product.Category) {
                categories.add(product.Category);
            }
        });
        
        res.status(200).json({
            success: true,
            data: Array.from(categories).sort()
        });
    } catch (error: any) {
        console.error('Error fetching categories:', error);
        res.status(500).json({
            success: false,
            message: error.message || 'Failed to fetch categories'
        });
    }
};

// get all product items with pagination, filtering, and sorting
export const getProductList: RequestHandler = async (req, res) => {
    try {
        const { 
            page = '1', 
            limit = '5', 
            search, 
            category, 
            brand,
            minStock,
            maxStock,
            sortBy = 'Name',
            sortOrder = 'asc',
            onlyActive = 'true'
        } = req.query;

        const pageNum = parseInt(page as string);
        const limitNum = parseInt(limit as string);
        const offset = (pageNum - 1) * limitNum;

        // Optimized: Get matching ProductIDs first (reused for both count and filtering)
        let productIdsToFilter: string[] | undefined = undefined;
        
        if (category || brand) {
            let productQuery = supabase
                .from('Product')
                .select('ProductID')
                .eq('IsActive', true);
            
            if (category) {
                productQuery = productQuery.eq('Category', category);
            }
            if (brand) {
                productQuery = productQuery.eq('Brand', brand);
            }
            
            const { data: matchingProducts } = await productQuery;
            productIdsToFilter = matchingProducts?.map(p => p.ProductID) || [];
            
            // If no products match, return empty result early
            if (productIdsToFilter.length === 0) {
                res.status(200).json({
                    data: [],
                    pagination: {
                        page: pageNum,
                        limit: limitNum,
                        total: 0,
                        totalPages: 0
                    }
                });
                return;
            }
        }

        // Optimized count query - reuse productIdsToFilter if available
        let totalDbCount = 0;
        let countQuery = supabase
            .from('Product_Item')
            .select('ProductItemID', { count: 'exact', head: true });

        if (onlyActive === 'true') {
            countQuery = countQuery.eq('IsActive', true);
        }

        if (productIdsToFilter && productIdsToFilter.length > 0) {
            countQuery = countQuery.in('ProductID', productIdsToFilter);
        }

        if (minStock !== undefined) {
            countQuery = countQuery.gte('Stock', parseInt(minStock as string));
        }
        if (maxStock !== undefined) {
            countQuery = countQuery.lte('Stock', parseInt(maxStock as string));
        }

        const { count, error: countError } = await countQuery;
        if (countError) {
            console.error('Count query error:', countError);
        } else {
            totalDbCount = count || 0;
        }
        
        // Build query with database-side filtering for better performance
        // Removed Purchase_Order nested select to reduce data transfer and improve performance
        let query = supabase
            .from('Product_Item')
            .select('*, Product (Name, GenericName, Category, Brand, SellingPrice, Image, IsVATExemptYN)');

        // Filter by active status
        if (onlyActive === 'true') {
            query = query.eq('IsActive', true);
        }

        // Apply ProductID filter if category/brand filtering is active
        if (productIdsToFilter && productIdsToFilter.length > 0) {
            query = query.in('ProductID', productIdsToFilter);
        }

        // Apply stock filters
        if (minStock !== undefined) {
            query = query.gte('Stock', parseInt(minStock as string));
        }
        if (maxStock !== undefined) {
            query = query.lte('Stock', parseInt(maxStock as string));
        }

        // Apply search filtering at database level
        // Note: Supabase doesn't support direct text search on nested relations,
        // so we need to filter by ProductID if search is provided
        let matchingProductIds: string[] | undefined = undefined;
        if (search) {
            const searchTerm = (search as string).toLowerCase();
            // First, get ProductIDs that match the search term
            const productSearchQuery = supabase
                .from('Product')
                .select('ProductID')
                .eq('IsActive', true)
                .or(`Name.ilike.%${searchTerm}%,GenericName.ilike.%${searchTerm}%,Category.ilike.%${searchTerm}%,Brand.ilike.%${searchTerm}%`);
            
            const { data: matchingProducts } = await productSearchQuery;
            matchingProductIds = matchingProducts?.map(p => p.ProductID) || [];
            
            if (matchingProductIds.length > 0) {
                // Filter Product_Items by matching ProductIDs
                if (productIdsToFilter && productIdsToFilter.length > 0) {
                    // Intersect with existing productIdsToFilter
                    const intersection = productIdsToFilter.filter(id => matchingProductIds!.includes(id));
                    if (intersection.length > 0) {
                        query = query.in('ProductID', intersection);
                        matchingProductIds = intersection; // Update for count calculation
                    } else {
                        // No matches, return empty result
                        res.status(200).json({
                            data: [],
                            pagination: {
                                page: pageNum,
                                limit: limitNum,
                                total: 0,
                                totalPages: 0
                            }
                        });
                        return;
                    }
                } else {
                    query = query.in('ProductID', matchingProductIds);
                }
            } else {
                // No matching products, return empty result
                res.status(200).json({
                    data: [],
                    pagination: {
                        page: pageNum,
                        limit: limitNum,
                        total: 0,
                        totalPages: 0
                    }
                });
                return;
            }
        }

        // Apply sorting - for Name sorting, we'll need to handle it differently
        if (sortBy === 'Stock') {
            query = query.order('Stock', { ascending: sortOrder === 'asc' });
        } else if (sortBy === 'ExpiryDate') {
            query = query.order('ExpiryDate', { ascending: sortOrder === 'asc' });
        } else {
            // Default: sort by ProductItemID
            query = query.order('ProductItemID', { ascending: true });
        }

        // Fetch ALL products - no pagination limit when limit is very high (10000)
        // This ensures we get all products for the product list
        let data: any[];
        
        const { data: queryData, error } = await query.range(offset, offset + limitNum - 1);
        if (error) throw error;
            data = queryData || [];
        

        // Optimized: Fetch last purchase dates for all product IDs in a single query
        let lastPurchaseDates: Record<string, string> = {};
        
        if (data.length > 0) {
            const productIds = [...new Set(data.map((item: any) => item.ProductID))];
            
            console.log('Fetching purchase orders for product IDs:', productIds.length);
            
            // Get the most recent purchase order for each product
            // Note: Status column doesn't exist in database, so we filter by OrderArrivalDateTime instead
            // If OrderArrivalDateTime exists, it means the order has been delivered
            const { data: purchaseOrders, error: poError } = await supabase
                .from('Purchase_Order')
                .select('ProductID, OrderArrivalDateTime, OrderPlacedDateTime')
                .in('ProductID', productIds)
                .not('OrderArrivalDateTime', 'is', null)  // Only orders that have arrived
                .order('OrderArrivalDateTime', { ascending: false });
            
            console.log('Purchase Orders Query Error:', poError);
            console.log('Purchase Orders Found:', purchaseOrders?.length || 0);
            if (purchaseOrders && purchaseOrders.length > 0) {
                console.log('Sample Purchase Order:', purchaseOrders[0]);
            }
            
            if (!poError && purchaseOrders) {
                // Group by ProductID and get the most recent date
                purchaseOrders.forEach(po => {
                    const productId = po.ProductID;
                    // Use OrderArrivalDateTime if available, otherwise OrderPlacedDateTime
                    const purchaseDate = po.OrderArrivalDateTime || po.OrderPlacedDateTime;
                    
                    if (purchaseDate && (!lastPurchaseDates[productId] || purchaseDate > lastPurchaseDates[productId])) {
                        lastPurchaseDates[productId] = purchaseDate;
                    }
                });
                console.log('Last Purchase Dates Mapped:', Object.keys(lastPurchaseDates).length);
            }
        }

        // Map last purchase dates to product items
        let filteredData = data.map((item: any) => ({
            ...item,
            LastPurchaseDate: lastPurchaseDates[item.ProductID] || null
        }));

        // Apply Product Name sorting if needed (client-side for now since we can't sort by nested field in Supabase)
        if (sortBy === 'Name') {
            filteredData.sort((a: any, b: any) => {
                const nameA = a.Product?.Name || '';
                const nameB = b.Product?.Name || '';
                return sortOrder === 'asc' 
                    ? nameA.localeCompare(nameB)
                    : nameB.localeCompare(nameA);
            });
        }

        // Calculate total count
        let totalCount = totalDbCount || 0;
        
        // If we fetched all products (limit >= 10000), use the actual filtered count
        if (limitNum >= 10000) {
            if (search) {
                // For search, use the filtered count
                totalCount = filteredData.length;
            } else {
                // For no search, use database count or actual data length
                totalCount = totalDbCount || filteredData.length;
            }
        } else {
            // For paginated requests, use database count
            // If search was applied, we need to recalculate the count based on matching products
            if (search && matchingProductIds && matchingProductIds.length > 0) {
                // We already have matchingProductIds from the search query above (may include intersection with category/brand)
                // Count Product_Items that match those ProductIDs
                let searchCountQuery = supabase
                    .from('Product_Item')
                    .select('ProductItemID', { count: 'exact', head: true })
                    .eq('IsActive', true)
                    .in('ProductID', matchingProductIds);
                
                // Apply additional filters
                if (minStock !== undefined) {
                    searchCountQuery = searchCountQuery.gte('Stock', parseInt(minStock as string));
                }
                if (maxStock !== undefined) {
                    searchCountQuery = searchCountQuery.lte('Stock', parseInt(maxStock as string));
                }
                
                const { count: searchCount } = await searchCountQuery;
                totalCount = searchCount || 0;
            } else if (search && (!matchingProductIds || matchingProductIds.length === 0)) {
                // No matching products from search
                totalCount = 0;
        } else if (!totalDbCount && filteredData.length > 0) {
            totalCount = filteredData.length;
        }
        }
        
        // Use filtered data
        const paginatedData = filteredData;
        
        res.status(200).json({
            data: paginatedData,
            pagination: {
                page: pageNum,
                limit: limitNum,
                total: totalCount,
                totalPages: Math.ceil(totalCount / limitNum)
            }
        });
    } catch (error: any) {
        console.error('Error fetching product list:', error);
        res.status(500).json({ message: error?.message || 'Internal Server Error' });
    }
};

// get specific product item by its id
export const getProductItemByID: RequestHandler = async (req, res) => {
    try {
        const id = req.params.id;
        const { data, error } = await supabase
            .from('Product_Item')
            .select('*, Product(Name, GenericName, Category, Brand, Image, SellingPrice, IsVATExemptYN)')
            .eq('ProductItemID',id)
            .single();
        if (error) throw error;
        res.status(200).json(data);
    } catch (error) {
        res.status(500).json({ message: 'Internal Server Error' });  
}};

export const deleteProductItemByID: RequestHandler = async (req, res) => {
    try {
      const id = req.params.id;
      const {data, error} = await supabase
        .from('Product_Item')
        .update({ IsActive: false })
        .eq('ProductItemID',id);
      if (error) throw error
      res.status(200).json({message:"Product deleted successfully", data});
    } catch (error) {
        res.status(500).json({message: "Internal Server Error"});
    }
  }