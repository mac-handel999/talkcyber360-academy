import { forwardRef } from 'react'

export const ProgressBar = forwardRef(({ value = 0, max = 100, className, label, striped, animated, ...props }, ref) => {
  const percent = Math.min(100, Math.max(0, (value / max) * 100))
  return (
    <div
      ref={ref}
      className={`ui-progress-bar ${className || ''}`}
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={max}
      {...props}
    >
      <div
        className={`ui-progress-bar__track ${striped ? 'ui-progress-bar__track--striped' : ''} ${animated ? 'ui-progress-bar__track--animated' : ''}`}
        style={{ width: `${percent}%` }}
      />
      {label !== undefined && <span className="ui-progress-bar__label">{label}</span>}
    </div>
  )
})

ProgressBar.displayName = 'ProgressBar'

export const ProgressRing = forwardRef(({ value = 0, max = 100, size = 64, thickness = 6, className, label, ...props }, ref) => {
  const radius = (size - thickness) / 2
  const circumference = 2 * Math.PI * radius
  const dasharray = circumference
  const dashoffset = circumference * (1 - Math.min(100, Math.max(0, value)) / 100)
  const percent = Math.round(Math.min(100, Math.max(0, (value / max) * 100)))
  return (
    <div ref={ref} className={`ui-progress-ring ${className || ''}`} style={{ '--ring-size': `${size}px`, '--ring-thickness': `${thickness}px` }} {...props}>
      <svg viewBox="0 0 100 100">
        <circle className="ui-progress-ring__track" cx="50" cy="50" r={radius} />
        <circle
          className="ui-progress-ring__circle"
          cx="50"
          cy="50"
          r={radius}
          strokeDasharray={dasharray}
          strokeDashoffset={dashoffset}
        />
      </svg>
      <span className="ui-progress-ring__label">{label !== undefined ? label : percent}%</span>
    </div>
  )
})

ProgressRing.displayName = 'ProgressRing'
