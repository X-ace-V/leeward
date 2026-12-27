import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, expect, test, vi } from "vitest";

import { searchPlaces, type Place } from "./api";
import { PlaceField } from "./PlaceField";

vi.mock("./api");

const denver = { name: "Denver, CO", lat: 39.74, lon: -104.98 };
const denton = { name: "Denton, TX", lat: 33.21, lon: -97.13 };
const onChange = vi.fn();

function ControlledPlaceField() {
  const [place, setPlace] = useState<Place | null>(null);
  return (
    <PlaceField
      label="Where from?"
      name="origin"
      value={place}
      onChange={(newPlace) => {
        setPlace(newPlace);
        onChange(newPlace);
      }}
    />
  );
}

const input = () => screen.getByRole("combobox", { name: "Where from?" });

beforeEach(() => {
  onChange.mockReset();
  vi.mocked(searchPlaces).mockReset().mockResolvedValue([denver, denton]);
  render(<ControlledPlaceField />);
});

test("chooses a suggestion with the mouse", async () => {
  await userEvent.type(input(), "den");
  await userEvent.click(await screen.findByRole("option", { name: "Denver, CO" }));

  expect(onChange).toHaveBeenLastCalledWith(denver);
  expect(input()).toHaveValue("Denver, CO");
  expect(input()).toHaveFocus();
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
});

test("chooses a suggestion with the keyboard", async () => {
  await userEvent.type(input(), "den");
  await screen.findByRole("listbox");
  await userEvent.keyboard("{ArrowDown}{ArrowDown}");

  const option = screen.getByRole("option", { name: "Denton, TX", selected: true });
  expect(input()).toHaveAttribute("aria-activedescendant", option.id);

  await userEvent.keyboard("{Enter}");
  expect(onChange).toHaveBeenLastCalledWith(denton);
  expect(input()).toHaveValue("Denton, TX");
});

test("Enter never chooses a suggestion for the text before the last change", async () => {
  await userEvent.type(input(), "den");
  await screen.findByRole("listbox");
  await userEvent.keyboard("{ArrowDown}ton{Enter}");

  expect(onChange).toHaveBeenLastCalledWith(null);
  expect(input()).toHaveValue("denton");
});

test("the arrow keys wrap around the ends of the list", async () => {
  await userEvent.type(input(), "den");
  await screen.findByRole("listbox");

  await userEvent.keyboard("{ArrowUp}");
  expect(screen.getByRole("option", { name: "Denton, TX" })).toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{ArrowDown}");
  expect(screen.getByRole("option", { name: "Denver, CO" })).toHaveAttribute("aria-selected", "true");
});

test("Escape closes the list and an arrow key opens it again", async () => {
  await userEvent.type(input(), "den");
  await screen.findByRole("listbox");

  await userEvent.keyboard("{Escape}");
  expect(input()).toHaveAttribute("aria-expanded", "false");
  await userEvent.keyboard("{ArrowDown}");
  expect(input()).toHaveAttribute("aria-expanded", "true");
});

test("leaving the field closes the list and coming back reopens it", async () => {
  await userEvent.type(input(), "den");
  await screen.findByRole("listbox");

  await userEvent.tab();
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  await userEvent.click(input());
  expect(screen.getByRole("listbox")).toBeInTheDocument();
});

test("editing a chosen place clears the choice", async () => {
  await userEvent.type(input(), "den");
  await userEvent.click(await screen.findByRole("option", { name: "Denver, CO" }));
  await userEvent.type(input(), "{Backspace}");

  expect(onChange).toHaveBeenLastCalledWith(null);
});

test("waits for a pause in typing before searching", async () => {
  await userEvent.type(input(), "denver");
  await screen.findByRole("listbox");

  expect(searchPlaces).toHaveBeenCalledOnce();
  expect(searchPlaces).toHaveBeenCalledWith("denver", expect.any(AbortSignal));
});

test("ignores an older response that arrives late", async () => {
  let answerOldSearch!: (places: Place[]) => void;
  vi.mocked(searchPlaces)
    .mockReturnValueOnce(new Promise((resolve) => (answerOldSearch = resolve)))
    .mockResolvedValueOnce([denton]);

  await userEvent.type(input(), "den");
  await waitFor(() => expect(searchPlaces).toHaveBeenCalledTimes(1));
  await userEvent.type(input(), "ton");
  await screen.findByRole("option", { name: "Denton, TX" });

  answerOldSearch([denver]);
  await new Promise((resolve) => setTimeout(resolve));
  expect(screen.getAllByRole("option")).toHaveLength(1);
  expect(screen.getByRole("option", { name: "Denton, TX" })).toBeInTheDocument();
});

test("says so when nothing matches", async () => {
  vi.mocked(searchPlaces).mockResolvedValue([]);
  await userEvent.type(input(), "zzzz");

  await waitFor(() =>
    expect(input()).toHaveAccessibleDescription(
      "No place found. Check the spelling.",
    ),
  );
});

test("shows why a search failed", async () => {
  vi.mocked(searchPlaces).mockRejectedValue(new Error("Place search is busy. Try again soon."));
  await userEvent.type(input(), "den");

  await waitFor(() =>
    expect(input()).toHaveAccessibleDescription("Place search is busy. Try again soon."),
  );
});
