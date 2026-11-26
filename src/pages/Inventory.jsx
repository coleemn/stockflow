import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";

export default function Inventory({ onMenuClick, businessId, role }) {
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    name: "",
    category: "",
    price: "",
    quantity: "0",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (businessId) loadProducts();
  }, [businessId]);

  async function loadProducts() {
    setLoading(true);
    setError("");

    const { data, error } = await supabase
      .from("products")
      .select("*")
      .eq("business_id", businessId)

            .eq("is_archived", false)
.order("created_at", { ascending: false });

    if (error) {
      setError(error.message);
    } else {
      setProducts(data || []);
    }

    setLoading(false);
  }

  async function handleSubmit(e) {
    e.preventDefault();

    const startingQuantity = Number(form.quantity);

    if (!Number.isInteger(startingQuantity) || startingQuantity < 0) {
      setError("Enter a valid whole-number quantity.");
      return;
    }

    setSaving(true);
    setError("");

    const { data, error } = await supabase
      .from("products")
      .insert({
        business_id: businessId,
        name: form.name.trim(),
        category: form.category.trim() || null,
        price: Number(form.price),
        quantity: 0,
      })
      .select()
      .single();

    if (error) {
      setError(error.message);
      setSaving(false);
      return;
    }

    if (startingQuantity > 0) {
      const { error: stockError } = await supabase.rpc(
        "process_stock_movement",
        {
          p_business_id: businessId,
          p_product_id: data.id,
          p_movement_type: "stock_in",
          p_quantity: startingQuantity,
          p_notes: "Opening stock",
        }
      );

      if (stockError) {
        setProducts((current) => [data, ...current]);
        closeForm();
        setError(
          "Product created, but starting stock could not be recorded: " +
          stockError.message
        );
        setSaving(false);
        return;
      }

      data.quantity = startingQuantity;
    }

    setProducts((current) => [data, ...current]);
    closeForm();
    setSaving(false);
  }

  async function handleDelete(product) {
    const confirmed = window.confirm(
      `Are you sure you want to archive "${product.name}"?`
    );

    if (!confirmed) return;

    setDeletingId(product.id);
    setError("");

    const { data, error } = await supabase
      .from("products")
      .update({ is_archived: true })
      .eq("id", product.id)
      .eq("business_id", businessId)
.select("id");

    if (error) {
      setError("Archiving failed: " + error.message);
    } else if (!data || data.length === 0) {
      setError("Archiving was not permitted.");
    } else {
      setProducts((current) =>
        current.filter((item) => item.id !== product.id)
      );
    }

    setDeletingId(null);
  }

  function closeForm() {
    setShowForm(false);
    setForm({ name: "", category: "", price: "" });
  }

  const filteredProducts = products.filter((product) =>
    `${product.name} ${product.category || ""}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const lowStock = products.filter(
    (product) => product.quantity <= (product.low_stock_threshold ?? 5)
  ).length;

  const totalUnits = products.reduce(
    (sum, item) => sum + item.quantity,
    0
  );

  return (
    <main className="main-content inventory-page">
      

<header className="header">
        <div className="header-left">
          <button
            className="menu-toggle"
            onClick={onMenuClick}
            aria-label="Open navigation menu"
          >
            ?
          </button>
          <div>
            <h2>Inventory</h2>
            <p>Manage and monitor your business products.</p>
          </div>
        </div>

        <button className="add-button" onClick={() => setShowForm(true)}>
          + Add Product
        </button>
      </header>

      <section className="inventory-summary">
        <div className="panel">
          <span>Total Products</span>
          <h2>{products.length}</h2>
        </div>
        <div className="panel">
          <span>Low Stock Products</span>
          <h2>{lowStock}</h2>
        </div>
        <div className="panel">
          <span>Total Stock Units</span>
          <h2>{totalUnits}</h2>
        </div>
      </section>

      <section className="panel inventory-table-panel">
        <div className="inventory-toolbar">
          <div>
            <h3>All Products</h3>
            <p>Your current product catalogue</p>
          </div>
          <input
            type="search"
            placeholder="Search products..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {error && <p className="auth-error">{error}</p>}

        <div className="table-scroll">
          <table className="inventory-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Category</th>
                <th>Price</th>
                <th>Quantity</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="6">Loading products...</td></tr>
              ) : filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan="6">
                    {search
                      ? "No products match your search."
                      : "No products yet. Add your first product to get started."}
                  </td>
                </tr>
              ) : (
                filteredProducts.map((product) => (
                  <tr key={product.id}>
                    <td><strong>{product.name}</strong></td>
                    <td>{product.category || "Uncategorised"}</td>
                    <td>
                      KSh {Number(product.price).toLocaleString()}
                    </td>
                    <td>{product.quantity}</td>
                    <td>
                      <span
                        className={
                          product.quantity <= (product.low_stock_threshold ?? 5)
                            ? "stock-low"
                            : "stock-good"
                        }
                      >
                        {product.quantity <= (product.low_stock_threshold ?? 5)
                          ? "Low stock"
                          : "In stock"}
                      </span>
                    </td>
                    <td>
                      {role === "owner" && (
                        <button
                          type="button"
                          className="delete-button"
                          onClick={() => handleDelete(product)}
                          disabled={deletingId === product.id}
                        >
                          {deletingId === product.id ? "Deleting..." : "Delete"}
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {showForm && (
        <div className="modal-backdrop">
          <form className="product-form" onSubmit={handleSubmit}>
            <h3>Add New Product</h3>

            <label>Product Name</label>
            <input
              required
              value={form.name}
              onChange={(e) =>
                setForm({ ...form, name: e.target.value })
              }
              placeholder="Enter product name"
            />

            <label>Category</label>
            <input
              value={form.category}
              onChange={(e) =>
                setForm({ ...form, category: e.target.value })
              }
              placeholder="e.g. Electronics"
            />

            <label>Price (KSh)</label>
            <input
              required
              type="number"
              min="0"
              step="0.01"
              value={form.price}
              onChange={(e) =>
                setForm({ ...form, price: e.target.value })
              }
              placeholder="Enter price"
            />

            <label>Starting Quantity</label>
            <input
              required
              type="number"
              min="0"
              step="1"
              value={form.quantity}
              onChange={(e) =>
                setForm({ ...form, quantity: e.target.value })
              }
              placeholder="How many items do you have?"
            />

            <p>New products start with zero stock. Record received stock in Stock Movements.</p>

            {error && <p className="auth-error">{error}</p>}

            <div className="form-actions">
              <button type="button" onClick={closeForm}>
                Cancel
              </button>
              <button
                type="submit"
                className="add-button"
                disabled={saving}
              >
                {saving ? "Saving..." : "Add Product"}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}



















