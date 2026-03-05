import { useState, useEffect } from "react";
import {
  reportRequestService,
  ReportRequest,
} from "../services/reportRequestService";
import { userService, UserResponse } from "../services/userService";
import { toast } from "react-toastify";
import { Check, X, Eye, Download } from "lucide-react";
import ConfirmDialog from "../components/ConfirmDialog";

const Requests = () => {
  const [requests, setRequests] = useState<ReportRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRequest, setSelectedRequest] = useState<ReportRequest | null>(
    null
  );
  // Separate filters for each table type
  const [lowStockStatusFilter, setLowStockStatusFilter] = useState<string>("pending");
  const [lowStockCategoryFilter, setLowStockCategoryFilter] = useState<string>("all");
  const [lowStockStartDate, setLowStockStartDate] = useState<string>("");
  const [lowStockEndDate, setLowStockEndDate] = useState<string>("");
  
  const [expiringStatusFilter, setExpiringStatusFilter] = useState<string>("pending");
  const [expiringCategoryFilter, setExpiringCategoryFilter] = useState<string>("all");
  const [expiringStartDate, setExpiringStartDate] = useState<string>("");
  const [expiringEndDate, setExpiringEndDate] = useState<string>("");
  
  const [eodStatusFilter, setEodStatusFilter] = useState<string>("pending");
  const [eodUserFilter, setEodUserFilter] = useState<string>("all");
  const [eodStartDate, setEodStartDate] = useState<string>("");
  const [eodEndDate, setEodEndDate] = useState<string>("");
  
  const [users, setUsers] = useState<UserResponse[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [actionStatus, setActionStatus] = useState<
    "approved" | "rejected" | null
  >(null);
  const [notes, setNotes] = useState("");
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    loadUsers();
    loadRequests();
  }, []);

  const loadUsers = async () => {
    setLoadingUsers(true);
    try {
      const response = await userService.getUsers({
        limit: 1000,
        page: 1,
        role: "Pharmacist", // Filter to only fetch Pharmacist users from backend
      });
      if (response.success && response.data) {
        // Double filter to ensure only Pharmacist users (safety measure)
        const pharmacistUsers = response.data.users.filter(
          (u) => u.Roles === "Pharmacist"
        );
        setUsers(pharmacistUsers);
      }
    } catch (error) {
      console.error("Failed to load users:", error);
    } finally {
      setLoadingUsers(false);
    }
  };

  const loadRequests = async () => {
    try {
      setLoading(true);
      const params: any = {};
      const response = await reportRequestService.getReportRequests(params);
      setRequests(response.data);
    } catch (error: any) {
      toast.error(error.message || "Failed to load report requests");
    } finally {
      setLoading(false);
    }
  };

  // Helper function to get unique categories from report data
  const getCategoriesFromReports = (
    requests: ReportRequest[],
    type: "low_stock" | "expiring"
  ): string[] => {
    const categories = new Set<string>();
    requests
      .filter((req) => req.ReportType === type && req.ReportData)
      .forEach((req) => {
        const data = Array.isArray(req.ReportData) ? req.ReportData : [];
        data.forEach((row: any) => {
          if (row.Category) {
            categories.add(row.Category);
          }
        });
      });
    return Array.from(categories).sort();
  };

  // Helper function to filter requests by type and filters
  const filterRequests = (
    requests: ReportRequest[],
    type: "low_stock" | "expiring" | "eod_settlement",
    statusFilter: string,
    categoryFilter: string,
    startDate: string,
    endDate: string
  ) => {
    let filtered = requests.filter((req) => req.ReportType === type);

    // Filter by status
    if (statusFilter !== "all") {
      filtered = filtered.filter((req) => req.Status === statusFilter);
    }

    // Filter by category (for low_stock and expiring only)
    if (categoryFilter !== "all" && (type === "low_stock" || type === "expiring")) {
      filtered = filtered.filter((req) => {
        if (!req.ReportData) return false;
        const data = Array.isArray(req.ReportData) ? req.ReportData : [];
        return data.some((row: any) => row.Category === categoryFilter);
      });
    }

    // Filter by date range
    if (startDate || endDate) {
      filtered = filtered.filter((req) => {
        const submittedDate = new Date(req.SubmittedAt);
        if (startDate && endDate) {
          const start = new Date(startDate);
          start.setHours(0, 0, 0, 0);
          const end = new Date(endDate);
          end.setHours(23, 59, 59, 999);
          return submittedDate >= start && submittedDate <= end;
        } else if (startDate) {
          const start = new Date(startDate);
          start.setHours(0, 0, 0, 0);
          return submittedDate >= start;
        } else if (endDate) {
          const end = new Date(endDate);
          end.setHours(23, 59, 59, 999);
          return submittedDate <= end;
        }
        return true;
      });
    }

    return filtered;
  };

  const handleViewRequest = (request: ReportRequest) => {
    setSelectedRequest(request);
    setShowModal(true);
  };

  const handleUpdateStatus = async () => {
    if (!selectedRequest || !actionStatus) return;

    setIsUpdating(true);
    setShowConfirmModal(false);

    try {
      const response = await reportRequestService.updateReportRequestStatus(
        selectedRequest.RequestID,
        {
          status: actionStatus,
          notes: notes || undefined,
        }
      );
      
      // Optimistically update the local state immediately
      if (response.data) {
        const updatedRequest = response.data;
        setRequests((prevRequests) =>
          prevRequests.map((req) =>
            req.RequestID === selectedRequest.RequestID
              ? {
                  ...req,
                  Status: updatedRequest.Status,
                  ReviewedAt: updatedRequest.ReviewedAt,
                  ReviewedBy: updatedRequest.ReviewedBy,
                  Notes: updatedRequest.Notes || req.Notes,
                }
              : req
          )
        );
        
        // Update selectedRequest if modal is still open
        if (selectedRequest) {
          setSelectedRequest({
            ...selectedRequest,
            Status: updatedRequest.Status,
            ReviewedAt: updatedRequest.ReviewedAt,
            ReviewedBy: updatedRequest.ReviewedBy,
            Notes: updatedRequest.Notes || selectedRequest.Notes,
          });
        }
      }
      
      toast.success(`Report request ${actionStatus} successfully!`);
      setShowModal(false);
      setSelectedRequest(null);
      setActionStatus(null);
      setNotes("");
      
      // Reload in background (non-blocking) to ensure data consistency
      loadRequests().catch(() => {
        // Silently fail - optimistic update already applied
      });
    } catch (error: any) {
      toast.error(error.message || "Failed to update report request");
      // Reload on error to ensure UI is in sync
      loadRequests().catch(() => {});
    } finally {
      setIsUpdating(false);
    }
  };

  const downloadReport = (request: ReportRequest) => {
    // Handle both array format and object format (for backward compatibility)
    let reportRows: any[] = [];
    if (Array.isArray(request.ReportData)) {
      reportRows = request.ReportData;
    } else if (request.ReportData && typeof request.ReportData === 'object' && 'rows' in request.ReportData) {
      reportRows = request.ReportData.rows || [];
    } else {
      toast.warning("No data available to download");
      return;
    }

    if (reportRows.length === 0) {
      toast.warning("No data available to download");
      return;
    }

    // Filter out completely empty rows
    const validRows = reportRows.filter((row) => {
      if (!row || typeof row !== "object") return false;
      const keys = Object.keys(row);
      return (
        keys.length > 0 &&
        keys.some(
          (key) =>
            row[key] !== undefined && row[key] !== null && row[key] !== ""
        )
      );
    });

    if (validRows.length === 0) {
      toast.warning("No valid data to download");
      return;
    }

    // Collect all unique headers from all rows
    const allHeaders = new Set<string>();
    validRows.forEach((row) => {
      Object.keys(row).forEach((key) => {
        if (key !== "") allHeaders.add(key);
      });
    });

    const headers = Array.from(allHeaders);
    if (headers.length === 0) {
      toast.warning("No headers found");
      return;
    }

    const csv = [
      headers.map((h) => `"${h.replace(/"/g, '""')}"`).join(","),
      ...validRows.map((row: any) =>
        headers
          .map((h) => {
            const value = row[h];
            if (value === null || value === undefined || value === "")
              return "";
            const stringValue = String(value);
            if (
              stringValue.includes(",") ||
              stringValue.includes('"') ||
              stringValue.includes("\n")
            ) {
              return `"${stringValue.replace(/"/g, '""')}"`;
            }
            return stringValue;
          })
          .join(",")
      ),
    ].join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${request.ReportType}_report_${
      new Date(request.SubmittedAt).toISOString().split("T")[0]
    }.csv`;
    a.click();
    toast.success("Report downloaded successfully!");
  };

  const getStatusBadge = (status: string) => {
    const styles = {
      pending: "bg-yellow-100 text-yellow-800 border-yellow-200",
      reviewed: "bg-blue-100 text-blue-800 border-blue-200",
      approved: "bg-green-100 text-green-800 border-green-200",
      rejected: "bg-red-100 text-red-800 border-red-200",
    };
    return (
      <span
        className={`px-3 py-1 rounded-full text-xs font-medium border ${
          styles[status as keyof typeof styles] || "bg-gray-100 text-gray-800"
        }`}
      >
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    );
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const formatReviewedDate = (request: ReportRequest) => {
    if (!request.ReviewedAt) {
      return "—";
    }
    const statusLabel = request.Status === "approved" ? "Accepted" : request.Status === "rejected" ? "Rejected" : "Reviewed";
    const dateTime = formatDate(request.ReviewedAt);
    return `${statusLabel} on ${dateTime}`;
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Report Requests</h1>
      </div>

      {loading ? (
        <div className="text-center py-8 text-gray-500">Loading...</div>
      ) : (
        <div className="space-y-6">
          {/* EOD Settlement Requests Table */}
          <div className="bg-white rounded-lg shadow border overflow-hidden">
            <div className="px-6 py-4 border-b">
              <div className="flex items-center justify-between flex-wrap gap-4 mb-4">
                <h2 className="text-lg font-bold text-gray-900">EOD Settlement Requests ({filterRequests(requests, "eod_settlement", eodStatusFilter, eodUserFilter, eodStartDate, eodEndDate).length})</h2>
              </div>
              <div className="flex gap-2 flex-wrap">
          <select
                  value={eodStatusFilter}
                  onChange={(e) => setEodStatusFilter(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
          >
            <option value="pending">Pending</option>
                  <option value="all">All Status</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
          <select
                  value={eodUserFilter}
                  onChange={(e) => setEodUserFilter(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                  disabled={loadingUsers}
                >
                  <option value="all">All Users</option>
                  {users.map((user) => (
                    <option key={user.UserID} value={user.UserID}>
                      {user.FirstName} {user.LastName}
                    </option>
                  ))}
          </select>
                <div className="flex items-center gap-2">
                  <label className="text-sm text-gray-700 whitespace-nowrap">Start:</label>
                  <input
                    type="date"
                    value={eodStartDate}
                    onChange={(e) => setEodStartDate(e.target.value)}
                    className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                  />
        </div>
                <div className="flex items-center gap-2">
                  <label className="text-sm text-gray-700 whitespace-nowrap">End:</label>
                  <input
                    type="date"
                    value={eodEndDate}
                    onChange={(e) => setEodEndDate(e.target.value)}
                    className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                  />
      </div>
                {(eodStartDate || eodEndDate) && (
                  <button
                    onClick={() => {
                      setEodStartDate("");
                      setEodEndDate("");
                    }}
                    className="px-3 py-2 text-sm text-gray-600 hover:text-gray-800 underline"
                  >
                    Clear Dates
                  </button>
                )}
        </div>
            </div>
            {filterRequests(requests, "eod_settlement", eodStatusFilter, eodUserFilter, eodStartDate, eodEndDate).length === 0 ? (
              <div className="text-center py-8 text-gray-500">No EOD settlement requests found</div>
      ) : (
          <table className="w-full text-sm">
            <thead className="bg-blue-900 text-white">
              <tr>
                    <th className="px-6 py-4 text-center font-semibold align-middle border-r border-white">Submitted By</th>
                    <th className="px-6 py-4 text-center font-semibold align-middle border-r border-white">Status</th>
                    <th className="px-6 py-4 text-center font-semibold align-middle border-r border-white">Submitted At</th>
                    <th className="px-6 py-4 text-center font-semibold align-middle border-r border-white">Reviewed On</th>
                    <th className="px-6 py-4 text-center font-semibold align-middle">Actions</th>
              </tr>
            </thead>
                <tbody className="bg-white">
                  {filterRequests(requests, "eod_settlement", eodStatusFilter, eodUserFilter, eodStartDate, eodEndDate).map((request) => (
                    <tr key={request.RequestID} className="hover:bg-gray-50 border-b border-gray-200">
                      <td className="px-6 py-4 text-gray-700 align-middle text-center border-r border-gray-200">
                        {request.SubmittedByUser
                          ? `${request.SubmittedByUser.FirstName} ${request.SubmittedByUser.LastName}`
                          : "Unknown"}
                  </td>
                      <td className="px-6 py-4 align-middle text-center border-r border-gray-200">{getStatusBadge(request.Status)}</td>
                      <td className="px-6 py-4 text-gray-700 align-middle text-center border-r border-gray-200">{formatDate(request.SubmittedAt)}</td>
                      <td className="px-6 py-4 text-gray-700 align-middle text-center border-r border-gray-200">
                        {formatReviewedDate(request)}
                      </td>
                      <td className="px-6 py-4 align-middle text-center">
                    <div className="flex items-center justify-center gap-2">
                      <button
                        onClick={() => handleViewRequest(request)}
                        className="tooltip tooltip-top p-2 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                        data-tip="View Details"
                        title="View Details"
                        aria-label="View Details"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => downloadReport(request)}
                        className="tooltip tooltip-top p-2 text-green-600 hover:bg-green-50 rounded transition-colors"
                        data-tip="Download Report"
                        title="Download Report"
                        aria-label="Download Report"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
            )}
          </div>

          {/* Low Stock Requests Table */}
          <div className="bg-white rounded-lg shadow border overflow-hidden">
            <div className="px-6 py-4 border-b">
              <div className="flex items-center justify-between flex-wrap gap-4 mb-4">
                <h2 className="text-lg font-bold text-gray-900">Low Stock Requests ({filterRequests(requests, "low_stock", lowStockStatusFilter, lowStockCategoryFilter, lowStockStartDate, lowStockEndDate).length})</h2>
              </div>
              <div className="flex gap-2 flex-wrap">
                <select
                  value={lowStockStatusFilter}
                  onChange={(e) => setLowStockStatusFilter(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                >
                  <option value="pending">Pending</option>
                  <option value="all">All Status</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                </select>
                <select
                  value={lowStockCategoryFilter}
                  onChange={(e) => setLowStockCategoryFilter(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                >
                  <option value="all">All Categories</option>
                  {getCategoriesFromReports(requests, "low_stock").map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
                <div className="flex items-center gap-2">
                  <label className="text-sm text-gray-700 whitespace-nowrap">Start:</label>
                  <input
                    type="date"
                    value={lowStockStartDate}
                    onChange={(e) => setLowStockStartDate(e.target.value)}
                    className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-sm text-gray-700 whitespace-nowrap">End:</label>
                  <input
                    type="date"
                    value={lowStockEndDate}
                    onChange={(e) => setLowStockEndDate(e.target.value)}
                    className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                  />
                </div>
                {(lowStockStartDate || lowStockEndDate) && (
                  <button
                    onClick={() => {
                      setLowStockStartDate("");
                      setLowStockEndDate("");
                    }}
                    className="px-3 py-2 text-sm text-gray-600 hover:text-gray-800 underline"
                  >
                    Clear Dates
                  </button>
                )}
              </div>
            </div>
            {filterRequests(requests, "low_stock", lowStockStatusFilter, lowStockCategoryFilter, lowStockStartDate, lowStockEndDate).length === 0 ? (
              <div className="text-center py-8 text-gray-500">No low stock requests found</div>
      ) : (
            <table className="w-full text-sm">
            <thead className="bg-blue-900 text-white">
              <tr>
                    <th className="px-6 py-4 text-center font-semibold align-middle border-r border-white">Submitted By</th>
                    <th className="px-6 py-4 text-center font-semibold align-middle border-r border-white">Status</th>
                    <th className="px-6 py-4 text-center font-semibold align-middle border-r border-white">Submitted At</th>
                    <th className="px-6 py-4 text-center font-semibold align-middle border-r border-white">Reviewed On</th>
                    <th className="px-6 py-4 text-center font-semibold align-middle">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white">
                  {filterRequests(requests, "low_stock", lowStockStatusFilter, lowStockCategoryFilter, lowStockStartDate, lowStockEndDate).map((request) => (
                    <tr key={request.RequestID} className="hover:bg-gray-50 border-b border-gray-200">
                      <td className="px-6 py-4 text-gray-700 align-middle text-center border-r border-gray-200">
                    {request.SubmittedByUser
                      ? `${request.SubmittedByUser.FirstName} ${request.SubmittedByUser.LastName}`
                      : "Unknown"}
                  </td>
                      <td className="px-6 py-4 align-middle text-center border-r border-gray-200">{getStatusBadge(request.Status)}</td>
                      <td className="px-6 py-4 text-gray-700 align-middle text-center border-r border-gray-200">{formatDate(request.SubmittedAt)}</td>
                      <td className="px-6 py-4 text-gray-700 align-middle text-center border-r border-gray-200">
                        {formatReviewedDate(request)}
                  </td>
                      <td className="px-6 py-4 align-middle text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => handleViewRequest(request)}
                            className="tooltip tooltip-top p-2 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                            data-tip="View Details"
                            title="View Details"
                            aria-label="View Details"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => downloadReport(request)}
                            className="tooltip tooltip-top p-2 text-green-600 hover:bg-green-50 rounded transition-colors"
                            data-tip="Download Report"
                            title="Download Report"
                            aria-label="Download Report"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                        </div>
                  </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Expiring Products Requests Table */}
          <div className="bg-white rounded-lg shadow border overflow-hidden">
            <div className="px-6 py-4 border-b">
              <div className="flex items-center justify-between flex-wrap gap-4 mb-4">
                <h2 className="text-lg font-bold text-gray-900">Expiring Products Requests ({filterRequests(requests, "expiring", expiringStatusFilter, expiringCategoryFilter, expiringStartDate, expiringEndDate).length})</h2>
              </div>
              <div className="flex gap-2 flex-wrap">
                <select
                  value={expiringStatusFilter}
                  onChange={(e) => setExpiringStatusFilter(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                >
                  <option value="pending">Pending</option>
                  <option value="all">All Status</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                </select>
                <select
                  value={expiringCategoryFilter}
                  onChange={(e) => setExpiringCategoryFilter(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                >
                  <option value="all">All Categories</option>
                  {getCategoriesFromReports(requests, "expiring").map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
                <div className="flex items-center gap-2">
                  <label className="text-sm text-gray-700 whitespace-nowrap">Start:</label>
                  <input
                    type="date"
                    value={expiringStartDate}
                    onChange={(e) => setExpiringStartDate(e.target.value)}
                    className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-sm text-gray-700 whitespace-nowrap">End:</label>
                  <input
                    type="date"
                    value={expiringEndDate}
                    onChange={(e) => setExpiringEndDate(e.target.value)}
                    className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                  />
                </div>
                {(expiringStartDate || expiringEndDate) && (
                  <button
                    onClick={() => {
                      setExpiringStartDate("");
                      setExpiringEndDate("");
                    }}
                    className="px-3 py-2 text-sm text-gray-600 hover:text-gray-800 underline"
                  >
                    Clear Dates
                  </button>
                )}
              </div>
            </div>
            {filterRequests(requests, "expiring", expiringStatusFilter, expiringCategoryFilter, expiringStartDate, expiringEndDate).length === 0 ? (
              <div className="text-center py-8 text-gray-500">No expiring products requests found</div>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-blue-900 text-white">
                  <tr>
                    <th className="px-6 py-4 text-center font-semibold align-middle border-r border-white">Submitted By</th>
                    <th className="px-6 py-4 text-center font-semibold align-middle border-r border-white">Status</th>
                    <th className="px-6 py-4 text-center font-semibold align-middle border-r border-white">Submitted At</th>
                    <th className="px-6 py-4 text-center font-semibold align-middle border-r border-white">Reviewed On</th>
                    <th className="px-6 py-4 text-center font-semibold align-middle">Actions</th>
                  </tr>
                </thead>
                <tbody className="bg-white">
                  {filterRequests(requests, "expiring", expiringStatusFilter, expiringCategoryFilter, expiringStartDate, expiringEndDate).map((request) => (
                    <tr key={request.RequestID} className="hover:bg-gray-50 border-b border-gray-200">
                      <td className="px-6 py-4 text-gray-700 align-middle text-center border-r border-gray-200">
                    {request.SubmittedByUser
                      ? `${request.SubmittedByUser.FirstName} ${request.SubmittedByUser.LastName}`
                      : "Unknown"}
                  </td>
                      <td className="px-6 py-4 align-middle text-center border-r border-gray-200">{getStatusBadge(request.Status)}</td>
                      <td className="px-6 py-4 text-gray-700 align-middle text-center border-r border-gray-200">{formatDate(request.SubmittedAt)}</td>
                      <td className="px-6 py-4 text-gray-700 align-middle text-center border-r border-gray-200">
                        {formatReviewedDate(request)}
                  </td>
                      <td className="px-6 py-4 align-middle text-center">
                    <div className="flex items-center justify-center gap-2">
                      <button
                        onClick={() => handleViewRequest(request)}
                            className="tooltip tooltip-top p-2 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                            data-tip="View Details"
                        title="View Details"
                            aria-label="View Details"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => downloadReport(request)}
                            className="tooltip tooltip-top p-2 text-green-600 hover:bg-green-50 rounded transition-colors"
                            data-tip="Download Report"
                        title="Download Report"
                            aria-label="Download Report"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
            )}
          </div>
        </div>
      )}

      {/* View/Review Modal */}
      {showModal && selectedRequest && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-lg w-full max-w-6xl max-h-[95vh] flex flex-col">
            <div className="px-6 py-4 border-b flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-900">
                Report Request Details
              </h2>
              <button
                onClick={() => {
                  setShowModal(false);
                  setSelectedRequest(null);
                  setActionStatus(null);
                  setNotes("");
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="flex-1 overflow-auto p-6">
              <div className="space-y-4 mb-6">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-gray-700">
                      Submitted By
                    </label>
                    <p className="text-gray-900">
                      {selectedRequest.SubmittedByUser
                        ? `${selectedRequest.SubmittedByUser.FirstName} ${selectedRequest.SubmittedByUser.LastName}`
                        : "Unknown"}
                    </p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700">
                      Report Type
                    </label>
                    <p className="text-gray-900 capitalize">
                      {selectedRequest.ReportType === "low_stock"
                        ? "Low Stock"
                        : selectedRequest.ReportType === "expiring"
                        ? "Expiring Products"
                        : selectedRequest.ReportType === "eod_settlement"
                        ? "End of Day Settlement"
                        : String(selectedRequest.ReportType)}
                    </p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700">
                      Status
                    </label>
                    <div>{getStatusBadge(selectedRequest.Status)}</div>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700">
                      Submitted At
                    </label>
                    <p className="text-gray-900">
                      {formatDate(selectedRequest.SubmittedAt)}
                    </p>
                  </div>
                  {selectedRequest.ReviewedAt && (
                      <div>
                        <label className="text-sm font-medium text-gray-700">
                        {selectedRequest.Status === "approved" ? "Accepted On" : selectedRequest.Status === "rejected" ? "Rejected On" : "Reviewed On"}
                        </label>
                        <p className="text-gray-900">
                        {formatDate(selectedRequest.ReviewedAt)}
                        </p>
                      </div>
                  )}
                </div>
                {selectedRequest.Notes && (
                  <div>
                    <label className="text-sm font-medium text-gray-700">
                      Notes
                    </label>
                    <p className="text-gray-900 bg-gray-50 p-3 rounded border">
                      {selectedRequest.Notes}
                    </p>
                  </div>
                )}
              </div>

              <div className="border-t pt-4">
                <h3 className="text-md font-semibold text-gray-900 mb-4">
                  Report Data
                </h3>
                {selectedRequest.ReportType === "eod_settlement" ? (
                  <EndOfDayReportDataDisplay
                    data={Array.isArray(selectedRequest.ReportData) 
                      ? selectedRequest.ReportData 
                      : (selectedRequest.ReportData?.rows || [])}
                  />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm border-collapse">
                      <thead className="bg-gray-100">
                        <tr>
                          {selectedRequest.ReportData &&
                            Array.isArray(selectedRequest.ReportData) &&
                            selectedRequest.ReportData.length > 0 &&
                            Object.keys(selectedRequest.ReportData[0]).map(
                              (key) => (
                                <th
                                  key={key}
                                  className="px-4 py-2 text-left border border-gray-300"
                                >
                                  {key}
                                </th>
                              )
                            )}
                        </tr>
                      </thead>
                      <tbody>
                        {selectedRequest.ReportData &&
                          Array.isArray(selectedRequest.ReportData) &&
                          selectedRequest.ReportData.slice(0, 50).map(
                            (row: any, idx: number) => (
                              <tr key={idx} className="hover:bg-gray-50">
                                {Object.values(row).map(
                                  (value: any, i: number) => (
                                    <td
                                      key={i}
                                      className="px-4 py-2 border border-gray-300"
                                    >
                                      {value !== null && value !== undefined
                                        ? String(value)
                                        : ""}
                                    </td>
                                  )
                                )}
                              </tr>
                            )
                          )}
                      </tbody>
                    </table>
                    {selectedRequest.ReportData &&
                      Array.isArray(selectedRequest.ReportData) &&
                      selectedRequest.ReportData.length > 50 && (
                        <p className="text-sm text-gray-500 mt-2">
                          Showing first 50 of{" "}
                          {selectedRequest.ReportData.length} rows
                        </p>
                      )}
                  </div>
                )}
              </div>
            </div>

            {selectedRequest.Status === "pending" && (
              <div className="px-6 py-4 border-t bg-gray-50">
                <div className="space-y-4">
                  <div>
                    <label className="text-sm font-medium text-gray-700 mb-2 block">
                      Add Notes (Optional)
                    </label>
                    <textarea
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Add any notes or comments..."
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      rows={3}
                    />
                  </div>
                  <div className="flex gap-3">
                    <button
                      onClick={() => {
                        setActionStatus("approved");
                        setShowConfirmModal(true);
                      }}
                      disabled={isUpdating}
                      className="flex-1 px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <Check className="w-4 h-4" />
                      {isUpdating ? "Processing..." : "Approve"}
                    </button>
                    <button
                      onClick={() => {
                        setActionStatus("rejected");
                        setShowConfirmModal(true);
                      }}
                      disabled={isUpdating}
                      className="flex-1 px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <X className="w-4 h-4" />
                      {isUpdating ? "Processing..." : "Reject"}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {showConfirmModal && selectedRequest && (
        <ConfirmDialog
          isOpen={showConfirmModal}
          title={actionStatus === "approved" ? "Approve Request?" : "Reject Request?"}
          message={
            actionStatus === "approved"
              ? `Are you sure you want to approve this ${selectedRequest.ReportType.replace("_", " ")} request?`
              : `Are you sure you want to reject this ${selectedRequest.ReportType.replace("_", " ")} request?`
          }
          confirmText={actionStatus === "approved" ? "Approve" : "Reject"}
          cancelText="Cancel"
          variant={actionStatus === "approved" ? "info" : "danger"}
          onConfirm={handleUpdateStatus}
          onCancel={() => {
            setShowConfirmModal(false);
            setActionStatus(null);
          }}
        />
      )}
    </div>
  );
};

// Component to display End of Day Settlement data in sections
export function EndOfDayReportDataDisplay({ data }: { data: any[] }) {
  // Parse data into sections
  const summaryData: any = {};
  const transactionData: any[] = [];
  const itemData: any[] = [];

  let currentSection = "";

  data.forEach((row) => {
    const sectionValue = row["Section"] || row["Reference No"];

    if (
      sectionValue === "END OF DAY SETTLEMENT SUMMARY" ||
      sectionValue === "SUMMARY"
    ) {
      currentSection = "summary";
    } else if (sectionValue === "TRANSACTION BREAKDOWN") {
      currentSection = "transactions";
    } else if (sectionValue === "ITEM BREAKDOWN") {
      currentSection = "items";
    } else if (currentSection === "summary" && row["Section"] && row["Value"]) {
      summaryData[row["Section"]] = row["Value"];
    } else if (
      currentSection === "transactions" &&
      row["Date & Time"] &&
      row["Date & Time"] !== "Date & Time"
    ) {
      transactionData.push(row);
    } else if (
      currentSection === "items" &&
      row["Product Name"] &&
      row["Product Name"] !== "Product Name"
    ) {
      itemData.push(row);
    }
  });

  return (
    <div className="space-y-6">
      {/* Summary Section */}
      {Object.keys(summaryData).length > 0 && (
        <div>
          <h4 className="text-sm font-semibold text-gray-900 mb-3">
            Settlement Summary
          </h4>
          <div className="grid grid-cols-2 gap-4 bg-gray-50 p-4 rounded border">
            {Object.entries(summaryData).map(([key, value]) => (
              <div key={key}>
                <label className="text-sm font-medium text-gray-700">
                  {key}
                </label>
                <p className="text-gray-900">{String(value)}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Transaction Breakdown */}
      {transactionData.length > 0 && (
        <div className="border-t pt-4">
          <h4 className="text-sm font-semibold text-gray-900 mb-3">
            Transaction Breakdown
          </h4>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead className="bg-gray-100">
                <tr>
                  <th className="px-4 py-2 text-left border border-gray-300">
                    Reference No
                  </th>
                  <th className="px-4 py-2 text-left border border-gray-300">
                    Date & Time
                  </th>
                  <th className="px-4 py-2 text-left border border-gray-300">
                    User
                  </th>
                  <th className="px-4 py-2 text-left border border-gray-300">
                    Payment Method
                  </th>
                  <th className="px-4 py-2 text-left border border-gray-300">
                    Subtotal (No VAT)
                  </th>
                  <th className="px-4 py-2 text-left border border-gray-300">
                    VAT Amount
                  </th>
                  <th className="px-4 py-2 text-left border border-gray-300">
                    Total (With VAT)
                  </th>
                  <th className="px-4 py-2 text-left border border-gray-300">
                    PWD/Senior
                  </th>
                </tr>
              </thead>
              <tbody>
                {transactionData.slice(0, 20).map((row, idx) => (
                  <tr key={idx} className="hover:bg-gray-50">
                    <td className="px-4 py-2 border border-gray-300">
                      {row["Reference No"]}
                    </td>
                    <td className="px-4 py-2 border border-gray-300">
                      {row["Date & Time"]}
                    </td>
                    <td className="px-4 py-2 border border-gray-300">
                      {row["User"]}
                    </td>
                    <td className="px-4 py-2 border border-gray-300">
                      {row["Payment Method"]}
                    </td>
                    <td className="px-4 py-2 border border-gray-300">
                      {row["Subtotal (No VAT)"]}
                    </td>
                    <td className="px-4 py-2 border border-gray-300">
                      {row["VAT Amount"]}
                    </td>
                    <td className="px-4 py-2 border border-gray-300">
                      {row["Total (With VAT)"]}
                    </td>
                    <td className="px-4 py-2 border border-gray-300">
                      {row["PWD/Senior"]}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {transactionData.length > 20 && (
              <p className="text-sm text-gray-500 mt-2">
                Showing first 20 of {transactionData.length} transactions
              </p>
            )}
          </div>
        </div>
      )}

      {/* Item Breakdown */}
      {itemData.length > 0 && (
        <div className="border-t pt-4">
          <h4 className="text-sm font-semibold text-gray-900 mb-3">
            Item Breakdown
          </h4>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead className="bg-gray-100">
                <tr>
                  <th className="px-4 py-2 text-left border border-gray-300">
                    Reference No
                  </th>
                  <th className="px-4 py-2 text-left border border-gray-300">
                    Product Name
                  </th>
                  <th className="px-4 py-2 text-left border border-gray-300">
                    Category
                  </th>
                  <th className="px-4 py-2 text-left border border-gray-300">
                    Brand
                  </th>
                  <th className="px-4 py-2 text-left border border-gray-300">
                    Quantity
                  </th>
                  <th className="px-4 py-2 text-left border border-gray-300">
                    Unit Price
                  </th>
                  <th className="px-4 py-2 text-left border border-gray-300">
                    Discount %
                  </th>
                  <th className="px-4 py-2 text-left border border-gray-300">
                    Subtotal
                  </th>
                </tr>
              </thead>
              <tbody>
                {itemData.slice(0, 50).map((row, idx) => (
                  <tr key={idx} className="hover:bg-gray-50">
                    <td className="px-4 py-2 border border-gray-300">
                      {row["Reference No"]}
                    </td>
                    <td className="px-4 py-2 border border-gray-300">
                      {row["Product Name"]}
                    </td>
                    <td className="px-4 py-2 border border-gray-300">
                      {row["Category"]}
                    </td>
                    <td className="px-4 py-2 border border-gray-300">
                      {row["Brand"]}
                    </td>
                    <td className="px-4 py-2 border border-gray-300">
                      {row["Quantity"]}
                    </td>
                    <td className="px-4 py-2 border border-gray-300">
                      {row["Unit Price"]}
                    </td>
                    <td className="px-4 py-2 border border-gray-300">
                      {row["Discount %"]}
                    </td>
                    <td className="px-4 py-2 border border-gray-300">
                      {row["Subtotal"]}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {itemData.length > 50 && (
              <p className="text-sm text-gray-500 mt-2">
                Showing first 50 of {itemData.length} items
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default Requests;
