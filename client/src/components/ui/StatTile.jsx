export const StatTile = ({ label, value, trend, icon }) => (
  <section className="ui-stat-tile" aria-label={label}>
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
      <p className="ui-stat-tile__label">{label}</p>
      {icon && <span aria-hidden="true" style={{ fontSize: '1.25rem', opacity: 0.6 }}>{icon}</span>}
    </div>
    <p className="ui-stat-tile__value">{value}</p>
    {trend && (
      <p className={`ui-stat-tile__trend ui-stat-tile__trend--${trend.dir || 'neutral'}`}>
        {trend.icon !== false && <span aria-hidden="true">{trend.dir === 'up' ? '▲' : trend.dir === 'down' ? '▼' : '–'}</span>}
        {trend.label}
      </p>
    )}
  </section>
)

StatTile.displayName = 'StatTile'
