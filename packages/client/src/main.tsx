import * as Sentry from "@sentry/react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

Sentry.init({
  dsn: import.meta.env.VITE_SENTRY_DSN,
  enabled: !!import.meta.env.VITE_SENTRY_DSN,
  environment: import.meta.env.MODE,
  integrations: [
    Sentry.browserTracingIntegration(),
    Sentry.replayIntegration({
      maskAllText: false,
      blockAllMedia: false,
    }),
  ],
  // Trace both local dev and the real production API
  tracePropagationTargets: [
    "localhost",
    /^https:\/\/api\.skills\.aayushchouhan\.in\/api/,
  ],
  // 100% in dev, 10% in prod — enough signal without billing overhead
  tracesSampleRate: import.meta.env.PROD ? 0.1 : 1.0,
  // Replay: 5% normal sessions, 100% on error
  replaysSessionSampleRate: 0.05,
  replaysOnErrorSampleRate: 1.0,
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
