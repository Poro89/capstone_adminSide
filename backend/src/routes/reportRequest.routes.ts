import { Router } from "express";
import {
  submitReportRequest,
  getReportRequests,
  getReportRequestById,
  updateReportRequestStatus,
} from "../controllers/reportRequest.controllers";
import { authenticate, adminOnly, adminOrPharmacist } from "../middleware/auth";

const router = Router();

// Submit a report request (Pharmacist only)
router.post("/submit", authenticate, submitReportRequest);

// Get all report requests (Admin only)
router.get("/", authenticate, adminOrPharmacist, getReportRequests);

// Get a single report request by ID (Admin only)
router.get("/:id", authenticate, adminOnly, getReportRequestById);

// Update report request status (Admin only)
router.put("/:id/status", authenticate, adminOnly, updateReportRequestStatus);

export default router;

