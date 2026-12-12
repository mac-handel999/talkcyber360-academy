import { forwardRef } from 'react'

export const Badge = forwardRef(({ variant = 'default', className, children, ...props }, ref) => (
  <span
    ref={ref}
    className={`ui-badge ui-badge--${variant} ${className || ''}`}
    {...props}
  >
    {children}
  </span>
))

Badge.displayName = 'Badge'

export const Tag = forwardRef(({ className, children, ...props }, ref) => (
  <span
    ref={ref}
    className={`ui-tag ${className || ''}`}
    {...props}
  >
    {children}
  </span>
))

Tag.displayName = 'Tag'
