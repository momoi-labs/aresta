# Aresta Website (`aresta.momoi-labs.dev`)

Static multi-language site built with **Astro** (`en-US` at `/`, `pt-BR` at `/pt-br/`, `es-ES` at `/es-es/`).

## Commands

Run inside `web/`:

```sh
npm install
npm run dev           # syncs shared repo assets and starts local Astro dev server
npm run build         # outputs self-contained static site to web/dist/
npm run preview       # previews the built web/dist/
npm run check:deploy  # validates wrangler.jsonc and web/dist/ via Wrangler dry-run
```

Shared assets (`assets/brand/`, `docs/media/`, `themes/aresta-{light,dark}/backgrounds/`) are synced automatically into `web/public/media/` (gitignored) before `dev` and `build`.

See [DEPLOY.md](./DEPLOY.md) for Cloudflare Workers Builds configuration for `aresta.momoi-labs.dev`.
