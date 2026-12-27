import { useCallback, useEffect, useRef, useState } from 'react';

export interface Poll<T> {
  data: T | null; // null until the first answer
  at: number; // when the last answer came
  failed: boolean; // the last request did not work
  reload: () => Promise<void>;
}

/** Ask the API again and again. With `ask` set to null nothing is asked and nothing is kept. */
export function usePoll<T>(ask: (() => Promise<T>) | null, everyMs: number): Poll<T> {
  const [answer, setAnswer] = useState<{ data: T; at: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const newest = useRef(0);

  const reload = useCallback(async () => {
    if (!ask) return;
    const number = ++newest.current; // a slow old answer must not replace a newer one
    try {
      const data = await ask();
      if (number !== newest.current) return;
      setAnswer({ data, at: Date.now() });
      setFailed(false);
    } catch (error) {
      if (number === newest.current) setFailed(true);
      throw error;
    }
  }, [ask]);

  useEffect(() => {
    let timer = 0;
    let stopped = false;
    const poll = async () => {
      await reload().catch(() => undefined); // the screen shows the error, the next try follows
      if (!stopped) timer = window.setTimeout(poll, everyMs);
    };
    poll();
    return () => {
      stopped = true;
      newest.current++;
      window.clearTimeout(timer);
      setAnswer(null);
      setFailed(false);
    };
  }, [reload, everyMs]);

  return { data: answer?.data ?? null, at: answer?.at ?? 0, failed, reload };
}
