import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  root: path.resolve(__dirname),
  base: "./",
  build: {
    outDir: "dist/renderer",
    emptyOutDir: false,
  },
  server: {
    port: 5173,
    host: "127.0.0.1",
  },
});
