import { supabase } from '../config/database';
import { RequestHandler } from 'express';

// get all purchase orders
export const getPurchaseOrders: RequestHandler = async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('Purchase_Order')
            .select('*, Product(Name, Image), Supplier(Name)');
        if (error) throw error;
        res.status(200).json(data);
    } catch (error) {
        res.status(500).json({ message: 'Internal Server Error' });
    }
};

//get specific purchase oder by its id
export const getPurchaseOrderByID: RequestHandler = async (req, res) => {
    try {
        const id = req.params.id;
        const { data, error } = await supabase
            .from('Purchase_Order')
            .select('*, Product(Name, Image), Supplier(Name)')
            .eq('PurchaseOrderID',id)
            .single();
        if (error) throw error;
        res.status(200).json(data);
    } catch (error) {
        res.status(500).json({ message: 'Internal Server Error' });  
}};

// get all existing products to create a purchase order
export const getProducts: RequestHandler = async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('Product')
            .select('*, Supplier(Name)');
            if (error) throw error;             
            res.status(200).json(data);
        } catch (error) {   
            console.error('Supabase error:', error);
            res.status(500).json({ message: error }); 
    }
};

// create a new purchase order
export const createPurchaseOrder: RequestHandler = async (req, res) => {
    try {
        const order = req.body;
        
        // Validate required fields
        if (!order.ProductID) {
            return res.status(400).json({ message: 'ProductID is required' });
        }
        if (!order.SupplierID) {
            return res.status(400).json({ message: 'SupplierID is required' });
        }
        if (order.Quantity === undefined || order.Quantity === null || order.Quantity === '') {
            return res.status(400).json({ message: 'Quantity is required' });
        }
        if (order.BasePrice === undefined || order.BasePrice === null || order.BasePrice === '') {
            return res.status(400).json({ message: 'BasePrice is required' });
        }
        if (order.TotalPurchaseCost === undefined || order.TotalPurchaseCost === null || order.TotalPurchaseCost === '') {
            return res.status(400).json({ message: 'TotalPurchaseCost is required' });
        }
        
        // Convert Quantity to number if it's a string
        if (typeof order.Quantity === 'string') {
            order.Quantity = parseInt(order.Quantity, 10);
            if (isNaN(order.Quantity)) {
                return res.status(400).json({ message: 'Quantity must be a valid number' });
            }
        }
        
        // Convert BasePrice and TotalPurchaseCost to numbers if they're strings
        if (typeof order.BasePrice === 'string') {
            order.BasePrice = parseFloat(order.BasePrice);
            if (isNaN(order.BasePrice)) {
                return res.status(400).json({ message: 'BasePrice must be a valid number' });
            }
        }
        if (typeof order.TotalPurchaseCost === 'string') {
            order.TotalPurchaseCost = parseFloat(order.TotalPurchaseCost);
            if (isNaN(order.TotalPurchaseCost)) {
                return res.status(400).json({ message: 'TotalPurchaseCost must be a valid number' });
            }
        }
        
        // Prepare the order object with only valid fields
        // Note: Status column may not exist in the database, so we don't include it
        const orderData: any = {
            ProductID: order.ProductID,
            SupplierID: order.SupplierID,
            Quantity: order.Quantity,
            BasePrice: order.BasePrice,
            TotalPurchaseCost: order.TotalPurchaseCost,
        };
        
        // Only add Status if it's provided and the column exists
        // (Removed default 'pending' since Status column doesn't exist in schema)
        
        // Add optional date fields if provided
        if (order.OrderPlacedDateTime) {
            orderData.OrderPlacedDateTime = order.OrderPlacedDateTime;
        }
        if (order.ETA) {
            orderData.ETA = order.ETA;
        }
        if (order.OrderArrivalDateTime) {
            orderData.OrderArrivalDateTime = order.OrderArrivalDateTime;
        }
        if (order.Notes) {
            orderData.Notes = order.Notes;
        }
        
        const { data, error } = await supabase
            .from('Purchase_Order')
            .insert([orderData])
            .select()
            .single();
            
        if (error) {
            console.error('Supabase error creating purchase order:', error);
            console.error('Error details:', JSON.stringify(error, null, 2));
            return res.status(500).json({ 
                message: error.message || 'Failed to create purchase order',
                error: error,
                hint: error.hint || null,
                details: error.details || null
            });
        }
        
        return res.status(201).json(data);
    } catch (error: any) {
        console.error('Unexpected error creating purchase order:', error);
        console.error('Error stack:', error?.stack);
        return res.status(500).json({ 
            message: error?.message || 'Internal Server Error',
            error: error?.toString() 
        });
    }
};

// edit a specific purchase order's details
export const updatePurchaseOrder: RequestHandler = async (req, res) => {
    try {
      const id = req.params.id;
      const orderupdate = req.body;
      
      // Recalculate TotalPurchaseCost if Quantity or BasePrice is being updated
      // Only fetch from database if one of them is missing
      let quantity: number | undefined;
      let basePrice: number | undefined;
      
      if (orderupdate.Quantity !== undefined) {
        quantity = typeof orderupdate.Quantity === 'string' ? parseFloat(orderupdate.Quantity) : orderupdate.Quantity;
      }
      
      if (orderupdate.BasePrice !== undefined) {
        basePrice = typeof orderupdate.BasePrice === 'string' ? parseFloat(orderupdate.BasePrice) : orderupdate.BasePrice;
      }
      
      // Only fetch from database if we need to get missing values for recalculation
      if ((orderupdate.Quantity !== undefined || orderupdate.BasePrice !== undefined) && 
          (quantity === undefined || basePrice === undefined || isNaN(quantity) || isNaN(basePrice))) {
        const { data: currentOrder } = await supabase
          .from('Purchase_Order')
          .select('Quantity, BasePrice')
          .eq('PurchaseOrderID', id)
          .single();
        
        if (quantity === undefined || isNaN(quantity)) {
          quantity = currentOrder?.Quantity;
        }
        if (basePrice === undefined || isNaN(basePrice)) {
          basePrice = currentOrder?.BasePrice;
        }
      }
      
      // Recalculate total cost if we have both values
      if (quantity !== undefined && basePrice !== undefined && !isNaN(quantity) && !isNaN(basePrice)) {
        orderupdate.TotalPurchaseCost = quantity * basePrice;
      }
      
      // Update the purchase order and return the updated data
      const {data, error} = await supabase
        .from('Purchase_Order')
        .update(orderupdate)
        .eq('PurchaseOrderID', id)
        .select('*, Product(Name, Image), Supplier(Name)')
        .single();
      
      if (error) throw error;
      
      // Clear purchase orders cache to ensure updated data is shown
      const { clearCache } = require('../middleware/cache');
      clearCache('/purchase-orders');
      
      res.json(data);
    } catch (error) {
        console.error('Error updating purchase order:', error);
        res.status(500).json({message: "Internal Server Error"});
    }
  }
