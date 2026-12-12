import { useState, useRef, useEffect, forwardRef } from 'react'

export const Dropdown = forwardRef(({ children, trigger, align = 'right', className, open: openProp, onOpenChange, ...props }, ref) => {
  const [open, setOpen] = useState(!!openProp)
  const anchorRef = useRef(null)
  const contentRef = useRef(null)

  useEffect(() => {
    setOpen(!!openProp)
  }, [openProp])

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (anchorRef.current && !anchorRef.current.contains(e.target) && contentRef.current && !contentRef.current.contains(e.target)) {
        setOpen(false)
        onOpenChange?.(false)
      }
    }
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false)
        onOpenChange?.(false)
      }
    }
    window.addEventListener('mousedown', handleClickOutside)
    window.addEventListener('keydown', handleKey)
    return () => {
      window.removeEventListener('mousedown', handleClickOutside)
      window.removeEventListener('keydown', handleKey)
    }
  }, [openProp, onOpenChange])

  return (
    <div className="ui-dropdown" ref={ref} {...props}>
      <button
        ref={anchorRef}
        type="button"
        className="ui-dropdown__trigger"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={(e) => {
          e.stopPropagation()
          const next = !open
          setOpen(next)
          onOpenChange?.(next)
        }}
      >
        {trigger}
      </button>
      {open && (
        <div ref={contentRef} className={`ui-dropdown__content ui-dropdown__content--${align}`}>
          {children}
        </div>
      )}
    </div>
  )
})

Dropdown.displayName = 'Dropdown'

export const DropdownItem = ({ children, onClick, disabled, className, ...props }) => (
  <button
    type="button"
    disabled={disabled}
    className={`ui-dropdown__item ${disabled ? 'ui-dropdown__item--disabled' : ''} ${className || ''}`}
    onClick={onClick}
    {...props}
  >
    {children}
  </button>
)

DropdownItem.displayName = 'Dropdown.Item'

export const DropdownDivider = () => <div className="ui-dropdown__item ui-dropdown__item--divider" aria-hidden="true" />
DropdownDivider.displayName = 'Dropdown.Divider'
