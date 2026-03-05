import api from "./api";

export interface ReportRequest {
  RequestID: string;
  SubmittedBy: string;
  ReportType: "low_stock" | "expiring" | "eod_settlement";
  ReportData: any;
  Status: "pending" | "reviewed" | "approved" | "rejected";
  SubmittedAt: string;
  ReviewedAt?: string;
  ReviewedBy?: string;
  Notes?: string;
  SubmittedByUser?: {
    UserID: string;
    FirstName: string;
    LastName: string;
    Email: string;
  };
  ReviewedByUser?: {
    UserID: string;
    FirstName: string;
    LastName: string;
    Email: string;
  };
}

export interface SubmitReportRequestParams {
  reportType: "low_stock" | "expiring" | "eod_settlement";
  reportData: any;
}

export interface UpdateReportRequestStatusParams {
  status: "pending" | "reviewed" | "approved" | "rejected";
  notes?: string;
}

export const reportRequestService = {
  // Submit a report request (Pharmacist)
  submitReportRequest: async (
    params: SubmitReportRequestParams
  ): Promise<{ success: boolean; message: string; data?: ReportRequest }> => {
    try {
      const response = await api.post("/report-requests/submit", params);
      return response.data;
    } catch (error: any) {
      throw new Error(
        error.response?.data?.message || "Failed to submit report request"
      );
    }
  },

  // Get all report requests (Admin) or user's own requests (Pharmacist)
  getReportRequests: async (params?: {
    status?: string;
    reportType?: string;
    submittedBy?: string;
  }): Promise<{ success: boolean; data: ReportRequest[] }> => {
    try {
      const response = await api.get("/report-requests", { params });
      return response.data;
    } catch (error: any) {
      throw new Error(
        error.response?.data?.message || "Failed to fetch report requests"
      );
    }
  },

  // Get a single report request by ID (Admin)
  getReportRequestById: async (
    id: string
  ): Promise<{ success: boolean; data: ReportRequest }> => {
    try {
      const response = await api.get(`/report-requests/${id}`);
      return response.data;
    } catch (error: any) {
      throw new Error(
        error.response?.data?.message || "Failed to fetch report request"
      );
    }
  },

  // Update report request status (Admin)
  updateReportRequestStatus: async (
    id: string,
    params: UpdateReportRequestStatusParams
  ): Promise<{ success: boolean; message: string; data?: ReportRequest }> => {
    try {
      const response = await api.put(`/report-requests/${id}/status`, params);
      return response.data;
    } catch (error: any) {
      throw new Error(
        error.response?.data?.message || "Failed to update report request"
      );
    }
  },
};

