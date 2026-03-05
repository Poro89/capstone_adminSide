import { useNavigate } from "react-router-dom";
import { useDashboard } from "../../hooks/dashboard_hooks";

const PharmacistDashboard = () => {
  const navigate = useNavigate();
  const {
    lowCount,
    expiringTotal,
    loading,
  } = useDashboard({ preloadLists: false });

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-3xl font-bold text-blue-900">DASHBOARD</h1>

      {/* Summary Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <MetricCard
          title="Low on Stock"
          value={loading ? "…" : lowCount ?? 0}
          onClick={() => navigate("/pharmacist/products/inventory#low-stock")}
          description="Products running low"
        />
        <MetricCard
          title="Expiring Soon"
          value={loading ? "…" : expiringTotal ?? 0}
          onClick={() => navigate("/pharmacist/products/inventory#expiring")}
          description="Products expiring within 6 months"
        />
      </div>

      {/* Info Section */}
      <div className="bg-white rounded-lg shadow border p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Quick Actions</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <button
            onClick={() => navigate("/pharmacist/products/inventory")}
            className="p-4 border-2 border-blue-600 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors text-left"
          >
            <h3 className="font-semibold text-lg mb-2">View Product Status</h3>
            <p className="text-sm text-gray-600">
              Check detailed low stock and expiring products with filters
            </p>
          </button>
          <button
            onClick={() => navigate("/pharmacist/products/list")}
            className="p-4 border-2 border-green-600 text-green-600 hover:bg-green-50 rounded-lg transition-colors text-left"
          >
            <h3 className="font-semibold text-lg mb-2">Manage Products</h3>
            <p className="text-sm text-gray-600">
              View, edit, and manage your product catalog
            </p>
          </button>
          <button
            onClick={() => navigate("/pharmacist/products/upload")}
            className="p-4 border-2 border-purple-600 text-purple-600 hover:bg-purple-50 rounded-lg transition-colors text-left"
          >
            <h3 className="font-semibold text-lg mb-2">Upload Products</h3>
            <p className="text-sm text-gray-600">
              Add new products to your inventory
            </p>
          </button>
          <button
            onClick={() => navigate("/pharmacist/requests")}
            className="p-4 border-2 border-orange-600 text-orange-600 hover:bg-orange-50 rounded-lg transition-colors text-left"
          >
            <h3 className="font-semibold text-lg mb-2">View Report Requests</h3>
            <p className="text-sm text-gray-600">
              Check status of submitted reports to admin
            </p>
          </button>
        </div>
      </div>
    </div>
  );
};

function MetricCard({
  title,
  value,
  onClick,
  description,
}: {
  title: string;
  value: number | string;
  onClick?: () => void;
  description?: string;
}) {
  return (
    <div
      className={`bg-white rounded-xl p-6 shadow border min-h-[160px] relative ${
        onClick ? "cursor-pointer hover:shadow-lg transition-shadow" : ""
      }`}
      onClick={onClick}
    >
      <div className="text-sm text-gray-600 font-semibold mb-2">{title}</div>
      <div className="text-5xl font-bold text-blue-700 my-4">{value}</div>
      {description && (
        <div className="text-xs text-gray-500 mt-2">{description}</div>
      )}
    </div>
  );
}

export default PharmacistDashboard;
