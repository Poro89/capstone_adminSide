import { useState, useMemo, useEffect } from "react";
import { useDashboard } from "../../hooks/dashboard_hooks";
import { ArrowLeft, Search } from "lucide-react";
import { toast } from "react-toastify";
import { useLocation } from "react-router-dom";

const PharmacistInventory = () => {
  const location = useLocation();
  const {
    lowCount,
    expiringTotal,
    lowRows,
    expRows,
    loadingLow,
    loadingExp,
    openLowModal,
    openExpModal,
    open,
    setOpen,
  } = useDashboard({ preloadLists: true });

  // Pagination states
  const [lowCurrentPage, setLowCurrentPage] = useState(1);
  const [expCurrentPage, setExpCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Filter states for Expiring Products
  const [expSearchTerm, setExpSearchTerm] = useState("");
  const [expCategory, setExpCategory] = useState("");
  const [expStartDate, setExpStartDate] = useState("");
  const [expEndDate, setExpEndDate] = useState("");
  const [expExpiryLevel, setExpExpiryLevel] = useState<
    "all" | "danger" | "warn"
  >("all");

  // Filter states for Low Stock
  const [lowSearchTerm, setLowSearchTerm] = useState("");
  const [lowCategory, setLowCategory] = useState("");
  const [lowStartDate, setLowStartDate] = useState("");
  const [lowEndDate, setLowEndDate] = useState("");
  const [lowMinQty, setLowMinQty] = useState("");
  const [lowMaxQty, setLowMaxQty] = useState("");

  // Get unique categories and brands for filters
  const expCategories = useMemo(() => {
    const cats = new Set<string>();
    (Array.isArray(expRows) ? expRows : []).forEach((r) => {
      if (r.category) cats.add(r.category);
    });
    return Array.from(cats).sort();
  }, [expRows]);

  const lowCategories = useMemo(() => {
    const cats = new Set<string>();
    (Array.isArray(lowRows) ? lowRows : []).forEach((r) => {
      if (r.category) cats.add(r.category);
    });
    return Array.from(cats).sort();
  }, [lowRows]);

  // Filter expiring rows
  const filteredExpRows = useMemo(() => {
    let filtered = Array.isArray(expRows) ? expRows : [];

    if (expSearchTerm) {
      const term = expSearchTerm.toLowerCase();
      filtered = filtered.filter(r => 
        r.productName.toLowerCase().includes(term) ||
        r.category.toLowerCase().includes(term)
      );
    }

    if (expCategory) {
      filtered = filtered.filter((r) => r.category === expCategory);
    }

    // Filter by expiry date range
    if (expStartDate || expEndDate) {
      filtered = filtered.filter((r) => {
        if (!r.expiryDate) return false;
        const expiryDate = new Date(r.expiryDate);
        if (expStartDate && expEndDate) {
          const start = new Date(expStartDate);
          start.setHours(0, 0, 0, 0);
          const end = new Date(expEndDate);
          end.setHours(23, 59, 59, 999);
          return expiryDate >= start && expiryDate <= end;
        } else if (expStartDate) {
          const start = new Date(expStartDate);
          start.setHours(0, 0, 0, 0);
          return expiryDate >= start;
        } else if (expEndDate) {
          const end = new Date(expEndDate);
          end.setHours(23, 59, 59, 999);
          return expiryDate <= end;
        }
        return true;
      });
    }

    if (expExpiryLevel !== "all") {
      filtered = filtered.filter((r) => r.expiryLevel === expExpiryLevel);
    }

    return filtered;
  }, [expRows, expSearchTerm, expCategory, expStartDate, expEndDate, expExpiryLevel]);

  // Pagination for expiring products
  const expTotalPages = Math.ceil(filteredExpRows.length / itemsPerPage);
  const expStartIndex = (expCurrentPage - 1) * itemsPerPage;
  const expEndIndex = expStartIndex + itemsPerPage;
  const expPaginatedRows = filteredExpRows.slice(expStartIndex, expEndIndex);

  // Reset page when filters change
  useMemo(() => {
    setExpCurrentPage(1);
  }, [expSearchTerm, expCategory, expStartDate, expEndDate, expExpiryLevel]);

  // Filter low stock rows
  const filteredLowRows = useMemo(() => {
    let filtered = Array.isArray(lowRows) ? lowRows : [];

    // Apply category filter first (if specified)
    if (lowCategory) {
      filtered = filtered.filter((r) => r.category === lowCategory);
    }

    // Then apply search term filter (only search in product name, not category)
    if (lowSearchTerm) {
      const term = lowSearchTerm.toLowerCase();
      filtered = filtered.filter(r => 
        r.name.toLowerCase().includes(term)
      );
    }

    // Filter by expiry date range
    if (lowStartDate || lowEndDate) {
      filtered = filtered.filter((r) => {
        if (!r.expiry) return false; // Skip items without expiry date
        const expiryDate = new Date(r.expiry);
        if (lowStartDate && lowEndDate) {
          const start = new Date(lowStartDate);
          start.setHours(0, 0, 0, 0);
          const end = new Date(lowEndDate);
          end.setHours(23, 59, 59, 999);
          return expiryDate >= start && expiryDate <= end;
        } else if (lowStartDate) {
          const start = new Date(lowStartDate);
          start.setHours(0, 0, 0, 0);
          return expiryDate >= start;
        } else if (lowEndDate) {
          const end = new Date(lowEndDate);
          end.setHours(23, 59, 59, 999);
          return expiryDate <= end;
        }
        return true;
      });
    }

    if (lowMinQty) {
      const min = Number(lowMinQty);
      if (!isNaN(min)) {
        filtered = filtered.filter((r) => (r.qty ?? 0) >= min);
      }
    }

    if (lowMaxQty) {
      const max = Number(lowMaxQty);
      if (!isNaN(max)) {
        filtered = filtered.filter((r) => (r.qty ?? 0) <= max);
      }
    }

    // Sort by quantity in ascending order (lowest to highest - highest danger to lowest danger)
    filtered.sort((a, b) => {
      const qtyA = a.qty ?? 0;
      const qtyB = b.qty ?? 0;
      return qtyA - qtyB;
    });

    return filtered;
  }, [lowRows, lowSearchTerm, lowCategory, lowStartDate, lowEndDate, lowMinQty, lowMaxQty]);

  // Pagination for low stock
  const lowTotalPages = Math.ceil(filteredLowRows.length / itemsPerPage);
  const lowStartIndex = (lowCurrentPage - 1) * itemsPerPage;
  const lowEndIndex = lowStartIndex + itemsPerPage;
  const lowPaginatedRows = filteredLowRows.slice(lowStartIndex, lowEndIndex);

  // Reset page when filters change
  useMemo(() => {
    if (lowSearchTerm || lowCategory || lowStartDate || lowEndDate || lowMinQty || lowMaxQty) {
      setLowCurrentPage(1);
    }
  }, [lowSearchTerm, lowCategory, lowStartDate, lowEndDate, lowMinQty, lowMaxQty]);

  // 🧩 Handlers
  const handleOpenLow = async () => {
    await openLowModal();
  };

  const handleOpenExp = async () => {
    await openExpModal();
  };

  const handleClose = () => setOpen(null);

  // Scroll to section based on hash
  useEffect(() => {
    if (location.hash) {
      const elementId = location.hash.substring(1); // Remove the # symbol
      const element = document.getElementById(elementId);
      if (element) {
        setTimeout(() => {
          element.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 100);
      }
    }
  }, [location.hash]);

  const handleGenerateReport = async () => {
    if (open === "low") {
      // Generate report data and download directly
      const rowsToUse = filteredLowRows;
      const baseRow = (r: any) => ({
        Product: r.name,
        Category: r.category,
        Brand: r.brand,
        Price: `₱${Number(r.price ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        Expiry: r.expiry ?? "",
        Qty: r.qty,
      });
      const rows = rowsToUse.map((r) => baseRow(r));
      const filename = `low_on_stock_${new Date().toISOString().split("T")[0]}.csv`;
      
      // Download directly
      if (rows.length > 0) {
        const csv = [
          Object.keys(rows[0]).map(h => `"${h.replace(/"/g, '""')}"`).join(","),
          ...rows.map((r: any) => 
            Object.keys(rows[0]).map((h) => {
              const value = r[h];
              if (value === null || value === undefined || value === "") return "";
              const stringValue = String(value);
              if (stringValue.includes(",") || stringValue.includes('"') || stringValue.includes("\n")) {
                return `"${stringValue.replace(/"/g, '""')}"`;
              }
              return stringValue;
            }).join(",")
          ),
        ].join("\n");
        
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = filename;
        a.click();
        toast.success("Report downloaded successfully!");
      } else {
        toast.warning("No data to download");
      }
    }
    if (open === "exp") {
      // Generate report data and download directly
      const rowsToUse = filteredExpRows;
      const validRows = rowsToUse.filter((r) => Number(r.daysLeft) >= 0);
      const baseRow = (r: any) => ({
        Product: r.productName,
        Category: r.category,
        Brand: r.brand,
        Expiry: r.expiryDate,
        "Days Left": r.daysLeft,
        Qty: r.qty,
        Level: r.expiryLevel,
      });
      const rows = validRows.map((r) => baseRow(r));
      const filename = `expiring_batches_${new Date().toISOString().split("T")[0]}.csv`;

      // Download directly
      if (rows.length > 0) {
        const csv = [
          Object.keys(rows[0]).map(h => `"${h.replace(/"/g, '""')}"`).join(","),
          ...rows.map((r: any) => 
            Object.keys(rows[0]).map((h) => {
              const value = r[h];
              if (value === null || value === undefined || value === "") return "";
              const stringValue = String(value);
              if (stringValue.includes(",") || stringValue.includes('"') || stringValue.includes("\n")) {
                return `"${stringValue.replace(/"/g, '""')}"`;
              }
              return stringValue;
            }).join(",")
          ),
        ].join("\n");
        
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = filename;
        a.click();
        toast.success("Report downloaded successfully!");
      } else {
        toast.warning("No data to download");
      }
    }
  };

  return (
    <div className="p-6 space-y-8">
      <h1 className="text-3xl font-bold text-blue-900">Product Status</h1>
      
      {/* ========================= */}
      {/* Low on Stock Section */}
      {/* ========================= */}
      <div id="low-stock" className="bg-white rounded-lg shadow border h-auto">
        <div className="px-6 py-4 border-b flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h3 className="text-lg font-semibold text-gray-900">
            Low on Stock (≤ 20)
            </h3>
            {typeof lowCount === "number" && (
              <span className="inline-flex items-center justify-center px-3 py-1 rounded-full text-sm font-semibold bg-red-700 text-white border border-red-800">
                {lowCount}
              </span>
            )}
            {filteredLowRows.length !== lowRows.length && (
              <span className="inline-flex items-center justify-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700 border border-blue-200">
                {filteredLowRows.length} filtered
              </span>
            )}
            <div className="flex items-center gap-2 text-sm ml-2">
              <div className="flex items-center gap-1.5 px-2 py-1 bg-red-50 border border-red-200 rounded-md">
                <span className="inline-block w-4 h-4 rounded-full bg-red-500 shadow-sm border-2 border-red-600" />
                <span className="font-medium text-red-900 text-xs">&lt; 5</span>
              </div>
              <div className="flex items-center gap-1.5 px-2 py-1 bg-yellow-50 border border-yellow-200 rounded-md">
                <span className="inline-block w-4 h-4 rounded-full bg-yellow-400 shadow-sm border-2 border-yellow-500" />
                <span className="font-medium text-yellow-900 text-xs">5-9</span>
              </div>
              <div className="flex items-center gap-1.5 px-2 py-1 bg-green-50 border border-green-200 rounded-md">
                <span className="inline-block w-4 h-4 rounded-full bg-green-500 shadow-sm border-2 border-green-600" />
                <span className="font-medium text-green-900 text-xs">10-19</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
          <button
              className="px-4 py-2 text-sm border border-blue-600 text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
            onClick={handleOpenLow}
          >
              Generate Report
            </button>
          </div>
        </div>

        {/* Filters for Low Stock */}
        <div className="px-6 py-4 border-b bg-gray-50">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <input
                type="text"
                placeholder="Search products..."
                value={lowSearchTerm}
                onChange={(e) => setLowSearchTerm(e.target.value)}
                className="pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 w-full text-sm"
              />
            </div>
            {/* Category */}
            <select
              value={lowCategory}
              onChange={(e) => setLowCategory(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
            >
              <option value="">All Categories</option>
              {lowCategories.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
            {/* Date Range - Compact */}
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={lowStartDate}
                onChange={(e) => setLowStartDate(e.target.value)}
                className="px-2 py-1.5 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs w-full"
                placeholder="Start"
              />
              <span className="text-gray-500 text-xs">to</span>
              <input
                type="date"
                value={lowEndDate}
                onChange={(e) => setLowEndDate(e.target.value)}
                className="px-2 py-1.5 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs w-full"
                placeholder="End"
              />
              {(lowStartDate || lowEndDate) && (
                <button
                  onClick={() => {
                    setLowStartDate("");
                    setLowEndDate("");
                  }}
                  className="px-2 py-1 text-xs text-gray-600 hover:text-gray-800 underline whitespace-nowrap"
                >
                  Clear
          </button>
              )}
            </div>
            {/* Min Quantity */}
            <input
              type="number"
              placeholder="Min Qty"
              value={lowMinQty}
              onChange={(e) => setLowMinQty(e.target.value)}
              min="0"
              className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
            />
            {/* Max Quantity */}
            <input
              type="number"
              placeholder="Max Qty"
              value={lowMaxQty}
              onChange={(e) => setLowMaxQty(e.target.value)}
              min="0"
              className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
            />
          </div>
        </div>

        <div className="p-6 overflow-auto max-h-[80vh]">
          <table className="w-full text-sm">
            <thead className="bg-blue-900 text-white">
              <tr>
                <th className="px-4 py-4 text-center font-semibold border-r border-white">Image</th>
                <th className="px-6 py-4 text-center font-semibold border-r border-white">Product</th>
                <th className="px-6 py-4 text-center font-semibold border-r border-white">Category</th>
                <th className="px-6 py-4 text-center font-semibold border-r border-white">Brand</th>
                <th className="px-6 py-4 text-center font-semibold border-r border-white">Expiry</th>
                <th className="px-6 py-4 text-center font-semibold">Qty</th>
              </tr>
            </thead>
            <tbody className=" bg-gray-100">
              {loadingLow ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-8 text-center text-gray-500"
                  >
                    Loading…
                  </td>
                </tr>
              ) : filteredLowRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-8 text-center text-gray-500"
                  >
                    {lowSearchTerm || lowCategory || lowStartDate || lowEndDate || lowMinQty || lowMaxQty
                      ? "No items match the filters" 
                      : "No low stock"}
                  </td>
                </tr>
              ) : (
                lowPaginatedRows.map((r, _index) => {
                  // Determine row background color based on quantity
                  const qty = r.qty ?? 0;
                  let rowBgClass = "";
                  if (qty < 5) {
                    rowBgClass = "bg-red-50 hover:bg-red-100";
                  } else if (qty < 10) {
                    rowBgClass = "bg-yellow-50 hover:bg-yellow-100";
                  } else if (qty < 20) {
                    rowBgClass = "bg-green-50 hover:bg-green-100";
                  }
                  
                  // Determine quantity badge color
                  let qtyBadgeClass = "";
                  if (qty < 5) {
                    qtyBadgeClass = "bg-red-100 text-red-800";
                  } else if (qty < 10) {
                    qtyBadgeClass = "bg-yellow-100 text-yellow-800";
                  } else if (qty < 20) {
                    qtyBadgeClass = "bg-green-100 text-green-800";
                  }
                  
                  return (
                  <tr
                    key={r.productItemId || `${r.productId}-${r.expiry || ''}-${_index}`}
                      className={rowBgClass || "hover:bg-gray-100"}
                  >
                      <td className="px-4 py-4 text-center border border-white">
                        {r.image && (
                          <div className="flex items-center justify-center">
                          <img
                            src={r.image}
                            alt={r.name}
                              className="w-10 h-10 object-cover rounded"
                          />
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4 text-gray-700 text-center border border-white">
                        {r.name}
                    </td>
                    <td className="px-6 py-4 text-gray-700 text-center border border-white">{r.category}</td>
                    <td className="px-6 py-4 text-gray-700 text-center border border-white">{r.brand}</td>
                    <td className="px-6 py-4 text-gray-700 text-center border border-white">
                      {r.expiry ?? "—"}
                    </td>
                    <td className="px-6 py-4 text-center border border-white">
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-medium ${
                            qtyBadgeClass || "bg-gray-100 text-gray-800"
                        }`}
                      >
                          {r.qty ?? 0}
                      </span>
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
          
          {/* Pagination for Low Stock */}
          {filteredLowRows.length > itemsPerPage && (
            <div className="px-6 py-4 border-t flex items-center justify-between">
              <div className="text-sm text-gray-600">
                Showing {lowStartIndex + 1} to {Math.min(lowEndIndex, filteredLowRows.length)} of {filteredLowRows.length} items
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setLowCurrentPage(prev => Math.max(1, prev - 1))}
                  disabled={lowCurrentPage === 1}
                  className="px-3 py-1 text-sm border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Previous
                </button>
                <span className="px-3 py-1 text-sm text-gray-700">
                  Page {lowCurrentPage} of {lowTotalPages}
                </span>
                <button
                  onClick={() => setLowCurrentPage(prev => Math.min(lowTotalPages, prev + 1))}
                  disabled={lowCurrentPage === lowTotalPages}
                  className="px-3 py-1 text-sm border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ========================= */}
      {/* Expiring Products Section */}
      {/* ========================= */}
      <div id="expiring" className="bg-white rounded-lg shadow border h-auto">
        <div className="px-6 py-4 border-b flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-3">
          <h3 className="text-lg font-semibold text-gray-900">
              Expiring Products
          </h3>
              {typeof expiringTotal === "number" && (
                <span className="inline-flex items-center justify-center px-3 py-1 rounded-full text-sm font-semibold bg-orange-100 text-orange-800 border border-orange-200">
                  {expiringTotal}
                </span>
              )}
              {filteredExpRows.length !== expRows.length && (
                <span className="inline-flex items-center justify-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700 border border-blue-200">
                  {filteredExpRows.length} filtered
                </span>
              )}
            </div>
            <div className="flex items-center gap-4 text-sm">
              <div className="flex items-center gap-2 px-3 py-1.5 bg-yellow-50 border border-yellow-200 rounded-lg">
                <span className="inline-block w-5 h-5 rounded-full bg-yellow-400 shadow-sm border-2 border-yellow-500" />
                <span className="font-medium text-yellow-900">6 months</span>
              </div>
              <div className="flex items-center gap-2 px-3 py-1.5 bg-red-50 border border-red-200 rounded-lg">
                <span className="inline-block w-5 h-5 rounded-full bg-red-500 shadow-sm border-2 border-red-600" />
                <span className="font-medium text-red-900">3 months</span>
              </div>
            </div>
          </div>
          <button
            className="px-4 py-2 text-sm border border-blue-600 text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
            onClick={handleOpenExp}
          >
            Generate Report
          </button>
        </div>

        {/* Filters for Expiring Products */}
        <div className="px-6 py-4 border-b bg-gray-50">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <input
                type="text"
                placeholder="Search products..."
                value={expSearchTerm}
                onChange={(e) => setExpSearchTerm(e.target.value)}
                className="pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 w-full text-sm"
              />
            </div>
            {/* Category */}
            <select
              value={expCategory}
              onChange={(e) => setExpCategory(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
            >
              <option value="">All Categories</option>
              {expCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            {/* Date Range - Compact */}
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={expStartDate}
                onChange={(e) => setExpStartDate(e.target.value)}
                className="px-2 py-1.5 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs w-full"
                placeholder="Start"
              />
              <span className="text-gray-500 text-xs">to</span>
              <input
                type="date"
                value={expEndDate}
                onChange={(e) => setExpEndDate(e.target.value)}
                className="px-2 py-1.5 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs w-full"
                placeholder="End"
              />
              {(expStartDate || expEndDate) && (
                <button
                  onClick={() => {
                    setExpStartDate("");
                    setExpEndDate("");
                  }}
                  className="px-2 py-1 text-xs text-gray-600 hover:text-gray-800 underline whitespace-nowrap"
                >
                  Clear
                </button>
              )}
            </div>
            {/* Expiry Level */}
            <select
              value={expExpiryLevel}
              onChange={(e) =>
                setExpExpiryLevel(e.target.value as "all" | "danger" | "warn")
              }
              className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
            >
              <option value="all">All Levels</option>
              <option value="danger">Danger (≤3 months)</option>
              <option value="warn">Warning (3-6 months)</option>
            </select>
          </div>
        </div>

        <div className="p-6 overflow-auto max-h-[80vh]">
          <table className="w-full text-sm">
            <thead className="bg-blue-900 text-white">
              <tr>
                <th className="px-4 py-4 text-center font-semibold border-r border-white">
                  Image
                </th>
                <th className="px-6 py-4 text-center font-semibold border-r border-white">
                  Product
                </th>
                <th className="px-6 py-4 text-center font-semibold border-r border-white">
                  Category
                </th>
                <th className="px-6 py-4 text-center font-semibold border-r border-white">
                  Brand
                </th>
                <th className="px-6 py-4 text-center font-semibold border-r border-white">
                  Expiry
                </th>
                <th className="px-6 py-4 text-center font-semibold">Qty</th>
              </tr>
            </thead>
            <tbody className=" bg-gray-100">
              {loadingExp ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-8 text-center text-gray-500"
                  >
                    Loading…
                  </td>
                </tr>
              ) : filteredExpRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-8 text-center text-gray-500"
                  >
                    {expSearchTerm ||
                    expCategory ||
                    expStartDate ||
                    expEndDate ||
                    expExpiryLevel !== "all"
                      ? "No items match the filters"
                      : "No expiring items"}
                  </td>
                </tr>
              ) : (
                expPaginatedRows.map((r, _i) => {
                  // Determine row background color based on expiry level
                  let rowBgClass = "";
                  if (r.expiryLevel === "danger") {
                    rowBgClass = "bg-red-50 hover:bg-red-100";
                  } else if (r.expiryLevel === "warn") {
                    rowBgClass = "bg-yellow-50 hover:bg-yellow-100";
                  }
                  
                  return (
                  <tr
                    key={r.productItemId}
                      className={rowBgClass}
                  >
                      <td className="px-4 py-4 text-center border border-white">
                        {r.image && (
                          <div className="flex items-center justify-center">
                          <img
                            src={r.image}
                              alt={r.productName}
                              className="w-10 h-10 object-cover rounded"
                            />
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4 text-gray-700 text-center border border-white">
                        {r.productName}
                      </td>
                      <td className="px-6 py-4 text-gray-700 text-center border border-white">
                        {r.category}
                    </td>
                    <td className="px-6 py-4 text-gray-700 text-center border border-white">
                        {r.brand}
                      </td>
                    <td className="px-6 py-4 text-center border border-white">
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-medium ${
                          r.expiryLevel === "danger"
                            ? "bg-red-100 text-red-800"
                            : "bg-yellow-100 text-yellow-800"
                        }`}
                      >
                        {r.expiryDate}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-gray-700 text-center border border-white">
                        {r.qty ?? 0}
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>

          {/* Pagination for Expiring Products */}
          {filteredExpRows.length > itemsPerPage && (
            <div className="px-6 py-4 border-t flex items-center justify-between">
              <div className="text-sm text-gray-600">
                Showing {expStartIndex + 1} to{" "}
                {Math.min(expEndIndex, filteredExpRows.length)} of{" "}
                {filteredExpRows.length} items
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() =>
                    setExpCurrentPage((prev) => Math.max(1, prev - 1))
                  }
                  disabled={expCurrentPage === 1}
                  className="px-3 py-1 text-sm border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Previous
                </button>
                <span className="px-3 py-1 text-sm text-gray-700">
                  Page {expCurrentPage} of {expTotalPages}
                </span>
                <button
                  onClick={() =>
                    setExpCurrentPage((prev) =>
                      Math.min(expTotalPages, prev + 1)
                    )
                  }
                  disabled={expCurrentPage === expTotalPages}
                  className="px-3 py-1 text-sm border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ========================= */}
      {/* Custom Modal */}
      {/* ========================= */}
      {open && (
        <div className="">
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg shadow-lg w-11/12 md:w-4/5 lg:w-3/4 max-h-[90vh] flex flex-col overflow-hidden border border-gray-200">
              {/* ===== Header ===== */}
              <div className="flex justify-between items-center px-8 py-5 border-b bg-gray-50">
                <button
                  onClick={handleClose}
                  className="flex items-center gap-3 text-gray-600 hover:text-blue-700 transition-colors px-3 py-2 rounded-md"
                >
                  <ArrowLeft size={34} strokeWidth={2.5} />
                </button>

                <button
                  onClick={handleGenerateReport}
                  className="px-4 py-2 text-sm border border-blue-600 text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                >
                  Generate Report
                </button>
              </div>

              {/* ===== Legend (Expiring Only) ===== */}
              {open === "exp" && (
                <div className="bg-gradient-to-r from-blue-50 to-indigo-50 py-4 border-b border-blue-200">
                  <div className="flex items-center justify-center gap-6">
                    <span className="text-blue-900 font-bold text-base uppercase tracking-wide">
                      Legend
                    </span>
                    <div className="flex items-center gap-2 px-4 py-2 bg-yellow-50 border border-yellow-300 rounded-lg shadow-sm">
                      <span className="inline-block w-6 h-6 rounded-full bg-yellow-400 shadow-md border-2 border-yellow-500" />
                      <span className="font-semibold text-yellow-900">
                        6 months
                      </span>
                    </div>
                    <div className="flex items-center gap-2 px-4 py-2 bg-red-50 border border-red-300 rounded-lg shadow-sm">
                      <span className="inline-block w-6 h-6 rounded-full bg-red-500 shadow-md border-2 border-red-600" />
                      <span className="font-semibold text-red-900">
                        3 months
                    </span>
                    </div>
                  </div>
                </div>
              )}

              {/* ===== Scrollable Content ===== */}
              <div className="overflow-auto p-6 flex-1">
                {/* ========================== */}
                {/* LOW ON STOCK MODAL VIEW */}
                {/* ========================== */}
                {open === "low" && (
                  <>
                    {loadingLow ? (
                      <p className="text-center py-6 text-gray-500">
                        Loading low stock...
                      </p>
                    ) : (
                      <div className="border border-blue-200 rounded-md overflow-hidden p-4">
                        {/* Title Row */}
                        <div className="flex justify-between items-center mb-3">
                          <h3 className="font-semibold text-gray-900">
                            Low on Stock (≤ 20)
                            {typeof lowCount === "number"
                              ? `  ·  ${lowCount}`
                              : ""}
                          </h3>
                        </div>

                        {/* Table */}
                        <table className="w-full text-sm border-collapse">
                          <thead className="bg-blue-900 text-white">
                            <tr>
                              <th className="px-4 py-3 text-left font-semibold">
                                Image
                              </th>
                              <th className="px-6 py-3 text-left font-semibold">
                                Product
                              </th>
                              <th className="px-6 py-3 text-left font-semibold">
                                Category
                              </th>
                              <th className="px-6 py-3 text-left font-semibold">
                                Brand
                              </th>
                              <th className="px-6 py-3 text-left font-semibold">
                                Expiry
                              </th>
                              <th className="px-6 py-3 text-left font-semibold">
                                Quantity
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredLowRows.map((r, i) => {
                              // Determine row background color based on quantity
                              const qty = r.qty ?? 0;
                              let rowBgClass = "";
                              if (qty < 5) {
                                rowBgClass = "bg-red-50 hover:bg-red-100";
                              } else if (qty < 10) {
                                rowBgClass = "bg-yellow-50 hover:bg-yellow-100";
                              } else if (qty < 20) {
                                rowBgClass = "bg-green-50 hover:bg-green-100";
                              }
                              
                              // Determine quantity badge color
                              let qtyBadgeClass = "";
                              if (qty < 5) {
                                qtyBadgeClass = "bg-red-100 text-red-800";
                              } else if (qty < 10) {
                                qtyBadgeClass = "bg-yellow-100 text-yellow-800";
                              } else if (qty < 20) {
                                qtyBadgeClass = "bg-green-100 text-green-800";
                              }
                              
                              return (
                              <tr
                                key={r.productItemId || `${r.productId}-${r.expiry || ''}-${i}`}
                                  className={rowBgClass || (i % 2 === 0 ? "bg-white" : "bg-gray-50")}
                              >
                                  <td className="px-4 py-3">
                                    {r.image && (
                                      <div className="flex items-center justify-center">
                                        <img
                                          src={r.image}
                                          alt={r.name}
                                          className="w-10 h-10 object-cover rounded"
                                        />
                                      </div>
                                    )}
                                </td>
                                <td className="px-6 py-3 text-gray-700">
                                  {r.name}
                                </td>
                                <td className="px-6 py-3 text-gray-700">
                                  {r.category}
                                </td>
                                <td className="px-6 py-3 text-gray-700">
                                  {r.brand}
                                </td>
                                  <td className="px-6 py-3 text-gray-700">
                                    {r.expiry ?? "—"}
                                  </td>
                                  <td className="px-6 py-3">
                                    <span
                                      className={`px-3 py-1 rounded-full text-xs font-medium ${
                                        qtyBadgeClass || "bg-gray-100 text-gray-800"
                                      }`}
                                    >
                                  {r.qty ?? 0}
                                    </span>
                                </td>
                              </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </>
                )}

                {/* ========================== */}
                {/* EXPIRING PRODUCTS MODAL VIEW */}
                {/* ========================== */}
                {open === "exp" && (
                  <>
                    {loadingExp ? (
                      <p className="text-center py-6 text-gray-500">
                        Loading expiring products...
                      </p>
                    ) : (
                      <div className="border border-blue-200 rounded-md overflow-hidden p-4">
                        {/* Title Row */}
                        <div className="flex justify-between items-center mb-3">
                          <h3 className="font-semibold text-gray-900">
                            Expiring Products
                            {typeof expiringTotal === "number"
                              ? `  ·  ${expiringTotal}`
                              : ""}
                          </h3>
                        </div>

                        {/* Table */}
                        <table className="w-full text-sm border-collapse table-fixed">
                          <thead className="bg-blue-900 text-white">
                            <tr>
                              <th className="px-6 py-3 text-left font-semibold w-[25%]">
                                Product
                              </th>
                              <th className="px-6 py-3 text-left font-semibold w-[20%]">
                                Category
                              </th>
                              <th className="px-6 py-3 text-left font-semibold w-[20%]">
                                Brand
                              </th>
                              <th className="px-6 py-3 text-left font-semibold w-[18%]">
                                Expiry
                              </th>
                              <th className="px-6 py-3 text-left font-semibold w-[12%]">
                                Qty
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredExpRows.map((r, i) => {
                              // Determine row background color based on expiry level
                              let rowBgClass = "";
                              if (r.expiryLevel === "danger") {
                                rowBgClass = "bg-red-50 hover:bg-red-100";
                              } else if (r.expiryLevel === "warn") {
                                rowBgClass = "bg-yellow-50 hover:bg-yellow-100";
                              }
                              
                              return (
                              <tr
                                key={r.productItemId}
                                  className={rowBgClass || (i % 2 === 0 ? "bg-white" : "bg-gray-50")}
                              >
                                <td className="px-6 py-3 text-gray-700">
                                    <div className="flex items-center gap-2">
                                      {r.image && (
                                        <img
                                          src={r.image}
                                          alt={r.productName}
                                          className="w-8 h-8 object-cover rounded"
                                        />
                                      )}
                                      <span>{r.productName}</span>
                                    </div>
                                </td>
                                <td className="px-6 py-3 text-gray-700">
                                  {r.category}
                                </td>
                                <td className="px-6 py-3 text-gray-700">
                                  {r.brand}
                                </td>
                                <td className="px-6 py-3">
                                  <span
                                    className={`px-3 py-1 rounded-full text-xs font-medium ${
                                      r.expiryLevel === "danger"
                                        ? "bg-red-100 text-red-800"
                                        : "bg-yellow-100 text-yellow-800"
                                    }`}
                                  >
                                    {r.expiryDate}
                                  </span>
                                </td>
                                <td className="px-6 py-3 text-gray-800 font-semibold">
                                  {r.qty}
                                </td>
                              </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
export default PharmacistInventory;

