import { forwardRef } from 'react'

export const Avatar = forwardRef(({ src, alt, size = 'md', className, status, ...props }, ref) => {
  return (
    <div ref={ref} className={`ui-avatar ui-avatar--${size} ${status ? 'ui-avatar--status' : ''} ${className || ''}`} {...props}>
      {src ? <img src={src} alt={alt || ''} loading="lazy" /> : <span className="ui-avatar__fallback">{alt ? alt.charAt(0).toUpperCase() : '?'}</span>}
      {status && <span className="ui-avatar__status-dot" aria-hidden="true" />}
    </div>
  )
})

Avatar.displayName = 'Avatar'
