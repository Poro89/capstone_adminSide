import { RequestHandler } from "express";
import { supabase } from "../config/database";

// Interface for report request
export interface ReportRequest {
  RequestID?: string;
  SubmittedBy: string; // UserID of pharmacist
  ReportType: "low_stock" | "expiring";
  ReportData: any; // JSON data of the report
  Status: "pending" | "reviewed" | "approved" | "rejected";
  SubmittedAt?: Date;
  ReviewedAt?: Date;
  ReviewedBy?: string; // UserID of admin
  Notes?: string;
}

/**
 * Submit a report request from pharmacist to admin
 */
export const submitReportRequest: RequestHandler = async (req, res) => {
  try {
    const { reportType, reportData } = req.body;
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "User not authenticated",
      });
    }

    if (!reportType || !reportData) {
      return res.status(400).json({
        success: false,
        message: "Report type and data are required",
      });
    }

    if (reportType !== "low_stock" && reportType !== "expiring" && reportType !== "eod_settlement") {
      return res.status(400).json({
        success: false,
        message: "Invalid report type. Must be 'low_stock', 'expiring', or 'eod_settlement'",
      });
    }

    // Insert report request into database
    const { data, error } = await supabase
      .from("Report_Request")
      .insert({
        SubmittedBy: userId,
        ReportType: reportType,
        ReportData: reportData,
        Status: "pending",
        SubmittedAt: new Date().toISOString(),
      })
      .select()
      .single();

    if (error) {
      console.error("Error submitting report request:", error);
      return res.status(500).json({
        success: false,
        message: error.message || "Failed to submit report request",
      });
    }

    return res.status(201).json({
      success: true,
      message: "Report request submitted successfully",
      data,
    });
  } catch (error: any) {
    console.error("Error in submitReportRequest:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

/**
 * Get all report requests (Admin only)
 */
export const getReportRequests: RequestHandler = async (req, res) => {
  try {
    const { status, reportType, submittedBy } = req.query;
    const userRole = req.user?.role;
    const userId = req.user?.userId;

    let query = supabase
      .from("Report_Request")
      .select(`
        *,
        SubmittedByUser:User!SubmittedBy (
          UserID,
          FirstName,
          LastName,
          Email
        ),
        ReviewedByUser:User!ReviewedBy (
          UserID,
          FirstName,
          LastName,
          Email
        )
      `)
      .order("SubmittedAt", { ascending: false });

    // Filter by status if provided
    if (status && typeof status === "string") {
      query = query.eq("Status", status);
    }

    // Filter by report type if provided
    if (reportType && typeof reportType === "string") {
      query = query.eq("ReportType", reportType);
    }

    // For pharmacists: only show their own requests (unless they explicitly request another user's)
    // For admins: show all requests unless filtered
    if (userRole === "Pharmacist") {
      // If pharmacist doesn't provide submittedBy, automatically filter to their own requests
      const filterUserId = submittedBy && typeof submittedBy === "string" ? submittedBy : userId;
      if (filterUserId) {
        query = query.eq("SubmittedBy", filterUserId);
      }
    } else if (submittedBy && typeof submittedBy === "string") {
      // Admin can filter by submittedBy if provided
      query = query.eq("SubmittedBy", submittedBy);
    }

    const { data, error } = await query;

    if (error) {
      console.error("Error fetching report requests:", error);
      return res.status(500).json({
        success: false,
        message: error.message || "Failed to fetch report requests",
      });
    }

    return res.status(200).json({
      success: true,
      data: data || [],
    });
  } catch (error: any) {
    console.error("Error in getReportRequests:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

/**
 * Get a single report request by ID
 */
export const getReportRequestById: RequestHandler = async (req, res) => {
  try {
    const { id } = req.params;

    const { data, error } = await supabase
      .from("Report_Request")
      .select(`
        *,
        SubmittedByUser:User!SubmittedBy (
          UserID,
          FirstName,
          LastName,
          Email
        ),
        ReviewedByUser:User!ReviewedBy (
          UserID,
          FirstName,
          LastName,
          Email
        )
      `)
      .eq("RequestID", id)
      .single();

    if (error) {
      if (error.code === "PGRST116") {
        return res.status(404).json({
          success: false,
          message: "Report request not found",
        });
      }
      console.error("Error fetching report request:", error);
      return res.status(500).json({
        success: false,
        message: error.message || "Failed to fetch report request",
      });
    }

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error: any) {
    console.error("Error in getReportRequestById:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

/**
 * Update report request status (Admin only)
 */
export const updateReportRequestStatus: RequestHandler = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, notes } = req.body;
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "User not authenticated",
      });
    }

    if (!status) {
      return res.status(400).json({
        success: false,
        message: "Status is required",
      });
    }

    const validStatuses = ["pending", "reviewed", "approved", "rejected"];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Must be one of: ${validStatuses.join(", ")}`,
      });
    }

    const updateData: any = {
      Status: status,
      ReviewedAt: new Date().toISOString(),
      ReviewedBy: userId,
    };

    if (notes) {
      updateData.Notes = notes;
    }

    const { data, error } = await supabase
      .from("Report_Request")
      .update(updateData)
      .eq("RequestID", id)
      .select()
      .single();

    if (error) {
      if (error.code === "PGRST116") {
        return res.status(404).json({
          success: false,
          message: "Report request not found",
        });
      }
      console.error("Error updating report request:", error);
      return res.status(500).json({
        success: false,
        message: error.message || "Failed to update report request",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Report request updated successfully",
      data,
    });
  } catch (error: any) {
    console.error("Error in updateReportRequestStatus:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

