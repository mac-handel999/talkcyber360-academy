import { forwardRef } from 'react'

export const Card = forwardRef(({ children, className, raised, hoverable, ...props }, ref) => (
  <div
    ref={ref}
    className={`ui-card ${raised ? 'ui-card--raised' : ''} ${hoverable ? 'ui-card--hoverable' : ''} ${className || ''}`}
    {...props}
  >
    {children}
  </div>
))

export const CardBody = ({ children, className }) => (
  <div className={`ui-card__body ${className || ''}`}>{children}</div>
)

export const CardFooter = ({ children, className }) => (
  <div className={`ui-card__footer ${className || ''}`}>{children}</div>
)

Card.displayName = 'Card'
CardBody.displayName = 'Card.Body'
CardFooter.displayName = 'Card.Footer'
