import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "sonner";
import * as Sentry from "@sentry/react";
import LandingPage from "./pages/LandingPage";
import AnalyzePage from "./pages/AnalyzePage";
import AdminPage from "./pages/AdminPage";
import SharedResultPage from "./pages/SharedResultPage";
import NotFoundPage from "./pages/NotFoundPage";

export default function App() {
  return (
    <Sentry.ErrorBoundary
      fallback={
        <div className="h-screen flex flex-col items-center justify-center gap-4 bg-[var(--background)]">
          <div className="text-6xl">💥</div>
          <h1 className="text-2xl font-black text-[var(--foreground)]">Something went wrong</h1>
          <p className="text-sm text-[var(--muted-foreground)]">Our team has been notified. Please refresh the page.</p>
          <button onClick={() => window.location.reload()}
            className="mt-2 px-6 py-2 bg-[var(--fun-blue)] text-white font-bold rounded-xl hover:opacity-90 transition-opacity">
            Refresh
          </button>
        </div>
      }
    >
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/analyze" element={<AnalyzePage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/results/:id" element={<SharedResultPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
        <Toaster position="top-center" richColors theme="light" />
      </BrowserRouter>
    </Sentry.ErrorBoundary>
  );
}
