/**
 * Entry point: loads the fonts and styles, then mounts the React app into <div id="root">.
 */
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// Fonts are bundled with the game (no network): Barlow for text, Barlow Condensed for headings.
import "@fontsource/barlow/400.css";
import "@fontsource/barlow/500.css";
import "@fontsource/barlow/600.css";
import "@fontsource/barlow-condensed/600.css";
import "@fontsource/barlow-condensed/700.css";
// Styles, in order: tokens (variables) → base → components → app shell → old-screen compatibility.
import "./ui/styles/tokens.css";
import "./ui/styles/base.css";
import "./ui/styles/components.css";
import "./ui/styles/shell.css";
import "./ui/styles/screens.css";
import "./ui/styles/legacy.css";
import { App } from "./ui/App.tsx";

// The element in index.html that React renders into.
const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element");
// StrictMode runs extra checks during development to catch common mistakes.
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
