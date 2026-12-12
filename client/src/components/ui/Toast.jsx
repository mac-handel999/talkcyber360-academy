import { createPortal, useCallback, useEffect, useRef, useState } from 'react'

export function Toast({ open = true, title, description, variant = 'info', duration = 4000, onClose }) {
  const [visible, setVisible] = useState(open)
  const timerRef = useRef(null)

  useEffect(() => {
    setVisible(open)
  }, [open])

  const dismiss = useCallback(() => {
    setVisible(false)
    onClose?.()
  }, [onClose])

  useEffect(() => {
    if (!visible) return
    timerRef.current = window.setTimeout(() => {
      setVisible(false)
      onClose?.()
    }, duration)
    return () => window.clearTimeout(timerRef.current)
  }, [visible, duration, onClose])

  if (!visible) return null

  return createPortal(
    <div className={`ui-toast ui-toast--${variant}`} role="status" aria-live="polite">
      <div>
        {title && <h3 className="ui-toast__title">{title}</h3>}
        {description && <p className="ui-toast__description">{description}</p>}
      </div>
      <button type="button" className="ui-toast__close" aria-label="Dismiss" onClick={dismiss}>
        &times;
      </button>
    </div>,
    document.body
  )
}

Toast.displayName = 'Toast'

export function ToastContainer() {
  return <div className="ui-toast-container" aria-hidden="true" />
}

ToastContainer.displayName = 'ToastContainer'

export function useToast() {
  const show = useCallback(({ title, description, variant = 'info', duration = 4000 }) => {
    // Consumers render <Toast open={...} /> controlled by their own state.
    // This hook is a placeholder for integration; returns a no-op show.
    return { title, description, variant, duration }
  }, [])
  return { show }
}
