import { useEffect, useState } from "react";

import { searchPlaces, type Place } from "./api";

const MIN_QUERY_LENGTH = 2;
const DEBOUNCE_MS = 250;

type PlaceSearch = {
  places: Place[];
  /** Why there is nothing to choose from, when a search came back empty or failed. */
  problem?: string;
};

const NO_SEARCH: PlaceSearch = { places: [] };

export function usePlaceSearch(query: string): PlaceSearch {
  const [search, setSearch] = useState(NO_SEARCH);

  useEffect(() => {
    if (query.length < MIN_QUERY_LENGTH) {
      setSearch(NO_SEARCH);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const result = await runSearch(query, controller.signal);
      if (!controller.signal.aborted) setSearch(result);
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  return search;
}

async function runSearch(query: string, signal: AbortSignal): Promise<PlaceSearch> {
  try {
    const places = await searchPlaces(query, signal);
    if (places.length > 0) return { places };
    return { places, problem: "We couldn't find that place. Check the spelling." };
  } catch (error) {
    return { places: [], problem: (error as Error).message };
  }
}
