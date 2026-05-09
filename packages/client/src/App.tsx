import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "sonner";
import LandingPage from "./pages/LandingPage";
import AnalyzePage from "./pages/AnalyzePage";
import AdminPage from "./pages/AdminPage";
import SharedResultPage from "./pages/SharedResultPage";
import { AuthBootstrap } from "./components/auth-bootstrap";

export default function App() {
  return (
    <BrowserRouter>
      <AuthBootstrap />
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/analyze" element={<AnalyzePage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/results/:id" element={<SharedResultPage />} />
      </Routes>
      <Toaster position="top-center" richColors theme="light" />
    </BrowserRouter>
  );
}
