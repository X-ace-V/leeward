import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { App } from "./App";
import "./styles/base.css";
import "./styles/form.css";
import "./styles/search.css";
import "./styles/landing.css";
import "./styles/scene.css";
import "./styles/results.css";
import "./styles/race.css";
import "./styles/map.css";
import "./styles/transition.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
