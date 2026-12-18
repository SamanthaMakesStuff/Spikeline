# Decisions and deviations

Where the build departs from, or fills a gap in, `spikeline-build-brief.md`. The brief says to write these down.

## Brief and design system
- **Tokens:** `src/design/tokens.css` is the generated CSS from the design system (`spikeline.css` in the mock-ups), copied as-is. I could not read the design system's own `tokens.json` through the connector in full, so the contrast script parses this CSS instead. Replace it if `tokens.json` changes.
- **Bricolage Grotesque weights:** 600 and 700 are self-hosted (the design system asks for 650–700). Lexend 400/500/600.
- **Wheel labels:** the mock-up puts number badges around the wheel and the area key beside it. I followed the mock-up. The brief's in-chart text labels are not drawn; every wedge is named in its accessible name, the key list and the table.
- **"Not enough answers yet" on the wheel:** the wedge is hatched and named in its accessible name and the key. The words are not written inside the wedge, as it is too narrow for 14px text.
- **Hub groups:** C13 and C14 sit under a fifth group, "Strengths and energy", as in the mock-up.
- **Header order:** the Need support button comes first in the DOM (right after the skip link) and is moved to the right with CSS, so it is one keystroke away (acceptance criterion). Focus order differs slightly from visual order.
- **View switcher:** Wheel / Rows / Cards are toggle buttons (`aria-pressed`), not an ARIA tablist.
- **Page layout "A few at a time":** pages are filled by weight (short items 1, ease+cost items 1.5, checklists/text/grid 3, max 3 per page). The URL item number is the first item on the page, so changing layout never breaks a link.

## Item bank additions (IDs the brief did not give)
- `M2.0` interests free text, `M2.7` interest topics.
- `M5.T1`–`M5.T5` AuDHD tensions, `M5.MED1` and `M5.MED2` medication context.
- `M6.0` hormone eligibility, `M6.1`–`M6.5` one grid per situation (cycles, pregnancy, perimenopause, gender-affirming hormones, contraception or HRT), shown only for situations the person chose.
- Option IDs are made from labels (for example `im-in-one-now`). Do not reword an option without checking scoring and saved data.
- Copy lint (`content.test.ts`) caught "diagnose" in the M3 intro; reworded to "They are not a diagnosis."

## Scoring
- **n for the show threshold** counts items in the domain that are not marked "Doesn’t apply". Skipped items still count, so skipping can stop an area showing, but "doesn’t apply" never does.
- **Hard-day ease** is the mean of all HARD ratings in the area. **Fluctuation** uses only items with both ratings (as the brief says), so the two can differ slightly when some items have no hard-day rating.
- **Unevenness** is the population standard deviation of shown area scores.
- **Driver pattern:** the top lens always shows; a second shows if it has at least half the top count. Ties keep the order A, D, S, W. The summary uses short phrases ("energy") and the longer ones are in `LENS_WORDS`.
- **Float safety:** comparisons at ±15, 60 and 25 round to 6 decimals first. Tests cover the edges.
- **Social motivation** needs both C6.1 and C6.2.
- **Eating patterns** list a pattern when its frequency is "Sometimes" or more. The Beat card is prominent at "Often" or more on M4.4 or M4.6.

## Storage
- `flags` was added to the stored state (`consented`, `storageNoteSeen`, `finished`, `lastSection`) so a section with skipped items can show as done and Carry on knows where you were.
- `putAnswer` replaces an answer (used so hidden follow-up answers are removed); `setAnswer` merges.

## Sharing (milestone 7)
- **One model for every format.** A Spikeprint is a `SpikeprintData` object (computed results for the chosen sections only, short keys, zod-validated). The viewer, print view, preview, PDF, image and private link all render from it, so they can’t disagree. It never contains raw answers (a test checks that no item ID appears).
- **Links store references, not text,** for strength sentences and ideas (looked up from content in the viewer). That keeps the default Work link under 2,000 characters. Free text you type (name, notes, interests) does travel in the link.
- **Voice:** Spikeprints are written in the first person (“my own middle”, “easier for me”) because other people read them. The app’s own results stay second person.
- **Preset defaults:** Health leaves Diagnoses off (the brief’s list of off-by-default items for Health doesn’t name it, so it is tickable). Friends and family has no summary paragraph, as in the brief’s list. The hard-period note always opens an output when it applies, whatever sections are ticked.
- **Example data:** a Spikeprint made from example data says “Example data, not a real person’s profile” on every format.
- **PDF:** `@react-pdf/renderer`, loaded only when you ask for a PDF. Lexend and Bricolage are embedded (WOFF, since the PDF library can’t read WOFF2). Text is real text; language `en-GB`. The fit check counts pages. If a PDF needs more than one page it does not shrink text; it names the biggest sections to untick or lets you allow a second page. A typical profile with the Work defaults fits one page; a heavy example (8 of 11 areas flagged) does not, and says so. The PDF spreads ideas over both columns, uses the first idea per group, and uses 10.5pt text with 1.35 line height.
- **Image:** a pure SVG card (no foreignObject, so Safari can draw it) with fonts embedded as data URLs, drawn on a canvas at 2×. Text is wrapped by measuring in the browser.
- **CSP:** `script-src` gains `'wasm-unsafe-eval'` and `connect-src` gains `data:`, both needed by the PDF library’s WebAssembly (loaded from a data URL, no network). Nothing leaves the origin.
- **Viewer:** `/view` has its own minimal frame (Colours, Need support?, “Make your own with Spikeline”), uses the viewer’s own saved colours (or the defaults), and saves nothing.

## Polish (milestone 8)
- **Glossary:** “What is energy cost?”-style buttons open a short note (click, tap or keyboard; Esc closes) next to the cost and hard-day questions, the results chart and the masking section. “How this works” has the full list.
- **Targets and type:** stand-alone links, summaries and key rows are at least 44px tall; badge numbers are 15px or more.
- **Phone header:** the wordmark and Need support? share the first row.
- **Copy:** Spikeprint text is first person; the app’s own results are second person.

## Anonymous counts (owner’s decision: this changes brief non-negotiable 3, “no analytics”)
- **Principle: build only what is clearly fine.** No cookies, no IDs, no fingerprinting, nothing stored on a device for the general counts, no IP or browser details written anywhere, only fixed-list values (free text can’t get in), and Do Not Track / Global Privacy Control honoured on the browser and the server.
- **Return visits are opt-in, not opt-out** (the owner first chose opt-out, then asked for nothing in a legal grey area). One calm card on the Hub with two equal buttons; saying no changes nothing; withdrawing deletes the note; turning counts off also withdraws it.
- **Visits are counted by the Worker** when the front page is requested (so no browser code is needed), with the referrer cut down to a category and a site name. Page loads, not people: unique visitors can’t be counted without tracking.
- **Not counted:** the optional personal sections (M1, M3, M4, M5, M6, M7), anything made from example data, robots, prefetches, and the stats page itself.
- **Stored in Cloudflare Workers Analytics Engine** in the owner’s own account; read back through a key-protected `/api/stats`. The key is typed in, never saved. Needs a Cloudflare plan with Analytics Engine; D1 is the fallback.
- **Legal homework is the owner’s** (controller contact in `PRIVACY_CONTACT`, written legitimate-interests note, ICO guidance), listed in `docs/ANALYTICS.md`.

## Beta (10-day test with real users)
- **One switch:** `VITE_BETA` (default on). Off removes the password screen, the bug button, the Beta tag, the footer build number, the beta privacy section, and the search-engine block.
- **Bug reports break the “nothing leaves your device” promise, so they are strictly opt-in.** Nothing is sent until Send is pressed. The form lists every detail it will send. The details are a fixed list, never answers, notes, name, profile or link contents (the server also drops anything not on the list). Privacy and Welcome wording changes while the beta is on.
- **Screenshots are attached by the person**, not captured automatically (no extra library, works on phones). They are shrunk in the browser first and checked on the server.
- **Sending needs a server.** A Cloudflare Worker (`worker/index.ts`, config in `wrangler.jsonc`), with the same code available as a Pages Function (`functions/`), at the site’s own address (`/api/feedback`) emails the report through Resend. Because it is the same address, the strict content security policy and “no third-party requests from the browser” still hold. The email address and API key live only in Cloudflare settings.
- **Password gate is not security** (the check is in the browser). It stores only a hash, and is explained honestly in `docs/BETA.md`, with Cloudflare Access as the real option.
- **Unlock is remembered in localStorage** (`spikeline:beta`), not a cookie, so the “no cookies” promise holds.
- **The button sits first-in-footer-order** (last in the page order) and the page gets bottom padding, so it never covers content; it is hidden when printing.

## Not done yet
- The manual accessibility pass (NVDA, VoiceOver, zoom) and the other browsers (Firefox, Safari, iOS Safari, Android Chrome). Only Chromium has been tested.
- PDF tagging has not been checked.
- Support numbers and links still need verifying; co-design review is still needed for all REVIEW-marked wording.
- Support numbers and links in `signposting.ts` and `Info.tsx` are marked `VERIFY`. I have not been able to check them.
- Adjustments and the masking, C9.3 and "hitting a wall" wording carry `// REVIEW` comments for co-design.
- PWA stretch goal: left for later, as agreed.
