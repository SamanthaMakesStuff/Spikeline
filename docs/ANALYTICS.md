# Anonymous counts (analytics)

Spikeline counts how it is used, in **anonymous totals**. It does not track people. This page explains what is counted, how to set it up, how to read the numbers, and the privacy homework that is yours to do. (This is a design summary, not legal advice. See "Before you launch".)

## What is counted

| What | How | What is recorded |
|---|---|---|
| The site being opened | The Worker notes it when the front page is requested | The kind of place it came from (direct, search, social, a tagged link, another site) and a short name (for example "Instagram"). Never a full address. |
| A Spikeprint made | The app sends one count | Format (pdf, image, link, print) and audience (work, health, friends, me). Never what is in it. Not counted if it is made from example data. |
| A shared link opened | The viewer page sends one count | Nothing else. |
| A main section finished | The app sends one count | The section (Focus, Planning and so on). The optional, more personal sections (masking, burnout, eating, hormones, autonomy) are never counted. |
| Return visits | **Only for people who said yes** | New or returning, and how long since the first visit in broad groups (1-6, 7-29, 30+ days). At most one count a day per person who opted in. |
| The opt-in choice | The app sends one count | Yes or no, so you can see the opt-in rate. |

## What is never collected

Answers, scores, notes, names, emails, IP addresses, browser or device details, screen size, location, cookies, or any ID. The Worker looks at the request's browser name only to ignore robots, and does not write it down. Only values from a fixed list can be recorded, so free text can't get in (this is tested).

## Design choices that keep it clearly fine

- **Nothing is stored on anyone's device for the general counts.** The only things kept on a device are the person's choices, and (only if they said yes) a note with two dates for return visits.
- **Return visits are opt-in.** The one-time card on the Hub gives "Yes" and "No thanks" equal weight. Saying no changes nothing. Switching off in Settings deletes the note. Turning counts off also withdraws the choice.
- **Do Not Track and Global Privacy Control are respected** in the browser and on the server. If either is on, nothing is counted and the card isn't shown.
- **The counts stay in your own Cloudflare account** and are sent only to the site's own address. No third party gets anything.
- **Delete everything** in Settings also clears the choices and the note.

## Setting it up

The counts are stored in Cloudflare **Workers Analytics Engine**. The binding is already in `wrangler.jsonc`, and the dataset (`spikeline_events`) is created on the first count. You only need to add three settings so that the stats page can read the numbers back.

1. **Check that your plan can use Analytics Engine** before merging. Look at the preview build for the pull request in Cloudflare: if it fails with a message about Analytics Engine, tell me and I'll switch the storage to D1 instead. (Don't merge a failing build.)
2. **Account ID:** in the Cloudflare dashboard, open the account home. The ID is in the sidebar or the URL.
3. **API token:** **My Profile → API Tokens → Create Token → Create Custom Token**, with the permission **Account → Account Analytics → Read** for your account. Copy it.
4. **Stats key:** make up a long random string only you know (for example, run `openssl rand -hex 24`).
5. In the Worker's **Settings → Variables and Secrets**, add as **Secrets**: `CF_ACCOUNT_ID`, `CF_API_TOKEN`, `STATS_KEY`.
6. Redeploy if the settings don't take effect.

## Reading the numbers

Open `https://your-site/#/stats`, type the stats key, and choose a period. The page shows visits per day and where they came from, new and returning (opt-in people only), Spikeprints by format and audience, shared links opened, and which main sections get finished. The key is never saved.

How to read it honestly:
- **Visits are page loads, not people.** Reloads count, and one person can be counted several times. There is no way to count unique people without tracking them, and this design chooses not to.
- **Return rate is a sample.** It covers only people who said yes, so it will be lower than reality and may differ from everyone else.
- **Opened links include you** checking your own link.

**To see where people come from,** add a tag when you share the site: `https://your-site/?utm_source=instagram-bio` (or `?ref=newsletter`). Tagged visits show up as "Tagged link: instagram-bio". Untagged visits are grouped by the referring site when the browser says (many apps hide this, so "Direct" will be large).

## Turning it off

- Browser side (the counts the app sends, and the opt-in card): build with `VITE_ANALYTICS=false` (a **build** variable).
- Everything, including counting visits: delete the `analytics_engine_datasets` block from `wrangler.jsonc`.

## Before you launch (your homework)

I've built it to be low-risk, but I can't make legal decisions for you:

1. **Fill in `PRIVACY_CONTACT` in `src/config.ts`** with the name or email people can contact about their data. UK data protection law expects the privacy notice to say who is responsible. The Privacy page shows it once it's set.
2. **Check the Privacy page** matches what you actually do, including the retention note (counts are kept up to about 3 months in Analytics Engine; confirm in Cloudflare's current docs).
3. **Note your reason in writing.** Counting anonymously relies on "legitimate interests" (understanding how the service is used, with minimal impact on people). A short written note of that reasoning is good practice.
4. **Check the Information Commissioner's Office (ICO) guidance on cookies and similar technologies, and analytics,** or ask an adviser. The rules were being updated recently. The design avoids storing or reading anything on a device without a clear choice, which is the part that matters most.
5. **Cloudflare** processes the traffic for you. Make sure you're comfortable with its data processing terms.
6. If you register with the ICO or have a data protection officer, tell them about the counts.
