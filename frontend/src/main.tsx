import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.js";
import { registerServiceWorker } from "./serviceWorker";
import "./style.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

registerServiceWorker();
