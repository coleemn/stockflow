import { useCallback, useEffect, useState } from "react";
import Header from "../components/Header";
import StatCard from "../components/StatCard";
import { supabase } from "../lib/supabase";

export default function Dashboard({ onMenuClick, businessId }) {
  const [products, setProducts] = useState([]);
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    if (!businessId) return;

    setLoading(true);
    setError("");

    const [productsResult, salesResult] = await Promise.all([
      supabase
        .from("products")
        .select("id, name, category, quantity, low_stock_threshold")
        .eq("business_id", businessId)
        .eq("is_archived", false),

      supabase
        .from("sales")
        .select("id, total_amount, quantity, created_at")
        .eq("business_id", businessId)
        .order("created_at", { ascending: false }),
    ]);

    if (productsResult.error || salesResult.error) {
      setError(
        productsResult.error?.message ||
        salesResult.error?.message ||
        "Could not load dashboard data."
      );
    } else {
      setProducts(productsResult.data || []);
      setSales(salesResult.data || []);
    }

    setLoading(false);
  }, [businessId]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const money = (amount) =>
    new Intl.NumberFormat("en-KE", {
      style: "currency",
      currency: "KES",
      maximumFractionDigits: 2,
    }).format(amount || 0);

  const revenue = sales.reduce(
    (total, sale) => total + Number(sale.total_amount || 0),
    0
  );

  const lowStockProducts = products.filter(
    (product) =>
      Number(product.quantity) <=
      Number(product.low_stock_threshold ?? 5)
  );

  const lastSevenDays = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - (6 - index));

    return {
      date,
      key: `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`,
      label: date.toLocaleDateString("en-KE", {
        weekday: "short",
      }),
      amount: 0,
    };
  });

  sales.forEach((sale) => {
    const saleDate = new Date(sale.created_at);
    const key = `${saleDate.getFullYear()}-${saleDate.getMonth()}-${saleDate.getDate()}`;
    const day = lastSevenDays.find((item) => item.key === key);

    if (day) {
      day.amount += Number(sale.total_amount || 0);
    }
  });

  const maximumSales = Math.max(
    ...lastSevenDays.map((day) => day.amount),
    0
  );

  const hasData = products.length > 0 || sales.length > 0;

  return (
    <main className="main-content">
      <Header onMenuClick={onMenuClick} />

      <section className="stats-grid">
        <StatCard
          title="Total Products"
          value={loading ? "..." : products.length.toLocaleString()}
          change="Live"
          icon="▦"
          description="currently registered"
        />

        <StatCard
          title="Total Sales"
          value={loading ? "..." : money(revenue)}
          change="Live"
          icon="↗"
          description="all-time revenue"
        />

        <StatCard
          title="Low Stock Items"
          value={loading ? "..." : lowStockProducts.length}
          change={lowStockProducts.length > 0 ? "Attention" : "Good"}
          icon="⚠"
          trend={lowStockProducts.length > 0 ? "down" : "up"}
          description="below stock threshold"
        />

        <StatCard
          title="Total Orders"
          value={loading ? "..." : sales.length.toLocaleString()}
          change="Live"
          icon="▤"
          description="recorded transactions"
        />
      </section>

      {error && (
        <div className="error-message">
          {error}
          <button onClick={loadDashboard}>Try again</button>
        </div>
      )}

      {!loading && !error && !hasData && (
        <section className="panel">
          <h3>Welcome to StockFlow!</h3>
          <p>
            Your business dashboard is ready. Start by adding your
            first product in Inventory.
          </p>
        </section>
      )}

      <section className="dashboard-grid">
        <div className="panel sales-panel">
          <div className="panel-heading">
            <div>
              <h3>Sales Overview</h3>
              <p>Revenue generated over the last seven days</p>
            </div>
          </div>

          {loading ? (
            <p>Loading sales activity...</p>
          ) : (
            <>
              <div className="chart-placeholder">
                <div className="chart-bars">
                  {lastSevenDays.map((day) => {
                    const height =
                      maximumSales > 0
                        ? Math.max((day.amount / maximumSales) * 100, 4)
                        : 0;

                    return (
                      <div className="bar-group" key={day.key}>
                        <div
                          className="bar"
                          style={{ height: `${height}%` }}
                          title={money(day.amount)}
                        />
                        <small>{day.label}</small>
                      </div>
                    );
                  })}
                </div>
              </div>

              <p>
                Seven-day revenue:{" "}
                <strong>
                  {money(
                    lastSevenDays.reduce(
                      (total, day) => total + day.amount,
                      0
                    )
                  )}
                </strong>
              </p>

              {sales.length === 0 && (
                <p>No sales recorded yet. Your chart will update when you make your first sale.</p>
              )}
            </>
          )}
        </div>

        <div className="panel">
          <h3>Stock Alerts</h3>
          <p>Products running low</p>

          {loading ? (
            <p>Loading stock alerts...</p>
          ) : lowStockProducts.length === 0 ? (
            <p>No low-stock products. Your inventory is looking good!</p>
          ) : (
            lowStockProducts.map((item) => (
              <div className="alert-item" key={item.id}>
                <div>
                  <strong>{item.name}</strong>
                  <small>{item.category || "Uncategorized"}</small>
                </div>

                <span className="warning">
                  {item.quantity} left
                </span>
              </div>
            ))
          )}
        </div>
      </section>
    </main>
  );
}

