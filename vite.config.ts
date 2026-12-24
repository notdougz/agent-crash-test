import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const pagina = (arquivo: string) => fileURLToPath(new URL(`./pagina/${arquivo}`, import.meta.url));

export default defineConfig({
  root: "pagina",
  build: {
    outDir: "../dist",
    emptyOutDir: true,
    // a política de conteúdo do .htaccess só aceita arquivo servido daqui, então nada vai embutido
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
    target: "es2023",
    rolldownOptions: { input: { inicio: pagina("index.html"), "por-dentro": pagina("por-dentro/index.html") } },
  },
  worker: { format: "es" },
  server: { port: 4100 },
});
