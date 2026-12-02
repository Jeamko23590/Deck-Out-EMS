import { useEffect, useMemo, useState } from 'react'
import type { Tournament } from '../types'
import { scheduledTournament } from '../lib/events'

export function useScheduledTournaments(tournaments: Tournament[]): Tournament[] {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const refresh = () => setNow(Date.now())
    const timer = window.setInterval(refresh, 30_000)
    window.addEventListener('focus', refresh)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [])
  return useMemo(() => tournaments.map((event) => scheduledTournament(event, now)), [tournaments, now])
}
