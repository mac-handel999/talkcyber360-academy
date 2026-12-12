import { forwardRef, useCallback } from 'react'

export const Drawer = forwardRef(
  ({ open, onOpenChange, side = 'right', children, className, ...props }, ref) => {
    const handleClose = useCallback(() => onOpenChange(false), [onOpenChange])
    const handleKeyDown = useCallback(
      (e) => {
        if (e.key === 'Escape') handleClose()
      },
      [handleClose]
    )

    if (!open) return null

    return (
      <>
        <div className="ui-drawer-overlay" onClick={handleClose} onKeyDown={handleKeyDown} role="presentation" />
        <div
          ref={ref}
          className={`ui-drawer ${className || ''}`}
          data-side={side}
          data-open={true}
          role="dialog"
          aria-modal="true"
          onClick={(e) => e.stopPropagation()}
          onKeyDown={handleKeyDown}
          {...props}
        >
          {children}
        </div>
      </>
    )
  }
)

Drawer.displayName = 'Drawer'

export const DrawerHeader = ({ title, onClose, className }) => (
  <div className={`ui-drawer__header ${className || ''}`}>
    <h2 className="ui-drawer__title">{title}</h2>
    <button type="button" className="ui-drawer__close" aria-label="Close" onClick={onClose}>
      &times;
    </button>
  </div>
)
DrawerHeader.displayName = 'Drawer.Header'

export const DrawerBody = ({ children, className }) => <div className={`ui-drawer__body ${className || ''}`}>{children}</div>
DrawerBody.displayName = 'Drawer.Body'

export const DrawerFooter = ({ children, className }) => <div className={`ui-drawer__footer ${className || ''}`}>{children}</div>
DrawerFooter.displayName = 'Drawer.Footer'
