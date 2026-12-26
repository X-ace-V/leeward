import { useState, type SubmitEvent } from "react";

import type { SpacingMiles, TripRequest } from "./api";
import { DepartureField } from "./DepartureField";
import { Field } from "./Field";
import { PlaceField } from "./PlaceField";
import { emptyDraft, formatLoad, readDraft, type TripDraft } from "./tripDraft";

const SPACINGS_MILES: SpacingMiles[] = [5, 10, 25, 50];

type TripFormProps = {
  isPlanning: boolean;
  onSubmit: (request: TripRequest) => void;
};

export function TripForm({ isPlanning, onSubmit }: TripFormProps) {
  const [draft, setDraft] = useState(() => emptyDraft(new Date()));
  const [showErrors, setShowErrors] = useState(false);
  const errors = (showErrors && readDraft(draft, new Date()).errors) || {};

  function update(change: Partial<TripDraft>) {
    setDraft((current) => ({ ...current, ...change }));
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPlanning) return;
    const { request, errors } = readDraft(draft, new Date());
    setShowErrors(errors !== null);
    if (request) {
      onSubmit(request);
    } else {
      focusField(event.currentTarget, Object.keys(errors)[0]);
    }
  }

  return (
    <form className="trip-form" noValidate onSubmit={handleSubmit}>
      <div className="trip-bar">
        <PlaceField
          label="Where from?"
          name="origin"
          value={draft.origin}
          error={errors.origin}
          onChange={(origin) => update({ origin })}
        />
        <PlaceField
          label="Where to?"
          name="destination"
          value={draft.destination}
          error={errors.destination}
          onChange={(destination) => update({ destination })}
        />
        <DepartureField
          value={draft.departure}
          error={errors.departure}
          onChange={(departure) => update({ departure })}
        />
        <Field
          label="How heavy is your load?"
          name="load"
          inputMode="numeric"
          autoComplete="off"
          placeholder="Like 30,000"
          value={draft.load}
          hint="In pounds"
          error={errors.load}
          onChange={(event) => update({ load: event.target.value })}
          onBlur={() => update({ load: formatLoad(draft.load) })}
        >
          <span className="unit" aria-hidden="true">
            lb
          </span>
        </Field>
        {/* Stays focusable while it waits, so the keyboard keeps its place. */}
        <button type="submit" aria-disabled={isPlanning}>
          {isPlanning ? "Checking…" : "Find safest route"}
        </button>
      </div>
      <label className="spacing">
        Check the weather every{" "}
        <select
          value={draft.spacingMiles}
          onChange={(event) => update({ spacingMiles: Number(event.target.value) as SpacingMiles })}
        >
          {SPACINGS_MILES.map((miles) => (
            <option key={miles} value={miles}>
              {miles} miles
            </option>
          ))}
        </select>
      </label>
    </form>
  );
}

function focusField(form: HTMLFormElement, name: string | undefined) {
  form.querySelector<HTMLInputElement>(`[name="${name}"]`)?.focus();
}
