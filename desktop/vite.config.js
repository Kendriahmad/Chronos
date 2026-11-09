import { defineConfig } from "vite";

// Chronos is a single self-contained HTML file. Vite's job here is only to
// serve it during development and copy it into dist/ for the Tauri bundle.
export default defineConfig({
  clearScreen: false,
  server: {
    port: 5173,
    strictPort: true,
    host: "127.0.0.1",
    watch: {
      // Cargo writes and locks files under src-tauri/target; watching them makes
      // Vite die with EBUSY on Windows.
      ignored: ["**/src-tauri/**", "**/dist/**"]
    }
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      // index.html is the app; overlay.html is the always-on-top notification card
      input: {
        main: "index.html",
        overlay: "overlay.html"
      }
    }
  }
});
