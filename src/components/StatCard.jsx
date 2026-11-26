export default function StatCard({
  title,
  value,
  change,
  icon,
  trend = "up",
  description = "from last month",
}) {
  return (
    <article className="stat-card">
      <div className="stat-top">
        <span className="stat-title">{title}</span>
        <span className="stat-icon">{icon}</span>
      </div>

      <h2 className="stat-value">{value}</h2>

      <p className="stat-description">
        <span className={trend === "up" ? "positive" : "negative"}>
          {change}
        </span>
        {" "}{description}
      </p>
    </article>
  );
}
