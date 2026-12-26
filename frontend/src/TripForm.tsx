import { useState, type SubmitEvent } from "react";

import type { SpacingMiles, TripRequest } from "./api";
import { Field } from "./Field";
import { PlaceField } from "./PlaceField";
import { departureLimits, emptyDraft, readDraft, type TripDraft } from "./tripDraft";
import { describeTimeZone } from "./wording";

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
      <Field
        label="When are you leaving?"
        name="departure"
        type="datetime-local"
        {...departureLimits(new Date())}
        value={draft.departure}
        hint={describeTimeZone(draft.departure)}
        error={errors.departure}
        onChange={(event) => update({ departure: event.target.value })}
      />
      <Field
        label="How heavy is your load?"
        name="load"
        inputMode="numeric"
        autoComplete="off"
        placeholder="For example, 30,000"
        value={draft.load}
        hint="In pounds"
        error={errors.load}
        onChange={(event) => update({ load: event.target.value })}
      />
      {/* Stays focusable while it waits, so the keyboard keeps its place. */}
      <button type="submit" aria-disabled={isPlanning}>
        {isPlanning ? "Checking…" : "Find safest route"}
      </button>
      <label className="spacing">
        Check the weather every{" "}
        <select
          value={draft.spacingMiles}
          onChange={(event) => update({ spacingMiles: Number(event.target.value) as SpacingMiles })}
        >
          <option value={10}>10 miles</option>
          <option value={25}>25 miles</option>
          <option value={50}>50 miles</option>
        </select>
      </label>
    </form>
  );
}

function focusField(form: HTMLFormElement, name: string | undefined) {
  form.querySelector<HTMLInputElement>(`[name="${name}"]`)?.focus();
}
