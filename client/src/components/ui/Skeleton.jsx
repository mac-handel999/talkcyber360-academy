export const Skeleton = ({ className, circle, text, lg, avatar, button, style, ...props }) => {
  const classes = [
    'ui-skeleton',
    circle && 'ui-skeleton--circle',
    text && 'ui-skeleton--text',
    lg && 'ui-skeleton--text--lg',
    avatar && 'ui-skeleton--avatar',
    button && 'ui-skeleton--button',
    className,
  ].filter(Boolean).join(' ')
  return <span className={classes} aria-hidden="true" style={style} {...props} />
}

Skeleton.displayName = 'Skeleton'
