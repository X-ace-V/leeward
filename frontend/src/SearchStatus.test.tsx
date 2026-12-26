import { act, render, screen } from "@testing-library/react";
import { expect, onTestFinished, test, vi } from "vitest";

import { SearchStatus } from "./SearchStatus";

test("says after 8 seconds that it is still looking, in the same status line", () => {
  vi.useFakeTimers();
  onTestFinished(() => void vi.useRealTimers());
  const { rerender } = render(<SearchStatus isSearching={false} />);
  const status = screen.getByRole("status");
  expect(status).toBeEmptyDOMElement();

  rerender(<SearchStatus isSearching />);
  act(() => vi.advanceTimersByTime(7900));
  expect(status).toHaveTextContent("Looking for the safest road for you.");
  act(() => vi.advanceTimersByTime(100));
  expect(status).toHaveTextContent("Still looking. Long trips take a little longer.");

  rerender(<SearchStatus isSearching={false} />);
  rerender(<SearchStatus isSearching />);
  expect(status).toHaveTextContent("Looking for the safest road for you.");
});
