export interface LiveClassTiming {
  scheduled_at: string;
  duration_minutes?: number | null;
  status: string;
}

export function getLiveClassWindow(liveClass: LiveClassTiming) {
  const start = Date.parse(liveClass.scheduled_at);
  const duration = liveClass.duration_minutes ?? 60;
  if (!Number.isFinite(start) || !Number.isFinite(duration) || duration <= 0) return null;
  return { start, end: start + duration * 60_000 };
}

export function getLiveClassStatus(
  liveClass: LiveClassTiming,
  now = Date.now(),
): 'upcoming' | 'live' | 'completed' | 'cancelled' {
  if (liveClass.status === 'cancelled') return 'cancelled';
  if (liveClass.status !== 'scheduled' && liveClass.status !== 'ongoing') return 'completed';

  const classWindow = getLiveClassWindow(liveClass);
  if (!classWindow) return 'completed';

  const { start, end } = classWindow;
  if (now > end) return 'completed';
  return now < start ? 'upcoming' : 'live';
}

export function isLiveClassAvailable(liveClass: LiveClassTiming, now = Date.now()) {
  const status = getLiveClassStatus(liveClass, now);
  return status === 'upcoming' || status === 'live';
}

export function canJoinLiveClass(liveClass: LiveClassTiming & { meet_link?: string | null }, now = Date.now()) {
  return Boolean(liveClass.meet_link?.trim()) && isLiveClassAvailable(liveClass, now);
}
