import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Product } from '../types/product';
import { PurchaseOrderForms } from '../types/PurchaseOrderForms';
import { fetchProducts } from '../services/purchaseOrderService';
import { createPurchaseOrder } from '../services/purchaseOrderService';
import { supplierService, SupplierResponse } from '../services/supplierService';
import loadingService from '../services/loadingService';

export const PurchaseOrderForm = () => {

  const navigate = useNavigate();

  const [products, setProducts] = useState<Product[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierResponse[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedSupplier, setSelectedSupplier] = useState<SupplierResponse | null>(null);
  const [formData, setFormData] = useState({  quantity: '', orderDate: '', ETA: '', orderArrival: '', basePrice: '', totalCost: '' });


  // Filter products by both name and ID
  const filteredProducts = products.filter(p => {
    const searchLower = searchTerm.toLowerCase().trim();
    const nameMatch = p.Name.toLowerCase().includes(searchLower);
    const idMatch = p.ProductID?.toLowerCase().includes(searchLower);
    return nameMatch || idMatch;
  });
  
  // Handle input changes
  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
  const value = e.target.value;
  setSearchTerm(value);
  setDropdownOpen(value.trim().length > 0); // Open dropdown if there's input
    
    // Check if the input exactly matches a product ID
    if (value.trim()) {
      const exactIdMatch = products.find(p => 
        p.ProductID?.toLowerCase() === value.trim().toLowerCase()
      );
      if (exactIdMatch) {
        handleSelectProduct(exactIdMatch);
      }
    }
  };

  // Handle product selection
  const handleSelectProduct = (product: Product) => {
  setSelectedProduct(product);
  setSearchTerm(product.Name);
  setDropdownOpen(false); // Close dropdown
  
  // Auto-select the supplier associated with the product
  const matchedSupplier = suppliers.find(s => s.SupplierID === product.SupplierID);
  if (matchedSupplier) {
    setSelectedSupplier(matchedSupplier);
  }
  };

  useEffect(() => {
    fetchProducts().then(setProducts);
    
    // Fetch suppliers
    const loadSuppliers = async () => {
      try {
        const response = await supplierService.getSuppliers({ limit: 1000, isActive: true });
        if (response.success && response.data) {
          setSuppliers(response.data.suppliers);
        }
      } catch (error) {
        console.error('Error fetching suppliers:', error);
      }
    };
    loadSuppliers();
  }, []);

  const handleCancel = () => {
    navigate('/purchase-orders');
  };
  

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedProduct) {
      loadingService.error('add-purchase-order', 'Please select a product');
      return;
    }

    if (!selectedSupplier) {
      loadingService.error('add-purchase-order', 'Please select a supplier');
      return;
    }

    // Validate form data
    const quantity = parseInt(formData.quantity, 10);
    const basePrice = parseFloat(formData.basePrice);
    // Calculate total cost from quantity and base price (since totalCost field is read-only)
    const totalCost = quantity * basePrice;

    if (isNaN(quantity) || quantity <= 0) {
      loadingService.error('add-purchase-order', 'Please enter a valid quantity');
      return;
    }

    if (isNaN(basePrice) || basePrice <= 0) {
      loadingService.error('add-purchase-order', 'Please enter a valid base price');
      return;
    }

    if (isNaN(totalCost) || totalCost <= 0) {
      loadingService.error('add-purchase-order', 'Please enter a valid total cost');
      return;
    }

    if (!formData.orderDate) {
      loadingService.error('add-purchase-order', 'Please select an order date');
      return;
    }

    if (!formData.ETA) {
      loadingService.error('add-purchase-order', 'Please select an ETA');
      return;
    }

    loadingService.start('add-purchase-order', 'Creating purchase order...');

    try {
      const purchaseorder: PurchaseOrderForms = {
        ProductID: selectedProduct.ProductID,
        SupplierID: selectedSupplier.SupplierID!,
        Quantity: String(quantity),
        OrderPlacedDateTime: formData.orderDate,
        ETA: formData.ETA,
        OrderArrivalDateTime: formData.orderArrival || null,
        BasePrice: basePrice,
        TotalPurchaseCost: totalCost,
      };

      await createPurchaseOrder(purchaseorder);
      loadingService.success('add-purchase-order', 'Purchase order created successfully!');
      navigate('/purchase-orders');
    } catch (error: any) {
      const errorMessage = error?.response?.data?.message || error?.message || 'Unknown error';
      loadingService.error('add-purchase-order', `Failed to create purchase order: ${errorMessage}`);
      console.error('Purchase order creation error:', error?.response?.data || error);
    }
  };

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      {/* Page Header */}
      <div className="mb-6">
        <button
          onClick={handleCancel}
          className="flex items-center gap-2 text-blue-600 hover:text-blue-700 mb-4 transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Back to Purchase Orders</span>
        </button>
        <h1 className="text-3xl font-bold text-blue-900">ADD PURCHASE ORDER</h1>
      </div>

      {/* Form Card */}
      <div className="bg-white rounded-lg shadow p-8">
        <form onSubmit={handleSubmit} noValidate>
          <div className="bg-blue-50 rounded-lg p-6 space-y-6">

            {/* Product Search and Supplier */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="relative">
                <label htmlFor="productSearch" className="block text-sm font-bold text-gray-700 mb-2">PRODUCT NAME: <span className="text-red-500">*</span></label>
                <input
                  id="productSearch"
                  type="text"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Search by product name or ID"
                  value={searchTerm}
                  onChange={handleSearchChange}
                  required
                  />

                {/* Only show list if user typed something */}
                {searchTerm.length > 0 && dropdownOpen && (
                  <ul className="absolute z-10 bg-white border border-gray-300 w-full mt-1 rounded-md shadow-lg max-h-60 overflow-auto">
                  {filteredProducts.length === 0 ? (
                    <li className="px-4 py-2 text-sm text-gray-500">No products found.</li>
                  ) : (
                    filteredProducts.map((p) => (
                      <li key={p.ProductID}>
                        <button
                          type="button"
                          className={`w-full text-left px-4 py-2 hover:bg-blue-50 transition-colors ${
                            selectedProduct?.ProductID === p.ProductID ? 'bg-blue-100 text-blue-900' : ''
                          }`}
                          onClick={() => handleSelectProduct(p)}
                        >
                          <div className="flex items-center justify-between">
                            <span>{p.Name}</span>
                            <span className="text-xs text-gray-500 font-mono ml-2">ID: {p.ProductID}</span>
                          </div>
                        </button>
                      </li>
                    ))
                  )}
                </ul>
                )}
              </div>

              <div>
                <label htmlFor="supplier" className="block text-sm font-bold text-gray-700 mb-2">SUPPLIER NAME: <span className="text-red-500">*</span></label>
                <select
                  id="supplier"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  value={selectedSupplier?.SupplierID ?? ''}
                  onChange={(e) => {
                    const supplier = suppliers.find(s => s.SupplierID === e.target.value);
                    setSelectedSupplier(supplier ?? null);
                  }}
                  required
                >
                  <option value="">Select a supplier</option>
                  {suppliers.map((supplier) => (
                    <option key={supplier.SupplierID} value={supplier.SupplierID}>
                      {supplier.Name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Dates Row */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <label htmlFor="dateordered" className="block text-sm font-bold text-gray-700 mb-2">DATE ORDERED: <span className="text-red-500">*</span></label>
                <input
                  id="dateordered"
                  type="date"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  value={formData.orderDate}
                  min={new Date().toISOString().split("T")[0]} // prevents past dates from being selected
                  onChange={(e) => setFormData({ ...formData, orderDate: e.target.value })}
                  required
                />
              </div>

              <div>
                <label htmlFor="eta" className="block text-sm font-bold text-gray-700 mb-2">ESTIMATED TIME OF ARRIVAL: <span className="text-red-500">*</span></label>
                <input
                  id="eta"
                  type="date"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  value={formData.ETA}
                  min={formData.orderDate || new Date().toISOString().split("T")[0]} // prevents past dates from being selected
                  onChange={(e) => setFormData({ ...formData, ETA: e.target.value })}
                  required
                />
              </div>

              <div>
                <label htmlFor="datearrived" className="block text-sm font-bold text-gray-700 mb-2">
                  DATE ARRIVED: <span className="text-gray-500 font-normal">(Optional)</span>
                </label>
                <input
                  id="datearrived"
                  type="date"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  value={formData.orderArrival}
                  min={formData.orderDate || new Date().toISOString().split("T")[0]} // prevents past dates from being selected
                  onChange={(e) => setFormData({ ...formData, orderArrival: e.target.value })}
                />
              </div>
            </div>

            {/* Quantity and Pricing Row */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <label htmlFor="quantity" className="block text-sm font-bold text-gray-700 mb-2">QUANTITY: <span className="text-red-500">*</span></label>
                <input
                  id="quantity"
                  type="number"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  value={formData.quantity}
                  onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                  required
                />
              </div>

              <div>
                <label htmlFor="baseprice" className="block text-sm font-bold text-gray-700 mb-2">BASE PRICE: <span className="text-red-500">*</span></label>
                <input
                  id="baseprice"
                  type="number"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  value={formData.basePrice}
                  onChange={(e) => setFormData({ ...formData, basePrice: e.target.value })}
                  required
                />
              </div>

              <div>
                <label htmlFor="totalcost" className="block text-sm font-bold text-gray-700 mb-2">TOTAL COST:</label>
                <input
                  id="totalcost"
                  type="number"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  value={(Number(formData.basePrice || 0) * Number(formData.quantity || 0)).toFixed(2)}
                  readOnly 
                />
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex justify-end gap-4 mt-8">
            <button
              type="button"
              onClick={handleCancel}
              className="px-8 py-3 border border-blue-600 text-blue-600 rounded-md hover:bg-blue-50 transition-colors font-medium"
            >
              CANCEL
            </button>
            <button
              type="submit"
              className="px-8 py-3 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors font-medium"
            >
              CONFIRM
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
