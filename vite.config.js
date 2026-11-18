import { defineConfig } from "vite";

// Relative base so the build works on GitHub Pages under /ArgentLionRampant/ or any folder.
export default defineConfig({
  base: "./",
  test: { environment: "node" },
});
