import { defineConfig } from "vite";

export default defineConfig({
  root: "pagina",
  // a política de conteúdo do .htaccess só aceita arquivo servido daqui, então nada vai embutido
  build: { outDir: "../dist", emptyOutDir: true, assetsInlineLimit: 0, modulePreload: { polyfill: false }, target: "es2023" },
  worker: { format: "es" },
  server: { port: 4100 },
});
