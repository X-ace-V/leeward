import { useId, useState, type KeyboardEvent } from "react";

import type { Place } from "./api";
import { Field } from "./Field";
import { usePlaceSearch } from "./usePlaceSearch";

type PlaceFieldProps = {
  label: string;
  name: string;
  value: Place | null;
  error?: string;
  onChange: (place: Place | null) => void;
};

/** A text input with suggestions, following the ARIA combobox pattern. */
export function PlaceField({ label, name, value, error, onChange }: PlaceFieldProps) {
  const listId = useId();
  const [text, setText] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [activePlace, setActivePlace] = useState<Place | null>(null);
  const { places, problem } = usePlaceSearch(value ? "" : text.trim());

  const isListShown = isOpen && places.length > 0;
  // Kept as a place, not an index, so new suggestions never leave the wrong one active.
  const activeIndex = activePlace ? places.indexOf(activePlace) : -1;

  function type(newText: string) {
    setText(newText);
    setIsOpen(true);
    setActivePlace(null);
    onChange(null);
  }

  function choose(place: Place) {
    setText(place.name);
    setIsOpen(false);
    onChange(place);
  }

  function moveTo(index: number) {
    setIsOpen(true);
    setActivePlace(places.at(index % places.length) ?? null);
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (places.length === 0) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      moveTo(activeIndex + 1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      moveTo(activeIndex < 0 ? -1 : activeIndex - 1);
    } else if (event.key === "Escape") {
      setIsOpen(false);
      setActivePlace(null);
    } else if (event.key === "Enter" && isListShown && activePlace && activeIndex >= 0) {
      event.preventDefault();
      choose(activePlace);
    }
  }

  return (
    <Field
      label={label}
      name={name}
      error={problem ?? error}
      value={text}
      placeholder="City or address"
      autoComplete="off"
      role="combobox"
      aria-autocomplete="list"
      aria-expanded={isListShown}
      aria-controls={listId}
      aria-activedescendant={
        isListShown && activeIndex >= 0 ? optionId(listId, activeIndex) : undefined
      }
      onChange={(event) => type(event.target.value)}
      onKeyDown={handleKeyDown}
      onFocus={() => setIsOpen(true)}
      onBlur={() => setIsOpen(false)}
    >
      <ul
        id={listId}
        role="listbox"
        aria-label="Suggestions"
        hidden={!isListShown}
        // Keeps focus in the input, so a click lands before the list closes.
        onMouseDown={(event) => event.preventDefault()}
      >
        {places.map((place, index) => (
          <li
            key={index}
            id={optionId(listId, index)}
            role="option"
            aria-selected={index === activeIndex}
            ref={index === activeIndex ? scrollIntoReach : undefined}
            onClick={() => choose(place)}
          >
            {place.name}
          </li>
        ))}
      </ul>
      <p className="visually-hidden" role="status">
        {isListShown ? `${places.length} suggestions. Use the arrow keys to choose.` : problem}
      </p>
    </Field>
  );
}

/** The keyboard can move to a suggestion below the edge of a low screen. */
function scrollIntoReach(option: HTMLElement | null) {
  option?.scrollIntoView({ block: "nearest" });
}

function optionId(listId: string, index: number): string {
  return `${listId}-${index}`;
}
