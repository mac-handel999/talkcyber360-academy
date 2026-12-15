import { forwardRef } from 'react'

export const Button = forwardRef(({ variant = 'primary', size = 'md', disabled, loading, fullWidth, className, children, asChild, ...props }, ref) => {
  if (asChild) {
    return (
      <span
        ref={ref}
        className={`ui-button ui-button--${variant} ui-button--${size} ${fullWidth ? 'ui-button--full' : ''} ${className || ''}`}
        {...props}
      >
        {loading && <span className="ui-button__spinner" aria-hidden="true" />}
        {children}
      </span>
    )
  }

  return (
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
  )
})

Button.displayName = 'Button'
