import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchLots, type Lot, type LotList } from './api';
import { ageLots } from './parking';

const POLL_MS = 15_000; // the number on the map must follow within 60 seconds (NFR-03)

interface LotsState {
  lots: Lot[] | null; // null until the first answer
  failed: boolean; // the last request did not work
  reload: () => Promise<void>;
}

export function useLots(): LotsState {
  const [answer, setAnswer] = useState<{ list: LotList; at: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(Date.now);

  const reload = useCallback(async () => {
    try {
      const list = await fetchLots();
      setAnswer({ list, at: Date.now() });
      setFailed(false);
    } catch (error) {
      setFailed(true);
      throw error;
    } finally {
      setNow(Date.now());
    }
  }, []);

  useEffect(() => {
    let timer = 0;
    let stopped = false;
    const poll = async () => {
      await reload().catch(() => undefined); // the screen shows the error, the next try follows
      if (!stopped) timer = window.setTimeout(poll, POLL_MS);
    };
    poll();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [reload]);

  const lots = useMemo(
    () => answer && ageLots(answer.list, Math.floor((now - answer.at) / 60_000)),
    [answer, now],
  );
  return { lots, failed, reload };
}
