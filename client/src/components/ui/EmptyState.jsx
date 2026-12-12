export const EmptyState = ({ icon = '◈', title, description, action, className }) => (
  <section className={`ui-empty-state ${className || ''}`} aria-label={title}>
    <span className="ui-empty-state__icon" aria-hidden="true">{icon}</span>
    {title && <h2 className="ui-empty-state__title">{title}</h2>}
    {description && <p className="ui-empty-state__description">{description}</p>}
    {action && <div className="ui-empty-state__actions">{action}</div>}
  </section>
)

EmptyState.displayName = 'EmptyState'
