import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
// Serves your private crests and photos at /private/… in dev and preview only (never built).
import { privateAssetsPlugin } from "./tools/assets/privateAssetsPlugin.ts";

export default defineConfig({
  plugins: [react(), privateAssetsPlugin("private-assets")],
  server: { host: "127.0.0.1", port: 5173, strictPort: true },
  preview: { host: "127.0.0.1", port: 4173, strictPort: true },
  // The whole game engine ships in the main chunk on purpose (offline game, loaded once);
  // the 400 kB fictional pack is a separate lazy chunk.
  build: { chunkSizeWarningLimit: 650 },
  test: {
    include: ["src/**/*.test.ts", "tools/**/*.test.ts"],
    environment: "node",
  },
});
