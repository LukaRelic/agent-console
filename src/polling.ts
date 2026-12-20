import { useEffect } from 'react';

/** Runs `load` now, every `interval` ms, and when the tab becomes visible again. Never overlaps itself. */
export function usePolling(load: () => Promise<void>, interval: number) {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let running = false;
    let stopped = false;
    const run = async () => {
      clearTimeout(timer);
      if (running || stopped || document.hidden) return;
      running = true;
      await load();
      running = false;
      if (!stopped) timer = setTimeout(run, interval);
    };
    void run();
    document.addEventListener('visibilitychange', run);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', run);
    };
  }, [load, interval]);
}
