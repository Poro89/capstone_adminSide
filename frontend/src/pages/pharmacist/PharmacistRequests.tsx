import { useState, useEffect } from "react";
import {
  reportRequestService,
  ReportRequest,
} from "../../services/reportRequestService";
import { toast } from "react-toastify";
import { Eye, Download, X, Send } from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { useDashboard } from "../../hooks/dashboard_hooks";
import { userService, UserResponse } from "../../services/userService";
import { listLowStock, listExpiringBatches } from "../../types/dashboard.api";

const PharmacistRequests = () => {
  const { user } = useAuth();
  const {
    endOfDayModalOpen,
    closeEndOfDayModal,
    generateEndOfDayReport,
    endOfDayPreviewData,
    loadingEndOfDayPreview,
    downloadEndOfDayReportOnly,
    sendEndOfDayToAdmin,
    closeEndOfDayPreview,
    generateLowReport,
    generateExpReport,
    lowStockPreviewData,
    expiringPreviewData,
    closeLowStockPreview,
    closeExpiringPreview,
    downloadLowReportOnly,
    downloadExpReportOnly,
  } = useDashboard({ preloadLists: false });


  const [requests, setRequests] = useState<ReportRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRequest, setSelectedRequest] = useState<ReportRequest | null>(
    null
  );
  // Separate filters for each table type
  const [lowStockStatusFilter, setLowStockStatusFilter] = useState<string>("pending");
  const [lowStockUserFilter, setLowStockUserFilter] = useState<string>("all");
  const [lowStockStartDate, setLowStockStartDate] = useState<string>("");
  const [lowStockEndDate, setLowStockEndDate] = useState<string>("");
  
  const [expiringStatusFilter, setExpiringStatusFilter] = useState<string>("pending");
  const [expiringUserFilter, setExpiringUserFilter] = useState<string>("all");
  const [expiringStartDate, setExpiringStartDate] = useState<string>("");
  const [expiringEndDate, setExpiringEndDate] = useState<string>("");
  
  const [eodStatusFilter, setEodStatusFilter] = useState<string>("pending");
  const [eodUserFilter, setEodUserFilter] = useState<string>("all");
  const [eodStartDate, setEodStartDate] = useState<string>("");
  const [eodEndDate, setEodEndDate] = useState<string>("");
  
  const [users, setUsers] = useState<UserResponse[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [showModal, setShowModal] = useState(false);
  
  // Send to Admin modal states
  const [showSendLowStockModal, setShowSendLowStockModal] = useState(false);
  const [showSendExpiringModal, setShowSendExpiringModal] = useState(false);
  const [showSendEodModal, setShowSendEodModal] = useState(false);
  
  // Filter states for sending reports
  const [sendLowStockFilters, setSendLowStockFilters] = useState({
    category: "",
    brand: "",
    minQty: "",
    maxQty: "",
  });
  const [sendExpiringFilters, setSendExpiringFilters] = useState({
    category: "",
    brand: "",
    expiryLevel: "all" as "all" | "danger" | "warn",
  });
  const [sendEodFilters, setSendEodFilters] = useState({
    date: new Date().toISOString().split("T")[0],
    userId: "",
  });

  useEffect(() => {
    if (user?.UserID) {
      loadUsers();
      loadRequests();
    }
  }, [user?.UserID]);

  const loadUsers = async () => {
    setLoadingUsers(true);
    try {
      const response = await userService.getUsers({
        limit: 1000,
        page: 1,
      });
      if (response.success && response.data) {
        // Filter to only Clerk and Pharmacist users
        const posUsers = response.data.users.filter(
          (u) => u.Roles === "Pharmacist" || u.Roles === "Clerk"
        );
        setUsers(posUsers);
      }
    } catch (error) {
      console.error("Failed to load users:", error);
    } finally {
      setLoadingUsers(false);
    }
  };

  const loadRequests = async () => {
    if (!user?.UserID) return;
    
    try {
      setLoading(true);
      const params: any = {};
      // Backend will automatically filter to pharmacist's own requests
      params.submittedBy = user.UserID;

      const response = await reportRequestService.getReportRequests(params);
      // Backend already filters by user, but keep client-side filter as safety measure
      let filteredData = response.data.filter((req) => {
        const submittedBy = String(req.SubmittedBy || '').trim();
        const userId = String(user.UserID || '').trim();
        return submittedBy === userId;
      });

      setRequests(filteredData);
    } catch (error: any) {
      toast.error(error.message || "Failed to load report requests");
    } finally {
      setLoading(false);
    }
  };

  // Helper function to filter requests by type and filters
  const filterRequests = (
    requests: ReportRequest[],
    type: "low_stock" | "expiring" | "eod_settlement",
    statusFilter: string,
    userFilter: string,
    startDate: string,
    endDate: string
  ) => {
    let filtered = requests.filter((req) => req.ReportType === type);

    // Filter by status
    if (statusFilter !== "all") {
      filtered = filtered.filter((req) => req.Status === statusFilter);
    }

    // Filter by user
    if (userFilter !== "all") {
      filtered = filtered.filter((req) => req.SubmittedBy === userFilter);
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

  // Get unique categories and brands for send filters
  const [lowStockCategories, setLowStockCategories] = useState<string[]>([]);
  const [lowStockBrands, setLowStockBrands] = useState<string[]>([]);
  const [expiringCategories, setExpiringCategories] = useState<string[]>([]);
  const [expiringBrands, setExpiringBrands] = useState<string[]>([]);

  // Load filter options
  const loadSendFilterOptions = async () => {
    try {
      const [lowRows, expRows] = await Promise.all([
        listLowStock(20, 10000, 0),
        listExpiringBatches(6, 3, 10000, 0),
      ]);

      // Low stock categories and brands
      const lowCats = new Set<string>();
      const lowBrandsSet = new Set<string>();
      (Array.isArray(lowRows) ? lowRows : []).forEach((r: any) => {
        if (r.category) lowCats.add(r.category);
        if (r.brand) lowBrandsSet.add(r.brand);
      });
      setLowStockCategories(Array.from(lowCats).sort());
      setLowStockBrands(Array.from(lowBrandsSet).sort());

      // Expiring categories and brands
      const expCats = new Set<string>();
      const expBrandsSet = new Set<string>();
      (Array.isArray(expRows) ? expRows : []).forEach((r: any) => {
        if (r.category) expCats.add(r.category);
        if (r.brand) expBrandsSet.add(r.brand);
      });
      setExpiringCategories(Array.from(expCats).sort());
      setExpiringBrands(Array.from(expBrandsSet).sort());
    } catch (error) {
      console.error("Failed to load filter options:", error);
    }
  };

  const handleOpenSendLowStockModal = () => {
    loadSendFilterOptions();
    setShowSendLowStockModal(true);
  };

  const handleOpenSendExpiringModal = () => {
    loadSendFilterOptions();
    setShowSendExpiringModal(true);
  };

  const handleOpenSendEodModal = () => {
    setShowSendEodModal(true);
  };


  const handleConfirmSendLowStock = async () => {
    try {
      const rows = await listLowStock(20, 10000, 0);
      let filtered = Array.isArray(rows) ? rows : [];

      // Apply filters
      if (sendLowStockFilters.category) {
        filtered = filtered.filter((r: any) => r.category === sendLowStockFilters.category);
      }
      if (sendLowStockFilters.brand) {
        filtered = filtered.filter((r: any) => r.brand === sendLowStockFilters.brand);
      }
      if (sendLowStockFilters.minQty) {
        const min = Number(sendLowStockFilters.minQty);
        if (!isNaN(min)) {
          filtered = filtered.filter((r: any) => (r.qty ?? 0) >= min);
        }
      }
      if (sendLowStockFilters.maxQty) {
        const max = Number(sendLowStockFilters.maxQty);
        if (!isNaN(max)) {
          filtered = filtered.filter((r: any) => (r.qty ?? 0) <= max);
        }
      }

      if (filtered.length === 0) {
        toast.warning("No low stock data found with the selected filters");
        return;
      }

      // Generate preview with filtered data
      generateLowReport(filtered);
      setShowSendLowStockModal(false);
    } catch (error: any) {
      toast.error(error.message || "Failed to generate preview");
    }
  };

  const handleConfirmSendExpiring = async () => {
    try {
      const rows = await listExpiringBatches(6, 3, 10000, 0);
      let filtered = Array.isArray(rows) ? rows.filter((r) => Number(r.daysLeft) >= 0) : [];

      // Apply filters
      if (sendExpiringFilters.category) {
        filtered = filtered.filter((r: any) => r.category === sendExpiringFilters.category);
      }
      if (sendExpiringFilters.brand) {
        filtered = filtered.filter((r: any) => r.brand === sendExpiringFilters.brand);
      }
      if (sendExpiringFilters.expiryLevel !== "all") {
        filtered = filtered.filter((r: any) => r.expiryLevel === sendExpiringFilters.expiryLevel);
      }

      if (filtered.length === 0) {
        toast.warning("No expiring products data found with the selected filters");
        return;
      }

      // Generate preview with filtered data
      generateExpReport(filtered);
      setShowSendExpiringModal(false);
    } catch (error: any) {
      toast.error(error.message || "Failed to generate preview");
    }
  };

  const handleConfirmSendEod = async () => {
    try {
      // Generate the report preview
      await generateEndOfDayReport({
        date: sendEodFilters.date,
        userId: sendEodFilters.userId || undefined,
      });
      setShowSendEodModal(false);
    } catch (error: any) {
      toast.error(error.message || "Failed to generate preview");
    }
  };

  const sendLowStockToAdmin = async () => {
    if (lowStockPreviewData.rows.length === 0) {
      toast.warning("No report data to send.");
      return;
    }
    
    try {
      await reportRequestService.submitReportRequest({
        reportType: "low_stock",
        reportData: lowStockPreviewData.rows,
      });
      toast.success("Low stock report sent to admin successfully!");
      closeLowStockPreview();
      loadRequests();
    } catch (error: any) {
      toast.error(error.message || "Failed to send report to admin");
    }
  };

  const sendExpiringToAdmin = async () => {
    if (expiringPreviewData.rows.length === 0) {
      toast.warning("No report data to send.");
      return;
    }
    
    try {
      await reportRequestService.submitReportRequest({
        reportType: "expiring",
        reportData: expiringPreviewData.rows,
      });
      toast.success("Expiring products report sent to admin successfully!");
      closeExpiringPreview();
      loadRequests();
    } catch (error: any) {
      toast.error(error.message || "Failed to send report to admin");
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

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">My Report Requests</h1>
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
                <button
                  className="px-4 py-2 text-sm border border-blue-600 text-blue-600 hover:bg-blue-50 rounded-md transition-colors flex items-center gap-2"
                  onClick={handleOpenSendEodModal}
                >
                  <Send className="w-4 h-4" />
                  Send to Admin
                </button>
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
                    <th className="px-6 py-4 text-center font-semibold align-middle border-r border-white">Reviewed By</th>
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
                    {request.ReviewedByUser
                      ? `${request.ReviewedByUser.FirstName} ${request.ReviewedByUser.LastName}`
                      : "—"}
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
                <h2 className="text-lg font-bold text-gray-900">Low Stock Requests ({filterRequests(requests, "low_stock", lowStockStatusFilter, lowStockUserFilter, lowStockStartDate, lowStockEndDate).length})</h2>
                <button
                  className="px-4 py-2 text-sm border border-blue-600 text-blue-600 hover:bg-blue-50 rounded-md transition-colors flex items-center gap-2"
                  onClick={handleOpenSendLowStockModal}
                >
                  <Send className="w-4 h-4" />
                  Send to Admin
                </button>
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
                  value={lowStockUserFilter}
                  onChange={(e) => setLowStockUserFilter(e.target.value)}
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
            {filterRequests(requests, "low_stock", lowStockStatusFilter, lowStockUserFilter, lowStockStartDate, lowStockEndDate).length === 0 ? (
              <div className="text-center py-8 text-gray-500">No low stock requests found</div>
      ) : (
            <table className="w-full text-sm">
            <thead className="bg-blue-900 text-white">
              <tr>
                    <th className="px-6 py-4 text-center font-semibold align-middle border-r border-white">Submitted By</th>
                    <th className="px-6 py-4 text-center font-semibold align-middle border-r border-white">Status</th>
                    <th className="px-6 py-4 text-center font-semibold align-middle border-r border-white">Submitted At</th>
                    <th className="px-6 py-4 text-center font-semibold align-middle border-r border-white">Reviewed By</th>
                    <th className="px-6 py-4 text-center font-semibold align-middle">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white">
                  {filterRequests(requests, "low_stock", lowStockStatusFilter, lowStockUserFilter, lowStockStartDate, lowStockEndDate).map((request) => (
                    <tr key={request.RequestID} className="hover:bg-gray-50 border-b border-gray-200">
                      <td className="px-6 py-4 text-gray-700 align-middle text-center border-r border-gray-200">
                        {request.SubmittedByUser
                          ? `${request.SubmittedByUser.FirstName} ${request.SubmittedByUser.LastName}`
                          : "Unknown"}
                      </td>
                      <td className="px-6 py-4 align-middle text-center border-r border-gray-200">{getStatusBadge(request.Status)}</td>
                      <td className="px-6 py-4 text-gray-700 align-middle text-center border-r border-gray-200">{formatDate(request.SubmittedAt)}</td>
                      <td className="px-6 py-4 text-gray-700 align-middle text-center border-r border-gray-200">
                        {request.ReviewedByUser
                          ? `${request.ReviewedByUser.FirstName} ${request.ReviewedByUser.LastName}`
                          : "—"}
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
                <h2 className="text-lg font-bold text-gray-900">Expiring Products Requests ({filterRequests(requests, "expiring", expiringStatusFilter, expiringUserFilter, expiringStartDate, expiringEndDate).length})</h2>
                <button
                  className="px-4 py-2 text-sm border border-blue-600 text-blue-600 hover:bg-blue-50 rounded-md transition-colors flex items-center gap-2"
                  onClick={handleOpenSendExpiringModal}
                >
                  <Send className="w-4 h-4" />
                  Send to Admin
                </button>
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
                  value={expiringUserFilter}
                  onChange={(e) => setExpiringUserFilter(e.target.value)}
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
            {filterRequests(requests, "expiring", expiringStatusFilter, expiringUserFilter, expiringStartDate, expiringEndDate).length === 0 ? (
              <div className="text-center py-8 text-gray-500">No expiring products requests found</div>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-blue-900 text-white">
                  <tr>
                    <th className="px-6 py-4 text-center font-semibold align-middle border-r border-white">Submitted By</th>
                    <th className="px-6 py-4 text-center font-semibold align-middle border-r border-white">Status</th>
                    <th className="px-6 py-4 text-center font-semibold align-middle border-r border-white">Submitted At</th>
                    <th className="px-6 py-4 text-center font-semibold align-middle border-r border-white">Reviewed By</th>
                    <th className="px-6 py-4 text-center font-semibold align-middle">Actions</th>
                  </tr>
                </thead>
                <tbody className="bg-white">
                  {filterRequests(requests, "expiring", expiringStatusFilter, expiringUserFilter, expiringStartDate, expiringEndDate).map((request) => (
                    <tr key={request.RequestID} className="hover:bg-gray-50 border-b border-gray-200">
                      <td className="px-6 py-4 text-gray-700 align-middle text-center border-r border-gray-200">
                    {request.SubmittedByUser
                      ? `${request.SubmittedByUser.FirstName} ${request.SubmittedByUser.LastName}`
                      : "Unknown"}
                  </td>
                      <td className="px-6 py-4 align-middle text-center border-r border-gray-200">{getStatusBadge(request.Status)}</td>
                      <td className="px-6 py-4 text-gray-700 align-middle text-center border-r border-gray-200">{formatDate(request.SubmittedAt)}</td>
                      <td className="px-6 py-4 text-gray-700 align-middle text-center border-r border-gray-200">
                        {request.ReviewedByUser
                          ? `${request.ReviewedByUser.FirstName} ${request.ReviewedByUser.LastName}`
                          : "—"}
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

      {/* View Modal */}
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
                  {selectedRequest.ReviewedBy && (
                    <>
                      <div>
                        <label className="text-sm font-medium text-gray-700">
                          Reviewed By
                        </label>
                        <p className="text-gray-900">
                          {selectedRequest.ReviewedByUser
                            ? `${selectedRequest.ReviewedByUser.FirstName} ${selectedRequest.ReviewedByUser.LastName}`
                            : "Unknown"}
                        </p>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-gray-700">
                          Reviewed At
                        </label>
                        <p className="text-gray-900">
                          {selectedRequest.ReviewedAt
                            ? formatDate(selectedRequest.ReviewedAt)
                            : "—"}
                        </p>
                      </div>
                    </>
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
          </div>
        </div>
      )}

      {/* Send Low Stock Filter & Confirmation Modals */}
      {showSendLowStockModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-lg w-full max-w-md">
            <div className="px-6 py-4 border-b flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-900">Filter Low Stock Report</h2>
              <button onClick={() => setShowSendLowStockModal(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-6 py-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
                <select
                  value={sendLowStockFilters.category}
                  onChange={(e) => setSendLowStockFilters({ ...sendLowStockFilters, category: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                >
                  <option value="">All Categories</option>
                  {lowStockCategories.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Brand</label>
                <select
                  value={sendLowStockFilters.brand}
                  onChange={(e) => setSendLowStockFilters({ ...sendLowStockFilters, brand: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                >
                  <option value="">All Brands</option>
                  {lowStockBrands.map(brand => (
                    <option key={brand} value={brand}>{brand}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Min Quantity</label>
                <input
                  type="number"
                  value={sendLowStockFilters.minQty}
                  onChange={(e) => setSendLowStockFilters({ ...sendLowStockFilters, minQty: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                  min="0"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Max Quantity</label>
                <input
                  type="number"
                  value={sendLowStockFilters.maxQty}
                  onChange={(e) => setSendLowStockFilters({ ...sendLowStockFilters, maxQty: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                  min="0"
                />
              </div>
            </div>
            <div className="px-6 py-4 border-t flex justify-end gap-3">
              <button
                onClick={() => setShowSendLowStockModal(false)}
                className="px-4 py-2 border border-gray-300 text-gray-700 hover:bg-gray-50 rounded-md transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmSendLowStock}
                className="px-4 py-2 bg-blue-600 text-white hover:bg-blue-700 rounded-md transition-colors"
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      )}


      {/* Send Expiring Filter & Confirmation Modals */}
      {showSendExpiringModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-lg w-full max-w-md">
            <div className="px-6 py-4 border-b flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-900">Filter Expiring Products Report</h2>
              <button onClick={() => setShowSendExpiringModal(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-6 py-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
                <select
                  value={sendExpiringFilters.category}
                  onChange={(e) => setSendExpiringFilters({ ...sendExpiringFilters, category: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                >
                  <option value="">All Categories</option>
                  {expiringCategories.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Brand</label>
                <select
                  value={sendExpiringFilters.brand}
                  onChange={(e) => setSendExpiringFilters({ ...sendExpiringFilters, brand: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                >
                  <option value="">All Brands</option>
                  {expiringBrands.map(brand => (
                    <option key={brand} value={brand}>{brand}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Expiry Level</label>
                <select
                  value={sendExpiringFilters.expiryLevel}
                  onChange={(e) => setSendExpiringFilters({ ...sendExpiringFilters, expiryLevel: e.target.value as "all" | "danger" | "warn" })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                >
                  <option value="all">All Levels</option>
                  <option value="danger">Danger (≤3 months)</option>
                  <option value="warn">Warning (≤6 months)</option>
                </select>
              </div>
            </div>
            <div className="px-6 py-4 border-t flex justify-end gap-3">
              <button
                onClick={() => setShowSendExpiringModal(false)}
                className="px-4 py-2 border border-gray-300 text-gray-700 hover:bg-gray-50 rounded-md transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmSendExpiring}
                className="px-4 py-2 bg-blue-600 text-white hover:bg-blue-700 rounded-md transition-colors"
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      )}


      {/* Send EOD Filter & Confirmation Modals */}
      {showSendEodModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-lg w-full max-w-md">
            <div className="px-6 py-4 border-b flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-900">Filter EOD Settlement Report</h2>
              <button onClick={() => setShowSendEodModal(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-6 py-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Date</label>
                <input
                  type="date"
                  value={sendEodFilters.date}
                  onChange={(e) => setSendEodFilters({ ...sendEodFilters, date: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">User (Optional)</label>
                <select
                  value={sendEodFilters.userId}
                  onChange={(e) => setSendEodFilters({ ...sendEodFilters, userId: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                  disabled={loadingUsers}
                >
                  <option value="">All Users</option>
                  {users.map((user) => (
                    <option key={user.UserID} value={user.UserID}>
                      {user.FirstName} {user.LastName}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="px-6 py-4 border-t flex justify-end gap-3">
              <button
                onClick={() => setShowSendEodModal(false)}
                className="px-4 py-2 border border-gray-300 text-gray-700 hover:bg-gray-50 rounded-md transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmSendEod}
                className="px-4 py-2 bg-blue-600 text-white hover:bg-blue-700 rounded-md transition-colors"
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      )}


      {/* End of Day Settlement Modal */}
      <EndOfDaySettlementModal
        isOpen={endOfDayModalOpen}
        onClose={closeEndOfDayModal}
        onGenerate={generateEndOfDayReport}
      />

      {/* End of Day Settlement Preview Modal */}
      <EndOfDayPreviewModal
        isOpen={endOfDayPreviewData.isOpen}
        onClose={closeEndOfDayPreview}
        onDownload={downloadEndOfDayReportOnly}
        onSendToAdmin={sendEndOfDayToAdmin}
        data={endOfDayPreviewData.rows}
        filename={endOfDayPreviewData.filename}
        loading={loadingEndOfDayPreview}
      />

      {/* Low Stock Preview Modal */}
      <ReportPreviewModalWithActions
        isOpen={lowStockPreviewData.isOpen}
        onClose={closeLowStockPreview}
        onDownload={downloadLowReportOnly}
        onSendToAdmin={sendLowStockToAdmin}
        data={lowStockPreviewData.rows}
        filename={lowStockPreviewData.filename}
        title="Low Stock Report Preview"
        reportType="lowStock"
      />

      {/* Expiring Products Preview Modal */}
      <ReportPreviewModalWithActions
        isOpen={expiringPreviewData.isOpen}
        onClose={closeExpiringPreview}
        onDownload={downloadExpReportOnly}
        onSendToAdmin={sendExpiringToAdmin}
        data={expiringPreviewData.rows}
        filename={expiringPreviewData.filename}
        title="Expiring Products Report Preview"
        reportType="expiring"
      />
    </div>
  );
};

// End of Day Settlement Modal Component
function EndOfDaySettlementModal({
  isOpen,
  onClose,
  onGenerate,
}: {
  isOpen: boolean;
  onClose: () => void;
  onGenerate: (params: { date: string; userId?: string }) => void;
}) {
  const [selectedDate, setSelectedDate] = useState<string>(
    new Date().toISOString().split("T")[0]
  );
  const [userFilter, setUserFilter] = useState<"all" | "specific">("all");
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [users, setUsers] = useState<UserResponse[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);

  useEffect(() => {
    if (isOpen && userFilter === "specific") {
      loadUsers();
    }
  }, [isOpen, userFilter]);

  const loadUsers = async () => {
    setLoadingUsers(true);
    try {
      const response = await userService.getUsers({
        limit: 1000,
        page: 1,
      });
      if (response.success && response.data) {
        // Filter to only Pharmacist and Clerk roles
        const posUsers = response.data.users.filter(
          (u) => u.Roles === "Pharmacist" || u.Roles === "Clerk"
        );
        setUsers(posUsers);
      }
    } catch (error) {
      console.error("Failed to load users:", error);
      toast.error("Failed to load users");
    } finally {
      setLoadingUsers(false);
    }
  };

  if (!isOpen) return null;

  const handleGenerate = () => {
    if (!selectedDate) {
      toast.warning("Please select a date");
      return;
    }
    if (userFilter === "specific" && !selectedUserId) {
      toast.warning("Please select a user");
      return;
    }
    onGenerate({
      date: selectedDate,
      userId: userFilter === "specific" ? selectedUserId : undefined,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-lg w-full max-w-md">
        <div className="px-6 py-4 border-b flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">
            Generate End of Day Settlement
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <X className="w-6 h-6" />
          </button>
        </div>
        <div className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Select Date <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              max={new Date().toISOString().split("T")[0]}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Filter by User
            </label>
            <div className="space-y-2">
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="userFilter"
                  value="all"
                  checked={userFilter === "all"}
                  onChange={() => setUserFilter("all")}
                  className="text-green-600 focus:ring-green-500"
                />
                <span>All Users</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="userFilter"
                  value="specific"
                  checked={userFilter === "specific"}
                  onChange={() => setUserFilter("specific")}
                  className="text-green-600 focus:ring-green-500"
                />
                <span>Specific User</span>
              </label>
            </div>
          </div>

          {userFilter === "specific" && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Select User <span className="text-red-500">*</span>
              </label>
              {loadingUsers ? (
                <div className="text-sm text-gray-500">Loading users...</div>
              ) : (
                <select
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                  value={selectedUserId}
                  onChange={(e) => setSelectedUserId(e.target.value)}
                >
                  <option value="">-- Select a user --</option>
                  {users.map((user) => (
                    <option key={user.UserID} value={user.UserID}>
                      {user.FirstName} {user.LastName} ({user.Roles})
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          <div className="flex justify-end gap-3 pt-4">
            <button
              className="px-4 py-2 border border-gray-300 text-gray-700 hover:bg-gray-50 rounded-md transition-colors"
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              className="px-4 py-2 bg-green-600 text-white hover:bg-green-700 rounded-md transition-colors"
              onClick={handleGenerate}
            >
              Generate Settlement
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// End of Day Preview Modal Component
function EndOfDayPreviewModal({
  isOpen,
  onClose,
  onDownload,
  onSendToAdmin,
  data,
  filename: _filename,
  loading,
}: {
  isOpen: boolean;
  onClose: () => void;
  onDownload: () => void;
  onSendToAdmin: () => void;
  data: any[];
  filename: string;
  loading: boolean;
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-lg w-full max-w-6xl max-h-[95vh] flex flex-col">
        <div className="px-6 py-4 border-b flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">
            End of Day Settlement Preview
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <X className="w-6 h-6" />
          </button>
        </div>
        <div className="flex-1 overflow-auto p-6">
          {loading ? (
            <div className="text-center py-8 text-gray-500">Loading...</div>
          ) : data.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              No data available
            </div>
          ) : (
            <EndOfDayReportDataDisplay data={data} />
          )}
        </div>
        <div className="px-6 py-4 border-t bg-gray-50 flex justify-end gap-3">
          <button
            className="px-4 py-2 border border-gray-300 text-gray-700 hover:bg-gray-50 rounded-md transition-colors"
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            className="px-4 py-2 border border-green-600 text-green-600 hover:bg-green-50 rounded-md transition-colors flex items-center gap-2"
            onClick={onDownload}
            disabled={loading}
          >
            <Download className="w-4 h-4" />
            Download Report
          </button>
          <button
            className="px-4 py-2 bg-blue-600 text-white hover:bg-blue-700 rounded-md transition-colors flex items-center gap-2"
            onClick={onSendToAdmin}
            disabled={loading}
          >
            <Send className="w-4 h-4" />
            Send to Admin
          </button>
        </div>
      </div>
    </div>
  );
}

// Component to display End of Day Settlement data in sections
function EndOfDayReportDataDisplay({ data }: { data: any[] }) {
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

// Report Preview Modal with Send and Download Actions
function ReportPreviewModalWithActions({
  isOpen,
  onClose,
  onDownload,
  onSendToAdmin,
  data,
  filename,
  title,
  reportType,
}: {
  isOpen: boolean;
  onClose: () => void;
  onDownload: () => void;
  onSendToAdmin: () => void;
  data: any[];
  filename: string;
  title: string;
  reportType?: "lowStock" | "expiring";
}) {
  if (!isOpen) return null;

  const headers = data.length > 0 ? Object.keys(data[0]) : [];
  const previewRows = data.slice(0, 50);
  const hasMore = data.length > 50;

  return (
    <div className="fixed inset-0 flex items-center justify-center z-[1000] bg-black/50 p-4">
      <div className="bg-white rounded-lg shadow-2xl w-full h-[95vh] flex flex-col">
        <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center flex-shrink-0">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
            <p className="text-sm text-gray-500 mt-1">
              {filename} ({data.length} rows)
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>
        
        <div className="flex-1 overflow-auto p-6 min-h-0">
          {data.length === 0 ? (
            <div className="flex items-center justify-center h-64">
              <div className="text-gray-500">No data to preview</div>
            </div>
          ) : (
            <div className="preview-scroll-container overflow-x-auto overflow-y-auto h-full">
              <table className="w-full text-sm min-w-full">
                <thead className="bg-gray-50 sticky top-0 z-10">
                  <tr>
                    {headers.map((header) => (
                      <th 
                        key={header} 
                        className="px-4 py-2 font-semibold text-gray-700 whitespace-nowrap text-center"
                      >
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {previewRows.map((row, idx) => {
                    // Determine row background color based on report type and status
                    let rowBgClass = "";
                    if (reportType === "lowStock" && row["Qty"] !== undefined) {
                      const qty = Number(row["Qty"]);
                      if (qty < 5) {
                        rowBgClass = "bg-red-50 hover:bg-red-100";
                      } else if (qty < 10) {
                        rowBgClass = "bg-yellow-50 hover:bg-yellow-100";
                      } else if (qty < 20) {
                        rowBgClass = "bg-green-50 hover:bg-green-100";
                      }
                    } else if (reportType === "expiring" && row["Level"] !== undefined) {
                      const level = String(row["Level"]).toLowerCase();
                      if (level === "danger") {
                        rowBgClass = "bg-red-50 hover:bg-red-100";
                      } else if (level === "warn") {
                        rowBgClass = "bg-yellow-50 hover:bg-yellow-100";
                      }
                    }
                    
                    return (
                      <tr key={idx} className={rowBgClass || "hover:bg-gray-50"}>
                        {headers.map((header) => {
                          const cellValue = row[header] !== null && row[header] !== undefined
                            ? String(row[header])
                            : "";
                          
                          return (
                            <td 
                              key={header} 
                              className="px-4 py-2 border-b border-gray-200 whitespace-nowrap text-center"
                            >
                              {cellValue}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {hasMore && (
                <div className="mt-4 text-center text-sm text-gray-500">
                  Showing first 50 of {data.length} rows. Full data will be included in download.
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-gray-200 flex justify-end gap-3 flex-shrink-0">
          <button
            className="px-4 py-2 border border-gray-300 text-gray-700 hover:bg-gray-50 rounded-md transition-colors"
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            className="px-4 py-2 border border-green-600 text-green-600 hover:bg-green-50 rounded-md transition-colors flex items-center gap-2"
            onClick={onDownload}
            disabled={data.length === 0}
          >
            <Download className="w-4 h-4" />
            Download Report
          </button>
          <button
            className="px-4 py-2 bg-blue-600 text-white hover:bg-blue-700 rounded-md transition-colors flex items-center gap-2"
            onClick={onSendToAdmin}
            disabled={data.length === 0}
          >
            <Send className="w-4 h-4" />
            Send to Admin
          </button>
        </div>
      </div>
    </div>
  );
}

export default PharmacistRequests;

