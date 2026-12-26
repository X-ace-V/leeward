import { useState } from "react";

import { Field } from "./Field";
import { departureLimits } from "./tripDraft";
import { describeDeparture, describeTimeZone } from "./wording";

type DepartureFieldProps = {
  value: string;
  error?: string;
  onChange: (departure: string) => void;
};

/**
 * The browser's own date input, with friendlier text drawn over it.
 * The text gives way once a key is pressed, because the keyboard edits the date part by part.
 */
export function DepartureField({ value, error, onChange }: DepartureFieldProps) {
  const [isTyping, setIsTyping] = useState(false);
  const departure = describeDeparture(value);
  return (
    <Field
      label="When are you leaving?"
      name="departure"
      type="datetime-local"
      className={isTyping ? undefined : "covered"}
      {...departureLimits(new Date())}
      value={value}
      hint={describeTimeZone(value)}
      error={error}
      onChange={(event) => onChange(event.target.value)}
      onClick={(event) => {
        setIsTyping(false);
        // Older browsers have no showPicker, and open their picker by themselves.
        event.currentTarget.showPicker?.();
      }}
      // Also hears the Tab that arrives here.
      onKeyUp={() => setIsTyping(true)}
      onBlur={() => setIsTyping(false)}
    >
      {!isTyping && (
        <span className="cover" aria-hidden="true">
          {departure ? (
            <>
              {departure.time} <span className="unit">{departure.zone}</span>
            </>
          ) : (
            <span className="placeholder">Pick a day and time</span>
          )}
        </span>
      )}
    </Field>
  );
}
