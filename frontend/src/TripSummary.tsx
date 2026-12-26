import type { TripRequest } from "./api";
import { formatTime, formatWholeNumber } from "./wording";

type TripSummaryProps = { request: TripRequest; onEdit: () => void };

/** The driver's answers in short, in place of the form. */
export function TripSummary({ request, onEdit }: TripSummaryProps) {
  const { origin, destination, departure, load_lb } = request;
  return (
    <div className="trip-summary">
      <p>
        <strong>
          {origin.name} to {destination.name}
        </strong>{" "}
        <span>
          {formatTime(departure)}, {formatWholeNumber(load_lb)}&nbsp;lb
        </span>
      </p>
      <button type="button" onClick={onEdit}>
        Edit
      </button>
    </div>
  );
}
