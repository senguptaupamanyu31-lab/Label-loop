import { Route, Routes, Navigate } from "react-router-dom";
import Layout from "./components/Layout";
import Dashboard from "./pages/Dashboard";
import Intake from "./pages/Intake";
import Impact from "./pages/Impact";
import Labels from "./pages/Labels";
import Verification from "./pages/Verification";
import Review from "./pages/Review";
import Release from "./pages/Release";
import Evidence from "./pages/Evidence";
import Guide from "./pages/Guide";

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/intake" element={<Intake />} />
        <Route path="/impact" element={<Impact />} />
        <Route path="/labels" element={<Labels />} />
        <Route path="/verification" element={<Verification />} />
        <Route path="/review" element={<Review />} />
        <Route path="/release" element={<Release />} />
        <Route path="/evidence" element={<Evidence />} />
        <Route path="/guide" element={<Guide />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}
