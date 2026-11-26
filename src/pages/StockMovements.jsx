import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

export default function StockMovements({
  onMenuClick,
  businessId,
  role,
}) {
  const [products, setProducts] = useState([]);
  const [movements, setMovements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [form, setForm] = useState({
    productId: "",
    type: "stock_in",
    quantity: "",
    note: "",
  });

  const canAdjustStock = ["owner", "admin", "manager"].includes(role);

  const loadData = useCallback(async () => {
    if (!businessId) return;

    setLoading(true);
    setError("");

    const [productsResult, movementsResult] = await Promise.all([
      supabase
        .from("products")
        .select("id, name, quantity")
        .eq("business_id", businessId)
        .order("name"),

      supabase
        .from("stock_movements")
        .select("id, product_id, movement_type, quantity, notes, created_at")
        .eq("business_id", businessId)
        .order("created_at", { ascending: false }),
    ]);

    if (productsResult.error || movementsResult.error) {
      setError(
        productsResult.error?.message ||
        movementsResult.error?.message ||
        "Could not load stock movements."
      );
    } else {
      setProducts(productsResult.data || []);
      setMovements(movementsResult.data || []);
    }

    setLoading(false);
  }, [businessId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    if (!canAdjustStock) {
      setError("You are not authorised to adjust stock.");
      return;
    }

    const quantity = Number(form.quantity);

    if (
      !form.productId ||
      !Number.isInteger(quantity) ||
      quantity <= 0
    ) {
      setError("Select a product and enter a valid whole quantity.");
      return;
    }

    const product = products.find(
      (item) => item.id === form.productId
    );

    if (!product) {
      setError("Selected product could not be found.");
      return;
    }

    if (
      form.type === "stock_out" &&
      quantity > Number(product.quantity)
    ) {
      setError("Not enough stock available.");
      return;
    }

    setSaving(true);

    const { error: movementError } = await supabase.rpc(
      "process_stock_movement",
      {
        p_business_id: businessId,
        p_product_id: product.id,
        p_movement_type: form.type,
        p_quantity: quantity,
        p_notes: form.note.trim() || null,
      }
    );

    if (movementError) {
      setError(movementError.message);
      setSaving(false);
      return;
    }

    setForm({
      productId: "",
      type: "stock_in",
      quantity: "",
      note: "",
    });

    setSuccess("Stock movement recorded successfully.");

    await loadData();
    setSaving(false);
  };

  const stockIn = movements.filter(
    (movement) => movement.movement_type === "stock_in"
  );

  const stockOut = movements.filter(
    (movement) => movement.movement_type === "stock_out"
  );

  const moneyDate = (date) =>
    new Date(date).toLocaleString("en-KE");

  const getProductName = (productId) =>
    products.find((product) => product.id === productId)?.name ||
    "Product unavailable";

  return (
    <main className="main-content">
      <header className="header">
        <div className="header-left">
          <button
            className="menu-toggle"
            onClick={onMenuClick}
            aria-label="Open navigation menu"
          >
            {"\u2630"}
          </button>

          <div>
            <h2>Stock Movements</h2>
            <p>Track stock entering and leaving your business.</p>
          </div>
        </div>
      </header>

      <section className="movement-summary">
        <div className="panel">
          <span>Total Movements</span>
          <h2>{loading ? "..." : movements.length}</h2>
        </div>

        <div className="panel">
          <span>Stock In Records</span>
          <h2>{loading ? "..." : stockIn.length}</h2>
        </div>

        <div className="panel">
          <span>Stock Out Records</span>
          <h2>{loading ? "..." : stockOut.length}</h2>
        </div>
      </section>

      {error && (
        <div className="error-message">
          {error}
          <button onClick={loadData}>Refresh</button>
        </div>
      )}

      {success && (
        <div className="success-message">
          {success}
        </div>
      )}

      {canAdjustStock && (
        <section className="panel movement-form-panel">
          <h3>Record Stock Movement</h3>
          <p>Add stock or record stock leaving your business.</p>

          {loading ? (
            <p>Loading products...</p>
          ) : products.length === 0 ? (
            <p className="empty-message">
              No products found. Add products in Inventory first.
            </p>
          ) : (
            <form className="movement-form" onSubmit={handleSubmit}>
              <label>Select Product</label>
              <select
                required
                value={form.productId}
                onChange={(e) =>
                  setForm({ ...form, productId: e.target.value })
                }
              >
                <option value="">Choose a product</option>

                {products.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name} — {product.quantity} available
                  </option>
                ))}
              </select>

              <label>Movement Type</label>
              <select
                value={form.type}
                onChange={(e) =>
                  setForm({ ...form, type: e.target.value })
                }
              >
                <option value="stock_in">Stock In</option>
                <option value="stock_out">Stock Out</option>
              </select>

              <label>Quantity</label>
              <input
                type="number"
                min="1"
                step="1"
                required
                placeholder="Enter quantity"
                value={form.quantity}
                onChange={(e) =>
                  setForm({ ...form, quantity: e.target.value })
                }
              />

              <label>Note (Optional)</label>
              <input
                type="text"
                maxLength="500"
                placeholder="e.g. New supplier delivery"
                value={form.note}
                onChange={(e) =>
                  setForm({ ...form, note: e.target.value })
                }
              />

              <button
                type="submit"
                className="add-button"
                disabled={saving}
              >
                {saving ? "Recording..." : "Record Movement"}
              </button>
            </form>
          )}
        </section>
      )}

      {!canAdjustStock && (
        <section className="panel">
          <h3>Stock adjustments restricted</h3>
          <p>
            Your account can view stock movement history, but only
            owners, admins and managers can adjust stock.
          </p>
        </section>
      )}

      <section className="panel movement-history">
        <h3>Movement History</h3>
        <p>Recent stock activity</p>

        {loading ? (
          <p>Loading movement history...</p>
        ) : (
          <div className="table-scroll">
            <table className="inventory-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Movement</th>
                  <th>Quantity</th>
                  <th>Note</th>
                  <th>Date</th>
                </tr>
              </thead>

              <tbody>
                {movements.map((movement) => (
                  <tr key={movement.id}>
                    <td>
                      <strong>
                        {getProductName(movement.product_id)}
                      </strong>
                    </td>

                    <td>
                      <span
                        className={
                          movement.movement_type === "stock_in"
                            ? "stock-good"
                            : "stock-low"
                        }
                      >
                        {movement.movement_type === "stock_in"
                          ? "Stock In"
                          : "Stock Out"}
                      </span>
                    </td>

                    <td>{movement.quantity}</td>
                    <td>{movement.notes || "—"}</td>
                    <td>{moneyDate(movement.created_at)}</td>
                  </tr>
                ))}

                {movements.length === 0 && (
                  <tr>
                    <td colSpan="5">
                      No movements recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
