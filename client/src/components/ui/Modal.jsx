import { forwardRef, useCallback } from 'react'

export const Modal = forwardRef(({ open, onOpenChange, children, className, ...props }, ref) => {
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
      <div
        className="ui-modal-overlay"
        onClick={handleClose}
        onKeyDown={handleKeyDown}
        role="presentation"
      />
      <div
        ref={ref}
        className={`ui-modal ${className || ''}`}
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
})

Modal.displayName = 'Modal'

export const ModalHeader = ({ title, onClose, className }) => (
  <div className={`ui-modal__header ${className || ''}`}>
    <h2 className="ui-modal__title">{title}</h2>
    <button type="button" className="ui-modal__close" aria-label="Close" onClick={onClose}>
      &times;
    </button>
  </div>
)
ModalHeader.displayName = 'Modal.Header'

export const ModalBody = ({ children, className }) => <div className={`ui-modal__body ${className || ''}`}>{children}</div>
ModalBody.displayName = 'Modal.Body'

export const ModalFooter = ({ children, className }) => <div className={`ui-modal__footer ${className || ''}`}>{children}</div>
ModalFooter.displayName = 'Modal.Footer'
