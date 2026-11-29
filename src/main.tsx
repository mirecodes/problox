import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";

// ?debug in the URL shows the section labels (Header, Tabs, Body Now…)
document.documentElement.classList.toggle("debug", new URLSearchParams(location.search).has("debug"));

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
