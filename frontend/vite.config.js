import { defineConfig } from "vite";

const apiTarget = process.env.VITE_API_URL || "http://localhost:4000";

export default defineConfig({
  server: {
    proxy: {
      "/api": {
        target: apiTarget,
        changeOrigin: true,
      },
    },
  },
});
