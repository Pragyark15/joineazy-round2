import { useCallback, useEffect, useRef, useState } from 'react';

// Loads data for a page. Keeps old data visible while reloading, ignores stale responses,
// and refreshes when the tab regains focus so group members see the leader's acknowledgment.
export function useResource(fetcher, deps) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const latest = useRef(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(fetcher, deps);

  const reload = useCallback(async () => {
    const ticket = ++latest.current;
    setState((s) => ({ ...s, loading: true }));
    try {
      const data = await load();
      if (ticket === latest.current) setState({ data, error: null, loading: false });
    } catch (error) {
      if (ticket === latest.current) setState((s) => ({ ...s, error, loading: false }));
    }
  }, [load]);

  useEffect(() => {
    reload();
  }, [reload]);

  useEffect(() => {
    const onFocus = () => document.visibilityState === 'visible' && reload();
    document.addEventListener('visibilitychange', onFocus);
    return () => document.removeEventListener('visibilitychange', onFocus);
  }, [reload]);

  const setData = useCallback((data) => {
    latest.current++;
    setState({ data, error: null, loading: false });
  }, []);

  return { ...state, reload, setData };
}
