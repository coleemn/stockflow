import { useState, useEffect, useCallback } from "react";
import { supabase } from "../lib/supabase";

export default function Sales({ onMenuClick, businessId }) {
  const [products, setProducts] = useState([]);
  const [sales, setSales] = useState([]);
  const [form, setForm] = useState({
    productId: "",
    quantity: "",
  });
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadData = useCallback(async () => {
    if (!businessId) return;

    setLoading(true);
    setError("");

    const [productsResult, salesResult] = await Promise.all([
      supabase
        .from("products")
        .select("*")
        .eq("business_id", businessId)
        .order("name"),

      supabase
        .from("sales")
        .select("*")
        .eq("business_id", businessId)
        .order("created_at", { ascending: false }),
    ]);

    if (productsResult.error || salesResult.error) {
      setError(
        productsResult.error?.message ||
        salesResult.error?.message
      );
    } else {
      setProducts(productsResult.data || []);
      setSales(salesResult.data || []);
    }

    setLoading(false);
  }, [businessId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const selectedProduct = products.find(
    (item) => item.id === form.productId
  );

  const quantity = Number(form.quantity);

  const total =
    selectedProduct && quantity > 0
      ? Number(selectedProduct.price) * quantity
      : 0;

  async function recordSale(e) {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!selectedProduct || !Number.isInteger(quantity) || quantity <= 0) {
      setError("Select a product and enter a valid quantity.");
      return;
    }

    if (quantity > selectedProduct.quantity) {
      setError("Insufficient stock. Reduce the quantity.");
      return;
    }

    setSaving(true);

    const { error: saleError } = await supabase.rpc("process_sale", {
      p_business_id: businessId,
      p_product_id: selectedProduct.id,
      p_quantity: quantity,
    });

    if (saleError) {
      setError(saleError.message);
      setSaving(false);
      return;
    }

    setForm({ productId: "", quantity: "" });
    setSuccess("Sale recorded successfully. Inventory has been updated.");

    await loadData();
    setSaving(false);
  }

  const totalRevenue = sales.reduce(
    (sum, sale) => sum + Number(sale.total_amount),
    0
  );

  const totalUnits = sales.reduce(
    (sum, sale) => sum + Number(sale.quantity),
    0
  );

  const filteredSales = sales.filter((sale) =>
    sale.product_name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <main className="main-content sales-page">
      <header className="header">
        <div className="header-left">
          <button
            className="menu-toggle"
            onClick={onMenuClick}
            aria-label="Open navigation menu"
          >
            ☰
          </button>

          <div>
            <h2>Sales Management</h2>
            <p>Record transactions and monitor your revenue.</p>
          </div>
        </div>
      </header>

      <section className="sales-summary">
        <div className="panel sales-stat">
          <div className="sales-stat-top">
            <span>Total Revenue</span>
            <div className="sales-stat-icon revenue-icon">KSh</div>
          </div>
          <h2>KSh {totalRevenue.toLocaleString()}</h2>
          <small>Revenue from recorded sales</small>
        </div>

        <div className="panel sales-stat">
          <div className="sales-stat-top">
            <span>Transactions</span>
            <div className="sales-stat-icon transaction-icon">#</div>
          </div>
          <h2>{sales.length}</h2>
          <small>Total completed transactions</small>
        </div>

        <div className="panel sales-stat">
          <div className="sales-stat-top">
            <span>Units Sold</span>
            <div className="sales-stat-icon units-icon">Box</div>
          </div>
          <h2>{totalUnits}</h2>
          <small>Total products sold</small>
        </div>
      </section>

      <section className="panel sale-form-panel">
        <div className="sales-section-heading">
          <div>
            <h3>Record a Sale</h3>
            <p>Enter the product and quantity sold.</p>
          </div>
          <span className="sales-section-icon">+</span>
        </div>

        {error && <p className="auth-error">{error}</p>}
        {success && <p className="success-message">{success}</p>}

        {loading ? (
          <p className="empty-message">Loading sales and inventory...</p>
        ) : products.length === 0 ? (
          <p className="empty-message">
            No products available. Add products to Inventory first.
          </p>
        ) : (
          <form className="sale-form" onSubmit={recordSale}>
            <div className="sale-product-field">
              <label>Select Product</label>
              <select
                required
                value={form.productId}
                onChange={(e) =>
                  setForm({
                    ...form,
                    productId: e.target.value,
                    quantity: "",
                  })
                }
              >
                <option value="">Choose a product</option>

                {products.map((product) => (
                  <option
                    key={product.id}
                    value={product.id}
                    disabled={product.quantity <= 0}
                  >
                    {product.name} - {product.quantity} available
                  </option>
                ))}
              </select>
            </div>

            <div className="sale-quantity-field">
              <label>Quantity Sold</label>
              <input
                type="number"
                min="1"
                max={selectedProduct?.quantity || undefined}
                step="1"
                required
                value={form.quantity}
                onChange={(e) =>
                  setForm({ ...form, quantity: e.target.value })
                }
                placeholder="Enter quantity"
              />
            </div>

            <div className="sale-stock-field">
              <label>Available Stock</label>
              <div className="available-stock">
                {selectedProduct
                  ? `${selectedProduct.quantity} units`
                  : "Select a product"}
              </div>
            </div>

            <div className="sale-total">
              <div>
                <span>Sale Total</span>
                <h2>KSh {total.toLocaleString()}</h2>
              </div>
              <span className="sale-total-label">Estimated amount</span>
            </div>

            <button
              type="submit"
              className="add-button"
              disabled={saving || !selectedProduct || selectedProduct.quantity <= 0}
            >
              {saving ? "Processing Sale..." : "Complete Sale"}
            </button>
          </form>
        )}
      </section>

      <section className="panel sales-history">
        <div className="sales-section-heading history-heading">
          <div>
            <h3>Sales History</h3>
            <p>Review your previously recorded transactions.</p>
          </div>
          <span className="sales-record-count">
            {sales.length} records
          </span>
        </div>

        <div className="sales-search">
          <span>Search</span>
          <input
            type="search"
            placeholder="Search by product name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="table-scroll">
          <table className="inventory-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Quantity</th>
                <th>Unit Price</th>
                <th>Total</th>
                <th>Date</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="5">Loading sales...</td>
                </tr>
              ) : filteredSales.map((sale) => (
                <tr key={sale.id}>
                  <td><strong>{sale.product_name}</strong></td>
                  <td>{sale.quantity}</td>
                  <td>
                    KSh {Number(sale.unit_price).toLocaleString()}
                  </td>
                  <td className="sale-table-total">
                    KSh {Number(sale.total_amount).toLocaleString()}
                  </td>
                  <td>{new Date(sale.created_at).toLocaleString()}</td>
                </tr>
              ))}

              {!loading && filteredSales.length === 0 && (
                <tr>
                  <td colSpan="5" className="sales-empty-row">
                    {sales.length === 0
                      ? "No sales recorded yet."
                      : "No matching sales found."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
