import { useSyncExternalStore } from "react";

import type { PlayClock, PlayState } from "../playClock";

/** Follows one text, number or flag, so that React only works when it changes and not in every frame. */
export function useClock<Value extends string | number | boolean>(
  clock: PlayClock,
  select: (state: PlayState) => Value,
): Value {
  return useSyncExternalStore(clock.subscribe, () => select(clock.getState()));
}
