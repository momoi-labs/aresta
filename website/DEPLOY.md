# Deploy to Cloudflare Workers

The Aresta website uses Cloudflare Workers Builds with static assets, matching `momoi-labs/web` and `kiso-gallery`. Wrangler uploads `website/dist/` directly with no Worker script or SSR adapter.

## First-time setup

In the Cloudflare dashboard, open **Workers & Pages**, create a Worker, and connect the GitHub repository `momoi-labs/aresta`. Use these settings:

| Setting | Value |
| --- | --- |
| Worker name | `aresta-website` |
| Root directory | `/website` |
| Build command | `npm run build` |
| Deploy command | `npm run deploy` |
| Non-production branch deploy command | `npm run deploy:preview` |
| Production branch | `main` |
| Build environment variable | `NODE_VERSION=22` |

`Root directory: /website` runs `npm ci` and `npm run build` inside `website/` while keeping the full repository checked out, so `scripts/sync-assets.mjs` can copy brand, demo, and wallpaper files from `../assets`, `../docs/media`, and `../themes`.

The Worker name must match `name` in `wrangler.jsonc`. Do not delete `wrangler.jsonc`; without it, `wrangler deploy` runs its first-run setup wizard instead of deploying static assets.

## Custom domain

`wrangler.jsonc` declares `aresta.momoi-labs.dev` with `custom_domain: true`. On the first production deploy from `main`, Cloudflare automatically creates the DNS record and issues the SSL certificate in the `momoi-labs.dev` zone.

Confirm `aresta.momoi-labs.dev` shows **Active** under **Settings > Domains & Routes**.

## Ongoing deploys

- Pushes to `main` build `website/dist/` and deploy to `https://aresta.momoi-labs.dev`.
- Pull requests and non-production branches run `wrangler versions upload` and publish preview URLs.

## Local verification

```sh
cd website
npm ci
npm run build
npm run check:deploy
```
