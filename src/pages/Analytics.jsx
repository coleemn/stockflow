import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

export default function Analytics({ onMenuClick, businessId }) {
  const [sales, setSales] = useState([]);
  const [products, setProducts] = useState([]);
  const [movements, setMovements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAnalytics = useCallback(async () => {
    if (!businessId) return;

    setLoading(true);
    setError("");

    const [salesResult, productsResult, movementsResult] =
      await Promise.all([
        supabase
          .from("sales")
          .select("id, product_id, product_name, quantity, unit_price, total_amount, created_at")
          .eq("business_id", businessId)
          .order("created_at", { ascending: false }),

        supabase
          .from("products")
          .select("id, name, category, quantity, low_stock_threshold")
          .eq("business_id", businessId)
          .eq("is_archived", false),

        supabase
          .from("stock_movements")
          .select("id, product_id, movement_type, quantity, notes, created_at")
          .eq("business_id", businessId)
          .order("created_at", { ascending: false }),
      ]);

    const firstError =
      salesResult.error ||
      productsResult.error ||
      movementsResult.error;

    if (firstError) {
      setError(firstError.message);
    } else {
      setSales(salesResult.data || []);
      setProducts(productsResult.data || []);
      setMovements(movementsResult.data || []);
    }

    setLoading(false);
  }, [businessId]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const money = (amount) =>
    new Intl.NumberFormat("en-KE", {
      style: "currency",
      currency: "KES",
      maximumFractionDigits: 2,
    }).format(amount || 0);

  const totalRevenue = sales.reduce(
    (sum, sale) => sum + Number(sale.total_amount || 0),
    0
  );

  const totalUnits = sales.reduce(
    (sum, sale) => sum + Number(sale.quantity || 0),
    0
  );

  const lowStock = products.filter(
    (product) =>
      Number(product.quantity) <=
      Number(product.low_stock_threshold ?? 5)
  );

  const productSales = {};

  sales.forEach((sale) => {
    const name = sale.product_name || "Unknown product";

    productSales[name] =
      (productSales[name] || 0) + Number(sale.quantity || 0);
  });

  const bestSelling = Object.entries(productSales)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  // Build the current month and previous five calendar months.
  const monthlyRevenue = Array.from({ length: 6 }, (_, index) => {
    const date = new Date();
    date.setDate(1);
    date.setHours(0, 0, 0, 0);
    date.setMonth(date.getMonth() - (5 - index));

    return {
      key: `${date.getFullYear()}-${date.getMonth()}`,
      label: date.toLocaleString("en", {
        month: "short",
        year: "numeric",
      }),
      revenue: 0,
    };
  });

  sales.forEach((sale) => {
    const date = new Date(sale.created_at);
    if (Number.isNaN(date.getTime())) return;

    const key = `${date.getFullYear()}-${date.getMonth()}`;
    const month = monthlyRevenue.find((item) => item.key === key);

    if (month) {
      month.revenue += Number(sale.total_amount || 0);
    }
  });

  const maxRevenue = Math.max(
    ...monthlyRevenue.map((item) => item.revenue),
    1
  );

  const stockIn = movements.filter(
    (movement) => movement.movement_type === "stock_in"
  );

  const stockOut = movements.filter(
    (movement) => movement.movement_type === "stock_out"
  );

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
            <h2>Analytics</h2>
            <p>Understand your business performance.</p>
          </div>
        </div>
      </header>

      {error && (
        <div className="error-message">
          {error}
          <button onClick={loadAnalytics}>Try again</button>
        </div>
      )}

      <section className="analytics-summary">
        <div className="panel">
          <span>Total Revenue</span>
          <h2>{loading ? "..." : money(totalRevenue)}</h2>
        </div>

        <div className="panel">
          <span>Total Transactions</span>
          <h2>{loading ? "..." : sales.length.toLocaleString()}</h2>
        </div>

        <div className="panel">
          <span>Units Sold</span>
          <h2>{loading ? "..." : totalUnits.toLocaleString()}</h2>
        </div>

        <div className="panel">
          <span>Low Stock Products</span>
          <h2>{loading ? "..." : lowStock.length}</h2>
        </div>
      </section>

      {loading ? (
        <section className="panel">
          <p>Loading your business analytics...</p>
        </section>
      ) : (
        <>
          <section className="analytics-grid">
            <div className="panel analytics-chart">
              <h3>Monthly Revenue</h3>
              <p>Revenue generated from recorded sales</p>

              {sales.length === 0 ? (
                <div className="analytics-empty">
                  No sales data available yet.
                </div>
              ) : (
                <div className="revenue-bars">
                  {monthlyRevenue.map((month) => (
                    <div className="revenue-bar-item" key={month.key}>
                      <strong>{money(month.revenue)}</strong>

                      <div className="revenue-bar-track">
                        <div
                          className="revenue-bar"
                          style={{
                            height: `${(month.revenue / maxRevenue) * 100}%`,
                          }}
                        />
                      </div>

                      <small>{month.label}</small>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="panel">
              <h3>Best-Selling Products</h3>
              <p>Products ranked by units sold</p>

              {bestSelling.length === 0 ? (
                <div className="analytics-empty">
                  No sales recorded yet.
                </div>
              ) : (
                bestSelling.map(([name, quantity], index) => (
                  <div className="best-selling-item" key={name}>
                    <div className="product-rank">{index + 1}</div>
                    <strong>{name}</strong>
                    <span>{quantity} sold</span>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="analytics-grid">
            <div className="panel">
              <h3>Stock Movement Summary</h3>
              <p>Recorded inventory activity</p>

              <div className="movement-stat">
                <span>Stock In Records</span>
                <strong>{stockIn.length}</strong>
              </div>

              <div className="movement-stat">
                <span>Stock Out Records</span>
                <strong>{stockOut.length}</strong>
              </div>

              <div className="movement-stat">
                <span>Units Received</span>
                <strong>
                  {stockIn.reduce(
                    (sum, item) => sum + Number(item.quantity || 0),
                    0
                  )}
                </strong>
              </div>

              <div className="movement-stat">
                <span>Units Dispatched</span>
                <strong>
                  {stockOut.reduce(
                    (sum, item) => sum + Number(item.quantity || 0),
                    0
                  )}
                </strong>
              </div>
            </div>

            <div className="panel">
              <h3>Low Stock Report</h3>
              <p>Products requiring attention</p>

              {lowStock.length === 0 ? (
                <div className="analytics-empty">
                  No low-stock products.
                </div>
              ) : (
                lowStock.map((product) => (
                  <div className="low-stock-item" key={product.id}>
                    <strong>{product.name}</strong>
                    <span className="stock-low">
                      {product.quantity} left
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>
        </>
      )}
    </main>
  );
}

