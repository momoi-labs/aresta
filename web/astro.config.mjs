import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://aresta.momoi-labs.dev",
  output: "static",
  vite: {
    server: { allowedHosts: [".ts.net"] },
    preview: { allowedHosts: [".ts.net"] }
  },
  i18n: {
    defaultLocale: "en-us",
    locales: ["en-us", "pt-br", "es-es"],
    routing: {
      prefixDefaultLocale: false
    }
  }
});
