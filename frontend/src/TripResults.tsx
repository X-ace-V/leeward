import type { Trip } from "./api";

type TripResultsProps = { trip: Trip | null };

export function TripResults({ trip }: TripResultsProps) {
  return <p>{trip ? `Routes found: ${trip.routes.length}` : "Your routes will show here."}</p>;
}
