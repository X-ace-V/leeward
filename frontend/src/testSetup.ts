import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(cleanup);

// jsdom cannot draw, and would warn each time that the scene asks.
HTMLCanvasElement.prototype.getContext = () => null;

// jsdom has no layout, so nothing to scroll.
Element.prototype.scrollIntoView = () => {};
