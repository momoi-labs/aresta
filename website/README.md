# Aresta Website (`aresta.momoi-labs.dev`)

Static multi-language site built with **Astro** (`en-US` at `/`, `pt-BR` at `/pt-br/`, `es-ES` at `/es-es/`).

## Commands

Run inside `website/`:

```sh
npm install
npm run dev           # syncs shared repo assets and starts local Astro dev server
npm run build         # outputs self-contained static site to website/dist/
npm run preview       # previews the built website/dist/
npm run check:deploy  # validates wrangler.jsonc and website/dist/ via Wrangler dry-run
```

Shared assets (`assets/brand/`, `docs/media/`, `themes/aresta-{light,dark}/backgrounds/`) are synced automatically into `website/public/media/` (gitignored) before `dev` and `build`.

See [DEPLOY.md](./DEPLOY.md) for Cloudflare Workers Builds configuration for `aresta.momoi-labs.dev`.
