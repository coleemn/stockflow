const menuItems = [
  { icon: "?", label: "Dashboard", id: "dashboard" },
  { icon: "?", label: "Inventory", id: "inventory" },
  { icon: "?", label: "Stock Movements", id: "movements" },
  { icon: "?", label: "Sales", id: "sales" },
  { icon: "?", label: "Analytics", id: "analytics" },
];

export default function Sidebar({
  activePage,
  onNavigate,
  onLogout,
  fullName,
  role,
}) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-icon">S</div>
        <span>StockFlow</span>
      </div>

      <p className="menu-label">MAIN MENU</p>

      <nav>
        {menuItems.map((item) => (
          <button
            key={item.id}
            className={`nav-item ${activePage === item.id ? "active" : ""}`}
            onClick={() => onNavigate(item.id)}
          >
            <span className="nav-icon">{item.icon}</span>
            {item.label}
          </button>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <button
          className={`nav-item ${activePage === "settings" ? "active" : ""}`}
          onClick={() => onNavigate("settings")}
        >
          <span className="nav-icon">?</span>
          Settings
        </button>

        <div className="profile">
          <div className="avatar">
            {(fullName || "U").charAt(0).toUpperCase()}
          </div>
          <div>
            <strong>{fullName || "StockFlow User"}</strong>
            <small>{role || "Member"}</small>
          </div>
        </div>

        <button
          className="nav-item logout-button"
          onClick={() => {
            if (window.confirm("Are you sure you want to log out?")) {
              onLogout();
            }
          }}
        >
          <span className="nav-icon">?</span>
          Logout
        </button>
      </div>
    </aside>
  );
}
