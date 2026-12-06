import { useEffect, useState } from 'react';
import { getLiveClassWindow, type LiveClassTiming } from '@/lib/liveClassTiming';

export function useLiveClassClock(classes: readonly LiveClassTiming[]) {
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    let timer: number;
    const update = () => {
      window.clearTimeout(timer);
      const currentTime = Date.now();
      setNow(currentTime);

      // Refresh countdowns periodically and update at each start and end boundary.
      let nextUpdate = currentTime + 30_000;
      for (const liveClass of classes) {
        if (liveClass.status !== 'scheduled' && liveClass.status !== 'ongoing') continue;
        const classWindow = getLiveClassWindow(liveClass);
        if (!classWindow) continue;

        const boundary = currentTime < classWindow.start ? classWindow.start : classWindow.end + 1;
        if (boundary > currentTime) nextUpdate = Math.min(nextUpdate, boundary);
      }
      timer = window.setTimeout(update, nextUpdate - currentTime);
    };

    update();
    window.addEventListener('focus', update);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('focus', update);
    };
  }, [classes]);

  return now;
}
