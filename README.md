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

All answers stay in the browser's `localStorage`. There is no server, analytics, cookies or third-party request. Content (item bank, copy, signposting) lives in `src/content/`.

## Deploying to Cloudflare Pages

Spikeline is a static site, so Cloudflare Pages needs no server settings.

1. In the Cloudflare dashboard go to **Workers & Pages → Create → Pages → Connect to Git**, and choose this repository.
2. Use these build settings:

   | Setting | Value |
   |---|---|
   | Production branch | `main` (merge the working branch first) |
   | Framework preset | None |
   | Build command | `npm run build` |
   | Build output directory | `dist` |
   | Environment variable | `NODE_VERSION` = `22` (the `.nvmrc` file also says 22) |

3. Save and deploy. Every push to a branch gets its own preview address, which is handy for testing.
4. Optional: add a custom domain under **Custom domains**.

The security headers (strict Content Security Policy, no referrer, no sniffing, no framing) and cache rules come from `public/_headers`, which Pages applies automatically. The same policy is also built into the page as a meta tag. A test (`src/deploy.test.ts`) keeps the two in step.

Check these before you share the address:
- Leave **Web Analytics** (and any other Cloudflare analytics) switched **off** for this project. Spikeline promises no analytics, and the Privacy page says so.
- Open the live site once and check the browser console for Content Security Policy errors.
- Check `src/content/signposting.ts` and `src/pages/Info.tsx` for the `VERIFY` notes: phone numbers, wording and links need checking before launch, and every six months after.

## Beta mode

While `VITE_BETA` is not `false`, the site shows a beta password screen, a Report a bug button on every page, and a Beta tag. Setup, the password, rate limiting and the end-of-beta checklist are in [docs/BETA.md](docs/BETA.md).
