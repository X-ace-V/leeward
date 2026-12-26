/** Shares of the track's width. After the last arrival comes a small gap, then the rest of the forecast. */
const DRIVE_SHARE = 0.82;
const TAIL_START = 0.855;

export type TimeTrack = ReturnType<typeof createTimeTrack>;

/**
 * Where each hour lies on the slider and on the roads above it, from 0 to 1. The drive fills most of
 * the track, and the hours after it share a short tail.
 */
export function createTimeTrack(lastArrivalHour: number, lastHour: number) {
  const hasTail = lastHour > lastArrivalHour;
  const driveShare = hasTail ? DRIVE_SHARE : 1;
  const tailHours = lastHour - lastArrivalHour;

  return {
    driveShare,
    /** Null when the drive takes longer than the forecast. */
    tailStart: hasTail ? TAIL_START : null,
    shareOf(hour: number): number {
      if (hour <= lastArrivalHour) return (hour / lastArrivalHour) * driveShare;
      return TAIL_START + ((hour - lastArrivalHour) / tailHours) * (1 - TAIL_START);
    },
    hourAt(share: number): number {
      if (share <= driveShare) return (share / driveShare) * lastArrivalHour;
      if (share <= TAIL_START) return lastArrivalHour;
      return lastArrivalHour + ((share - TAIL_START) / (1 - TAIL_START)) * tailHours;
    },
  };
}
