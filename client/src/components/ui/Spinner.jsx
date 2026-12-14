import { forwardRef } from 'react'

export const Spinner = forwardRef(({ size = 'md', className = '', ...props }, ref) => (
  <span
    ref={ref}
    className={`ui-spinner ui-spinner--${size} ${className}`}
    role="status"
    aria-label="Loading"
    {...props}
  />
))

Spinner.displayName = 'Spinner'
