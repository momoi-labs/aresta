# Aresta Website (`aresta.momoi-labs.dev`)

Static multi-language site built with **Astro** (`en-US` at `/`, `pt-BR` at `/pt-br/`, `es-ES` at `/es-es/`).

## Commands

Run inside `website/`:

```sh
npm install
npm run dev      # syncs shared repo assets and starts local Astro dev server
npm run build    # outputs self-contained static site to website/dist/
npm run preview  # previews the built website/dist/
```

Shared assets (`assets/brand/`, `docs/media/`, `themes/aresta-{light,dark}/backgrounds/`) are synced automatically into `website/public/media/` (gitignored) before `dev` and `build`, so `website/dist/` is ready to deploy directly to Cloudflare Pages, Vercel, or GitHub Pages.
