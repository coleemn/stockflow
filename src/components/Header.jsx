
export default function Header({ onMenuClick }) {
  return (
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
          <h2>Dashboard</h2>
          <p>Welcome back! Here's what's happening today.</p>
        </div>
      </div>

      <div className="header-actions">
        <button className="notification" aria-label="Notifications">
          ♧
        </button>

        <button className="add-button">
          + Add Product
        </button>
      </div>
    </header>
  );
}
