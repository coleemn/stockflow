import "./Auth.css";
import { useState } from "react";
import { supabase } from "../lib/supabase";

export default function Auth({ onAuthenticated }) {
  const [mode, setMode] = useState("signup");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);

    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: fullName.trim() },
            ...(new URLSearchParams(window.location.search).get("invite")
              ? {
                  emailRedirectTo: `${window.location.origin}${window.location.pathname}?invite=${encodeURIComponent(
                    new URLSearchParams(window.location.search).get("invite")
                  )}`,
                }
              : {}),
          },
        });

        if (error) throw error;

        if (data.session) {
          onAuthenticated(data.session);
        } else {
          setMessage(
            "Account created! Check your email and verify your address before signing in."
          );
        }
      } else {
        const { data, error } =
          await supabase.auth.signInWithPassword({
            email,
            password,
          });

        if (error) throw error;
        onAuthenticated(data.session);
      }
    } catch (err) {
      setError(err.message || "Something went wrong.");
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

        <h2>
          {mode === "signup" ? "Create your account" : "Welcome back"}
        </h2>

        <p className="auth-description">
          {mode === "signup"
            ? "Get started with smarter business management."
            : "Sign in to continue to your business dashboard."}
        </p>

        <form onSubmit={handleSubmit}>
          {mode === "signup" && (
            <div className="auth-field">
              <label htmlFor="fullName">Full name</label>
              <input
                id="fullName"
                type="text"
                placeholder="Your full name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>
          )}

          <div className="auth-field">
            <label htmlFor="email">Email address</label>
            <input
              id="email"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="auth-field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              placeholder="At least 8 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={8}
              required
            />
          </div>

          {error && <p className="auth-error">{error}</p>}
          {message && <p className="auth-message">{message}</p>}

          <button
            className="auth-submit"
            type="submit"
            disabled={loading}
          >
            {loading
              ? "Please wait..."
              : mode === "signup"
                ? "Create account"
                : "Sign in"}
          </button>
        </form>

        <p className="auth-switch">
          {mode === "signup"
            ? "Already have an account?"
            : "Don't have an account?"}

          <button
            type="button"
            onClick={() => {
              setMode(mode === "signup" ? "signin" : "signup");
              setError("");
              setMessage("");
            }}
          >
            {mode === "signup" ? "Sign in" : "Create account"}
          </button>
        </p>
      </section>
    </main>
  );
}

