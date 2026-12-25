import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // When the FastAPI backend is running, calls to /api go to it.
    proxy: { "/api": "http://localhost:8000" },
  },
});
