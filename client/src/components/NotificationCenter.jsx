import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { apiFetch } from '../lib/api'
import { supabase } from '../lib/supabase'

function formatTime(value) {
  return new Date(value).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

export default function NotificationCenter({ userId }) {
  const [notifications, setNotifications] = useState([])
  const [open, setOpen] = useState(false)
  const [toast, setToast] = useState(null)
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const loaded = useRef(false)
  const seenIds = useRef(new Set())

  useEffect(() => {
    let active = true

    async function refresh() {
      try {
        const items = await apiFetch('/academy/notifications')
        if (!active) return
        const newUnread = loaded.current
          ? items.find((item) => !item.read_at && !seenIds.current.has(item.id))
          : null
        items.forEach((item) => seenIds.current.add(item.id))
        if (newUnread) {
          setToast(newUnread)
          if ('Notification' in window && Notification.permission === 'granted') {
            new Notification(newUnread.title, { body: newUnread.body })
          }
        }
        loaded.current = true
        setNotifications(items)
        setError('')
      } catch (requestError) {
        if (active) {
          console.error('Could not load academy notifications.', requestError)
          setError('Notifications are temporarily unavailable.')
        }
      }
    }

    void refresh()
    const timer = window.setInterval(refresh, 120000)
    const channel = supabase
      .channel(`academy-notifications-${userId}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'notifications',
        filter: `profile_id=eq.${userId}`,
      }, refresh)
      .subscribe((status, channelError) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.error('Notification live updates could not connect.', channelError)
        }
      })
    const onFocus = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onFocus)
    return () => {
      active = false
      window.clearInterval(timer)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onFocus)
      void supabase.removeChannel(channel)
    }
  }, [userId])

  async function markAllRead() {
    try {
      await apiFetch('/academy/notifications/read-all', { method: 'PATCH' })
      setNotifications((items) => items.map((item) => ({ ...item, read_at: item.read_at || new Date().toISOString() })))
      setError('')
    } catch (requestError) {
      console.error('Could not mark academy notifications as read.', requestError)
      setError('Could not mark notifications as read.')
    }
  }

  async function openNotification(notification) {
    try {
      if (!notification.read_at) {
        await apiFetch(`/academy/notifications/${notification.id}/read`, { method: 'PATCH' })
        setNotifications((items) => items.map((item) => item.id === notification.id
          ? { ...item, read_at: new Date().toISOString() }
          : item))
      }
      setOpen(false)
      setToast(null)
      navigate(notification.link || '/dashboard')
    } catch (requestError) {
      console.error('Could not open academy notification.', requestError)
      setError('Could not open this notification. Please try again.')
    }
  }

  async function enableBrowserAlerts() {
    if (!('Notification' in window)) {
      setError('This browser does not support desktop notifications.')
      return
    }
    try {
      const permission = await Notification.requestPermission()
      if (permission !== 'granted') setError('Browser alerts were not enabled.')
      else setError('')
    } catch (requestError) {
      console.error('Could not request browser notification permission.', requestError)
      setError('Could not enable browser alerts.')
    }
  }

  const unreadCount = notifications.filter((item) => !item.read_at).length

  return (
    <div className="notification-center">
      <button
        type="button"
        className="notification-toggle"
        aria-expanded={open}
        aria-controls="notification-inbox"
        onClick={() => setOpen((value) => !value)}
      >
        Inbox {unreadCount > 0 && <span className="notification-count">{unreadCount > 99 ? '99+' : unreadCount}</span>}
      </button>
      {open && (
        <section className="notification-menu" id="notification-inbox" aria-label="Notification inbox">
          <div className="notification-menu-heading">
            <strong>Notifications</strong>
            {unreadCount > 0 && (
              <button type="button" className="notification-mark-read" onClick={markAllRead}>
                Mark all read
              </button>
            )}
          </div>
          <button type="button" className="notification-browser-toggle" onClick={enableBrowserAlerts}>
            Enable browser pop-ups
          </button>
          {error && <p className="notification-error" role="status">{error}</p>}
          <div className="notification-list">
            {notifications.length === 0 ? (
              <p className="notification-empty">You’re all caught up.</p>
            ) : notifications.map((item) => (
              <button
                type="button"
                className={`notification-item ${item.read_at ? '' : 'is-unread'}`}
                key={item.id}
                onClick={() => openNotification(item)}
              >
                <strong>{item.title}</strong>
                <span>{item.body}</span>
                <time dateTime={item.created_at}>{formatTime(item.created_at)}</time>
              </button>
            ))}
          </div>
        </section>
      )}
      {toast && (
        <button type="button" className="notification-toast" onClick={() => openNotification(toast)}>
          <strong>{toast.title}</strong>
          <span>{toast.body}</span>
          <span className="notification-dismiss">Dismiss</span>
        </button>
      )}
    </div>
  )
}
