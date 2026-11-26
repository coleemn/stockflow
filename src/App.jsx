import { useState, useEffect, useRef } from "react";
import { supabase } from "./lib/supabase";

import Sidebar from "./components/Sidebar";
import Dashboard from "./pages/Dashboard";
import Inventory from "./pages/Inventory";
import StockMovements from "./pages/StockMovements";
import Sales from "./pages/Sales";
import Analytics from "./pages/Analytics";
import Settings from "./pages/Settings";
import Auth from "./pages/Auth";
import BusinessSetup from "./pages/BusinessSetup";

import "./App.css";

function App() {
  const [activePage, setActivePage] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem("stockflow-theme") === "dark");
  const [session, setSession] = useState(undefined);
  const [membership, setMembership] = useState(null);
  const [fullName, setFullName] = useState("");
  const [businessStatus, setBusinessStatus] = useState("idle");
  const [businessError, setBusinessError] = useState("");
  const invitationRequestRef = useRef({ key: null, promise: null });

  useEffect(() => {
    document.documentElement.dataset.theme = darkMode ? "dark" : "light";
    localStorage.setItem("stockflow-theme", darkMode ? "dark" : "light");
  }, [darkMode]);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    async function checkBusinessMembership() {
      if (!session) {
        setMembership(null);
        setFullName("");
        setBusinessStatus("idle");
        return;
      }

      setBusinessStatus("loading");
      setBusinessError("");

      const invitationToken = new URLSearchParams(window.location.search).get("invite");

      if (invitationToken) {
        const invitationKey = `${session.user.id}:${invitationToken}`;

        if (invitationRequestRef.current.key !== invitationKey) {
          invitationRequestRef.current = {
            key: invitationKey,
            promise: supabase.rpc("accept_staff_invitation", {
              p_token: invitationToken,
            }).then(({ error }) => {
              if (error) throw error;
            }),
          };
        }

        try {
          await invitationRequestRef.current.promise;

          const url = new URL(window.location.href);
          url.searchParams.delete("invite");
          window.history.replaceState(
            {},
            "",
            url.pathname + url.search + url.hash
          );
        } catch (error) {
          if (invitationRequestRef.current.key === invitationKey) {
            invitationRequestRef.current = { key: null, promise: null };
          }

          setBusinessError(error.message || "Unable to accept invitation.");
          setBusinessStatus("error");
          return;
        }
      }

      const [membershipResult, profileResult] = await Promise.all([
        supabase
          .from("business_members")
          .select("business_id, role")
          .eq("user_id", session.user.id)
          .limit(1)
          .maybeSingle(),
        supabase
          .from("profiles")
          .select("full_name")
          .eq("id", session.user.id)
          .maybeSingle(),
      ]);

      if (membershipResult.error) {
        setBusinessError(membershipResult.error.message);
        setBusinessStatus("error");
        return;
      }

      setMembership(membershipResult.data);
      setFullName(
        profileResult.data?.full_name ||
        session.user.user_metadata?.full_name ||
        ""
      );
      setBusinessStatus(membershipResult.data ? "ready" : "needs_setup");
    }

    checkBusinessMembership();
  }, [session]);

  function navigateTo(page) {
    setActivePage(page);
    setSidebarOpen(false);
  }

  async function handleLogout() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      alert("Unable to log out: " + error.message);
      return;
    }

    setSession(null);
    setMembership(null);
    setFullName("");
    setActivePage("dashboard");
    setSidebarOpen(false);
    setBusinessStatus("idle");
    setBusinessError("");
  }

  function handleBusinessCreated(businessId) {
    setMembership({
      business_id: businessId,
      role: "owner",
    });
    setBusinessStatus("ready");
  }

  const menuClick = () => setSidebarOpen(true);

  if (session === undefined) {
    return <div style={{ padding: "40px" }}>Loading StockFlow...</div>;
  }

  if (!session) {
    return <Auth onAuthenticated={setSession} />;
  }

  if (businessStatus === "loading" || businessStatus === "idle") {
    return <div style={{ padding: "40px" }}>Preparing your business...</div>;
  }

  if (businessStatus === "error") {
    return (
      <main style={{ padding: "40px" }}>
        <h2>We couldn't load your business.</h2>
        <p>{businessError}</p>
        <button onClick={() => setSession({ ...session })}>
          Try again
        </button>
      </main>
    );
  }

  if (businessStatus === "needs_setup") {
    return <BusinessSetup onCreated={handleBusinessCreated} />;
  }

  return (
    <div
      className={`app-layout ${sidebarOpen ? "sidebar-open" : ""}`}
      data-business-id={membership?.business_id}
    >
      <button
        className="sidebar-backdrop"
        onClick={() => setSidebarOpen(false)}
        aria-label="Close navigation"
      />

      <Sidebar
        activePage={activePage}
        onNavigate={navigateTo}
        onLogout={handleLogout}
        fullName={fullName}
        role={membership.role}
      />

      {activePage === "dashboard" && (
        <Dashboard onMenuClick={menuClick} businessId={membership.business_id}
          role={membership.role} />
      )}

      {activePage === "inventory" && (
        <Inventory
          onMenuClick={menuClick}
          businessId={membership.business_id}
          role={membership.role}
        />
      )}

      {activePage === "movements" && (
        <StockMovements
          onMenuClick={menuClick}
          businessId={membership.business_id}
          role={membership.role}
          role={membership.role}
        />
      )}

      {activePage === "sales" && (
        <Sales
          onMenuClick={menuClick}
          businessId={membership.business_id}
          role={membership.role}
        />
      )}

      {activePage === "analytics" && (
        <Analytics onMenuClick={menuClick} businessId={membership.business_id}
          role={membership.role} />
      )}

      {activePage === "settings" && (
        <Settings
          businessId={membership.business_id}
          role={membership.role}
          session={session}
          role={membership.role}
          darkMode={darkMode}
          onToggleTheme={() => setDarkMode((current) => !current)}
        />
      )}

      {!["dashboard", "inventory", "movements", "sales", "analytics", "settings"].includes(activePage) && (
        <main className="main-content">
          <h2>Coming Soon</h2>
          <p>This module is under development.</p>
        </main>
      )}
    </div>
  );
}

export default App;


