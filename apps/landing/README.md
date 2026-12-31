# Konti Landing (`@repo/landing`)

Konti's static marketing site, built with [Astro](https://astro.build). Production domain: **https://konti.dev**.

## Commands

From the monorepo root:

```bash
pnpm --filter @repo/landing dev
pnpm --filter @repo/landing build
pnpm --filter @repo/landing preview
```

- `dev`: local development server
- `build`: generates the site in `apps/landing/dist`
- `preview`: serves the production build locally

## Marketing page

The home page follows the `konti-demo-landing-0595` design. The static sections are Astro components. The only React island is the interactive phone (`ProductDemo`).

On the dev server, check the home page, `/privacidad/` and `/terminos/`. On the home page, switch the phone's tabs, open the sample capture and open the menu on a narrow viewport.

## Deployment

It is published to Cloudflare Workers as a static-assets-only Worker (`konti-landing`), with no Astro adapter or server code. `cloudflare.config.ts` defines the domains and `public/_headers`, the caching of hashed files.

```bash
pnpm --filter @repo/landing run deploy
```

`konti.dev` and `www.konti.dev` serve the same site; the canonical URL is `https://konti.dev`. If the domain already has DNS records pointing to another provider, `cf` asks for confirmation before replacing them.
