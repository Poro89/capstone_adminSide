import express from 'express';  
import * as productListController from '../controllers/productListController';
import { authenticate, adminOrPharmacist } from "../middleware/auth";
import { cacheMiddleware } from '../middleware/cache';


const router = express.Router();

// Add caching middleware (5 minutes cache) for product list endpoint
router.get("/categories", authenticate, adminOrPharmacist, productListController.getCategories);
router.get("/", authenticate, adminOrPharmacist, cacheMiddleware(5 * 60 * 1000), productListController.getProductList);
router.get("/:id",  authenticate, adminOrPharmacist, productListController.getProductItemByID);
router.patch("/:id",  authenticate, adminOrPharmacist, productListController.deleteProductItemByID);


export default router;