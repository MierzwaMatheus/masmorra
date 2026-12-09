import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "masmorra/v2/desenho": path.resolve(__dirname, "../src/v2/desenho/index.ts"),
      "masmorra/v2": path.resolve(__dirname, "../src/v2/index.ts"),
    },
  },
  server: {
    fs: {
      allow: [".."],
    },
  },
});
