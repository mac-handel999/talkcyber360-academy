/* ==========================================================================
   TalkCyber360 Academy — AnnouncementBanner
   Dismissible carousel banner above the header.
   - Supports 1+ messages with prev/next + "x/y" counter
   - "Read more" button
   - Brand gradient surface
   - Dismissal persisted per message id in localStorage (try/catch wrapped)
   ========================================================================== */

import { useCallback, useState } from 'react'
import { SvgIcon } from './ui/icons'
import ANNOUNCEMENTS from '../config/announcements'

const STORAGE_KEY = 'tc360:dismissed-announcements'

export default function AnnouncementBanner() {
  const [index, setIndex] = useState(0)
  const [dismissed, setDismissed] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw)
        if (Array.isArray(parsed)) return new Set(parsed)
      }
    } catch {
      // localStorage unavailable or unreadable — treat as nothing dismissed
    }
    return new Set()
  })

  const visible = ANNOUNCEMENTS.filter((a) => !dismissed.has(a.id))
  const item = visible[index]

  const dismiss = useCallback(() => {
    const next = new Set(dismissed)
    next.add(item?.id)
    setDismissed(next)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...next]))
    } catch {
      // localStorage unavailable — dismissal is session-only
    }
    const nextIndex = Math.min(index, Math.max(0, visible.length - 2))
    setIndex(nextIndex)
  }, [dismissed, item?.id, index, visible.length])

  const prev = useCallback(() => setIndex((i) => (i === 0 ? visible.length - 1 : i - 1)), [visible.length])
  const next = useCallback(() => setIndex((i) => (i === visible.length - 1 ? 0 : i + 1)), [visible.length])

  if (!visible.length || !item) return null

  const showNav = visible.length > 1

  return (
    <section
      className="ui-announcement"
      role="region"
      aria-label="Announcement"
    >
      <div className="ui-announcement__wrap">
        <div className="ui-announcement__content">
          <span className="ui-announcement__eyebrow">Announcement</span>
          <h3 className="ui-announcement__title">{item.title}</h3>
          <p className="ui-announcement__body">{item.body}</p>
        </div>
        <div className="ui-announcement__actions">
          {showNav && (
            <>
              <button
                type="button"
                className="ui-announcement__nav ui-announcement__nav--prev"
                onClick={prev}
                aria-label="Previous announcement"
              >
                <SvgIcon name="ChevronLeft" size={16} stroke={2} />
              </button>
              <span className="ui-announcement__counter">
                {index + 1} / {visible.length}
              </span>
              <button
                type="button"
                className="ui-announcement__nav ui-announcement__nav--next"
                onClick={next}
                aria-label="Next announcement"
              >
                <SvgIcon name="ChevronRight" size={16} stroke={2} />
              </button>
            </>
          )}
          <a
            href={item.linkHref}
            className="ui-announcement__readmore"
            rel="noreferrer"
          >
            {item.linkText} <SvgIcon name="ExternalLink" size={14} stroke={2} />
          </a>
          <button
            type="button"
            className="ui-announcement__dismiss"
            onClick={dismiss}
            aria-label="Dismiss announcement"
          >
            <SvgIcon name="X" size={16} stroke={2} />
          </button>
        </div>
      </div>
    </section>
  )
}
