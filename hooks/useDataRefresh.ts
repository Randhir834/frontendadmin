'use client';

import { useEffect, useEffectEvent } from 'react';
import { io, type Socket } from 'socket.io-client';
import API_BASE_URL from '@/services/apiConfig';

let socket: Socket | undefined;
let subscribers = 0;

export function useDataRefresh(domains: string, refresh: () => Promise<void>, enabled = true) {
  const runRefresh = useEffectEvent(refresh);

  useEffect(() => {
    if (!enabled || !localStorage.getItem('token')) return;

    if (!socket) {
      const url = new URL(API_BASE_URL, window.location.origin);
      socket = io(`${url.origin}/data-updates`, {
        auth: (callback) => callback({
          token: localStorage.getItem('token'),
          sessionToken: localStorage.getItem('sessionToken'),
        }),
      });
    }

    const connection = socket;
    subscribers++;
    const relevant = new Set(domains.split(' '));
    let timer: number | undefined;
    let running = false;
    let pending = false;
    let disposed = false;

    const schedule = () => {
      if (disposed || timer !== undefined) return;
      if (running) {
        pending = true;
        return;
      }
      timer = window.setTimeout(async () => {
        timer = undefined;
        running = true;
        try {
          await runRefresh();
        } catch (error) {
          console.error('Background update failed:', error);
        } finally {
          running = false;
          if (pending) {
            pending = false;
            schedule();
          }
        }
      }, 120);
    };

    const update = (domain: string) => {
      if (relevant.has(domain)) schedule();
    };
    const reconcile = () => {
      if (!connection.connected) schedule();
    };
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) schedule();
    };

    connection.on('data-updated', update);
    connection.on('connect', schedule);
    window.addEventListener('focus', reconcile);
    window.addEventListener('pageshow', restore);

    return () => {
      disposed = true;
      window.clearTimeout(timer);
      connection.off('data-updated', update);
      connection.off('connect', schedule);
      window.removeEventListener('focus', reconcile);
      window.removeEventListener('pageshow', restore);
      if (--subscribers === 0) {
        connection.disconnect();
        socket = undefined;
      }
    };
  }, [domains, enabled]);
}
