# Spikeline

A static, privacy-first web app for autistic, ADHD and AuDHD adults to map their own profile (where things are easier or harder for them, what they cost in energy, and how they change on hard days) and share a **Spikeprint**. Not a diagnostic tool. See `spikeline-build-brief.md` for the full brief (kept outside the repo), `DECISIONS.md` for deviations and `ACCESSIBILITY.md` for test status.

```bash
npm install
npm run dev            # local development
npm test               # unit tests (scoring, flow, storage, content integrity)
npm run check:contrast # token contrast, all six themes
npm run build          # type-check and build to dist/
npm run e2e            # Playwright + axe (builds and serves dist/)
```

If Playwright can't find a browser, set `CHROMIUM_PATH` to one you already have.

Screenshots of every main screen in all six themes are in `docs/screenshots/`.

All answers stay in the browser's `localStorage`. There are no cookies and no third-party requests. Spikeline counts how it is used in anonymous totals only, with no identifiers, and return visits only for people who opt in (see [docs/ANALYTICS.md](docs/ANALYTICS.md)). Content (item bank, copy, signposting) lives in `src/content/`.

## Deploying to Cloudflare

Spikeline deploys to Cloudflare as a **Worker with static assets** (`wrangler.jsonc`). The built site is served as is, and one small Worker handles the beta bug-report route.

1. In the Cloudflare dashboard go to **Workers & Pages → Create → Import a repository**, and choose this repository.
2. Use these settings:

   | Setting | Value |
   |---|---|
   | Production branch | `main` |
   | Build command | `npm run build` |
   | Deploy command | `npx wrangler deploy` |
   | Build variable | `NODE_VERSION` = `22` (the `.nvmrc` file also says 22) |

3. The `"name"` in `wrangler.jsonc` must match the Worker's name in the dashboard.
4. Every push to a branch can get its own preview address, which is handy for testing.
5. Optional: add a custom domain under **Settings → Domains & Routes**.

The security headers (strict Content Security Policy, no referrer, no sniffing, no framing) and cache rules come from `public/_headers`, which Cloudflare applies to the site's files. The same policy is also built into the page as a meta tag. A test (`src/deploy.test.ts`) keeps the two in step.

To test the Worker on your own computer: `npm run build`, then `npx wrangler dev` (put test values in `.dev.vars`, copied from `.dev.vars.example`).

Check these before you share the address:
- Leave Cloudflare's own **Web Analytics** (and any other analytics product) switched **off** for this project. Spikeline does its own anonymous counts, and the Privacy page describes exactly those. Anything else would not be covered by it.
- Open the live site once and check the browser console for Content Security Policy errors.
- Check `src/content/signposting.ts` and `src/pages/Info.tsx` for the `VERIFY` notes: phone numbers, wording and links need checking before launch, and every six months after.

(The code also works as a Cloudflare **Pages** project: `functions/` holds the same bug-report code in Pages form.)

## Anonymous counts

Visits, where they came from, Spikeprints made, shared links opened, sections finished, and (opt-in) return visits. Setup, the stats page and the privacy checklist are in [docs/ANALYTICS.md](docs/ANALYTICS.md).

## Beta mode

While `VITE_BETA` is not `false`, the site shows a beta password screen, a Report a bug button on every page, and a Beta tag. Setup, the password, rate limiting and the end-of-beta checklist are in [docs/BETA.md](docs/BETA.md).
