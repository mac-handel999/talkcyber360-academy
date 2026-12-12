import { useState, useRef, useEffect, forwardRef } from 'react'

export const Dropdown = forwardRef(({ children, trigger, align = 'right', className, ...props }, ref) => {
  const [open, setOpen] = useState(false)
  const anchorRef = useRef(null)
  const contentRef = useRef(null)

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (anchorRef.current && !anchorRef.current.contains(e.target) && contentRef.current && !contentRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    const handleKey = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('mousedown', handleClickOutside)
    window.addEventListener('keydown', handleKey)
    return () => {
      window.removeEventListener('mousedown', handleClickOutside)
      window.removeEventListener('keydown', handleKey)
    }
  }, [])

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
          setOpen((prev) => !prev)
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
