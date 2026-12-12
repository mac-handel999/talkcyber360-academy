import { forwardRef } from 'react'
import './Button.css'

export const Button = forwardRef(({ variant = 'primary', size = 'md', disabled, loading, fullWidth, className, children, ...props }, ref) => (
  <button
    ref={ref}
    type="button"
    disabled={disabled || loading}
    className={`ui-button ui-button--${variant} ui-button--${size} ${fullWidth ? 'ui-button--full' : ''} ${className || ''}`}
    {...props}
  >
    {loading && <span className="ui-button__spinner" aria-hidden="true" />}
    {children}
  </button>
))

Button.displayName = 'Button'
