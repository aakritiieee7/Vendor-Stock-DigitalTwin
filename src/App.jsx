import Twin from "./pages/app/Twin.jsx";
import India from "./pages/app/India.jsx";
import { Routes, Route, Navigate } from "react-router-dom";
import Landing from "./pages/Landing.jsx";
import Login from "./pages/Login.jsx";
import AppLayout from "./layouts/AppLayout.jsx";
import RegionalPanel from "./components/RegionalPanel.jsx";
import Benchmark from "./pages/app/Benchmark.jsx";
import Overview from "./pages/app/Overview.jsx";
import ReorderCards from "./pages/app/ReorderCards.jsx";
import Transfers from "./pages/app/Transfers.jsx";
import DataUpload from "./pages/app/DataUpload.jsx";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/app" element={<AppLayout />}>
        <Route index element={<Overview />} />
        <Route path="twin" element={<Twin />} />
        <Route path="india" element={<India />} />
        <Route path="benchmark" element={<Benchmark />} />
        <Route path="regional" element={<RegionalPanel />} />
        <Route path="reorder" element={<ReorderCards />} />
        <Route path="transfers" element={<Transfers />} />
        <Route path="data" element={<DataUpload />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
