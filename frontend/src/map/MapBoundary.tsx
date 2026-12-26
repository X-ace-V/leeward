import { Component, type ReactNode } from "react";

/** Keeps the answer on screen when the map cannot load or the browser cannot draw it. */
export class MapBoundary extends Component<{ children: ReactNode }, { hasFailed: boolean }> {
  state = { hasFailed: false };

  static getDerivedStateFromError() {
    return { hasFailed: true };
  }

  render() {
    if (!this.state.hasFailed) return this.props.children;
    return (
      <p className="map-failure">
        The map could not be shown. Your answer and weather checks still work without it.
      </p>
    );
  }
}
