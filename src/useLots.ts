import { useEffect, useMemo, useState } from 'react';
import { fetchLots } from './api';
import { ageLots } from './parking';
import { usePoll } from './usePoll';

const POLL_MS = 15_000; // the number on the map must follow within 60 seconds (NFR-03)

export function useLots() {
  const { data, at, failed, reload } = usePoll(fetchLots, POLL_MS);
  // Time goes on without an answer too: old numbers must age when the connection is lost.
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), POLL_MS);
    return () => window.clearInterval(timer);
  }, []);
  const minutes = Math.max(0, Math.floor((now - at) / 60_000));
  const lots = useMemo(() => data && ageLots(data, minutes), [data, minutes]);
  return { lots, failed, reload };
}
