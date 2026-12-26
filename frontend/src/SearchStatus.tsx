import { useEffect, useState } from "react";

const LONG_SEARCH_MS = 8000;

/** Always on the page, because screen readers only announce changes inside an element they know. */
export function SearchStatus({ isSearching }: { isSearching: boolean }) {
  return (
    <p className="search-status" role="status">
      {isSearching && <SearchWords />}
    </p>
  );
}

function SearchWords() {
  const [isLong, setIsLong] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsLong(true), LONG_SEARCH_MS);
    return () => clearTimeout(timer);
  }, []);

  if (!isLong) return "Looking for the safest road for you.";
  return <span className="later-words">Still looking. Long trips take a little longer.</span>;
}
