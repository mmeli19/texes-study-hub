import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "./lib/auth";
import { cloudEnabled } from "./lib/supabase";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Roadmap from "./pages/Roadmap";
import Account from "./pages/Account";
import SubjectPage from "./pages/SubjectPage";
import Privacy from "./pages/Privacy";

export default function App() {
  const { session, ready } = useAuth();
  const loc = useLocation();
  if (loc.pathname === "/privacy") return <Privacy />;
  if (!ready) return <p className="center muted">Loading...</p>;
  if (cloudEnabled && !session) return <Login />;
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/roadmap" element={<Roadmap />} />
        <Route path="/account" element={<Account />} />
        <Route path="/login" element={<Navigate to="/" replace />} />
        <Route path="/:subject" element={<SubjectPage />} />
        <Route path="/:subject/:tab" element={<SubjectPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}
