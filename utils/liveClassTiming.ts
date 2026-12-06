interface ClassSchedule {
  scheduled_at: string;
  duration_minutes: number;
  status: string;
  meet_link?: string | null;
}

export function getLiveClassPhase(liveClass: ClassSchedule, now: number) {
  if (liveClass.status === 'cancelled') return 'cancelled';
  if (liveClass.status === 'completed') return 'completed';

  const start = new Date(liveClass.scheduled_at).getTime();
  const end = start + liveClass.duration_minutes * 60_000;
  if (!Number.isFinite(end) || liveClass.duration_minutes <= 0 || now > end) {
    return 'completed';
  }

  return now < start ? 'upcoming' : 'live';
}

export function canJoinLiveClass(liveClass: ClassSchedule, now = Date.now()) {
  const phase = getLiveClassPhase(liveClass, now);
  return Boolean(liveClass.meet_link) && (phase === 'upcoming' || phase === 'live');
}
