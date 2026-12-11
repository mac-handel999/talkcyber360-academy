import { useEffect, useRef } from 'react'
import { supabase } from '../lib/supabase'

export default function useAcademyRealtime(onChange, { channelName, userId, includePrivateSchedule = false }) {
  const callbackRef = useRef(onChange)

  useEffect(() => {
    callbackRef.current = onChange
  }, [onChange])

  useEffect(() => {
    if (!userId) return undefined

    let timer
    const refresh = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => callbackRef.current(), 180)
    }

    let channel = supabase
      .channel(channelName)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'academy_live_events',
      }, refresh)

    if (includePrivateSchedule) {
      channel = channel.on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'personal_study_schedule',
        filter: `student_id=eq.${userId}`,
      }, refresh)
    }

    channel.subscribe((status, error) => {
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        console.error('Academy live updates could not connect.', error)
      }
    })

    const onFocus = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onFocus)

    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onFocus)
      void supabase.removeChannel(channel)
    }
  }, [channelName, includePrivateSchedule, userId])
}
