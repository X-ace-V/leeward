import { Component, type ReactNode } from "react";

import type { Trip } from "../api";

type MapBoundaryProps = { trip: Trip | null; children: ReactNode };
type MapBoundaryState = { hasFailed: boolean };

/** Keeps the answer on screen when the map cannot load or the browser cannot draw it. */
export class MapBoundary extends Component<MapBoundaryProps, MapBoundaryState> {
  state = { hasFailed: false };

  static getDerivedStateFromError() {
    return { hasFailed: true };
  }

  /** Tries the map again for the next trip. A map that works is left alone. */
  componentDidUpdate(previousProps: MapBoundaryProps, previousState: MapBoundaryState) {
    if (previousState.hasFailed && previousProps.trip !== this.props.trip) {
      this.setState({ hasFailed: false });
    }
  }

  render() {
    if (!this.state.hasFailed) return this.props.children;
    return (
      <p className="map-failure">
        The map could not be shown. Reload the page to try again. Your answer and weather checks still work
        without it.
      </p>
    );
  }
}
