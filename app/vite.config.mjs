import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base "./" so the static build works from any GitHub Pages sub-path; routing is hash-based.
export default defineConfig({
  base: "./",
  plugins: [react()],
  server: { fs: { allow: [".."] } },
  build: { outDir: "dist", chunkSizeWarningLimit: 1500 },
});
