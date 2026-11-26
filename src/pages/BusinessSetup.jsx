import { useState } from "react";
import { supabase } from "../lib/supabase";

export default function BusinessSetup({ onCreated }) {
  const [businessName, setBusinessName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const { data, error } = await supabase.rpc(
        "create_business_for_current_user",
        { p_name: businessName.trim() }
      );

      if (error) throw error;

      onCreated(data);
    } catch (err) {
      setError(err.message || "Could not create your business.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-brand">
          <div className="auth-brand-icon">S</div>
          <h1>StockFlow</h1>
        </div>

        <p className="auth-tagline">Run your business smarter.</p>

        <h2>Set up your business</h2>

        <p className="auth-description">
          Give your business a name to get started with StockFlow.
        </p>

        <form onSubmit={handleSubmit}>
          <div className="auth-field">
            <label htmlFor="businessName">Business name</label>
            <input
              id="businessName"
              type="text"
              placeholder="e.g. Collins Electronics"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              required
            />
          </div>

          {error && <p className="auth-error">{error}</p>}

          <button
            className="auth-submit"
            type="submit"
            disabled={loading}
          >
            {loading ? "Setting up..." : "Create my business"}
          </button>
        </form>
      </section>
    </main>
  );
}
