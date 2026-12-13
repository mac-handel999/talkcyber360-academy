import React, { useState, useCallback, useId, forwardRef, createContext, useContext } from 'react'

const TabsContext = createContext(null)

export const Tabs = forwardRef(({ defaultValue, value, onValueChange, children, className, ...props }, ref) => {
  const [active, setActive] = useState(defaultValue)
  const handleChange = useCallback((val) => {
    setActive(val)
    onValueChange?.(val)
  }, [onValueChange])
  const current = value !== undefined ? value : active

  return (
    <TabsContext.Provider value={{ current, onChange: handleChange }}>
      <div ref={ref} className={`ui-tabs ${className || ''}`} {...props}>
        <div className="ui-tablist" role="tablist">
          {React.Children.map(children, (child) => {
            if (!React.isValidElement(child) || child.type?.displayName !== 'Tab') return child
            return React.cloneElement(child, {
              selected: child.props.value === current,
            })
          })}
        </div>
        {React.Children.map(children, (child) => {
          if (!React.isValidElement(child) || child.type?.displayName !== 'TabPanel') return child
          return React.cloneElement(child, { selected: child.props.value === current })
        })}
      </div>
    </TabsContext.Provider>
  )
})

Tabs.displayName = 'Tabs'

export const Tab = forwardRef(({ value, children, selected, className, ...props }, ref) => {
  const { onChange } = useContext(TabsContext)
  const id = useId()
  const isActive = selected === true
  return (
    <button
      ref={ref}
      type="button"
      role="tab"
      aria-selected={isActive}
      aria-controls={`tabpanel-${id}`}
      id={`tab-${id}`}
      data-state={isActive ? 'active' : 'inactive'}
      onClick={() => { if (onChange) onChange(value) }}
      className={`ui-tab ${isActive ? 'ui-tab-active' : ''} ${className || ''}`}
      {...props}
    >
      {children}
    </button>
  )
})
Tab.displayName = 'Tab'

export const TabPanel = forwardRef(({ children, selected, className, ...props }, ref) => {
  const id = useId()
  return (
    <div
      ref={ref}
      role="tabpanel"
      id={`tabpanel-${id}`}
      aria-labelledby={`tab-${id}`}
      hidden={!selected}
      className={`ui-tabpanel ${selected ? '' : 'ui-tabpanel-hidden'} ${className || ''}`}
      {...props}
    >
      {selected ? children : null}
    </div>
  )
})
TabPanel.displayName = 'TabPanel'
