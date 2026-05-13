import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import basicSsl from "@vitejs/plugin-basic-ssl";
import { fileURLToPath } from "node:url";

const useHttps = process.env.VITE_HTTPS === "1";

export default defineConfig({
  plugins: [react(), tailwindcss(), ...(useHttps ? [basicSsl()] : [])],
  resolve: {
    alias: {
      "~": fileURLToPath(new URL("./src", import.meta.url)),
      // Resolve the workspace library to its source so demo dev/build doesn't
      // require a pre-step `bun run --filter ean13-scanner build`.
      "ean13-scanner": fileURLToPath(
        new URL("../../packages/ean13-scanner/src/index.ts", import.meta.url),
      ),
    },
  },
  server: {
    host: true,
    port: 5173,
    fs: {
      // Allow Vite to serve the workspace-linked library + its built wasm.
      allow: [fileURLToPath(new URL("../..", import.meta.url))],
    },
  },
  build: {
    target: "es2022",
  },
});
