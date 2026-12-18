# Running the Spikeline beta

The beta adds three things, all controlled by one switch (`VITE_BETA`, on by default):

1. A **password screen** in front of the whole site.
2. A **Report a bug** button on every page, which emails a report to you.
3. A **Beta** tag, the build number in the footer, and a block on search engines.

## 1. Set up bug reports (do this before sharing the link)

Bug reports are emailed by a small piece of server code that runs on Cloudflare at `/api/feedback`. It needs an email service to do the sending. These steps use [Resend](https://resend.com), which has a free tier.

### 1a. Resend
1. Make a Resend account **using the address that should receive reports**. Without a verified domain, Resend only lets you send to your own account address, and from its own `onboarding@resend.dev` sender. (Check Resend's current rules, as free-tier limits change.)
2. Create an **API key** (sending access is enough) and copy it. It is only shown once.

### 1b. Cloudflare: make sure the project can run code
The repo has a `wrangler.jsonc` file, so Cloudflare deploys the site **as a Worker with static assets**, and the Worker handles `/api/feedback`. In the Cloudflare dashboard (**Workers & Pages → your project → Settings**):

1. **Name:** the Worker's name must match the `"name"` line at the top of `wrangler.jsonc` (it says `spikeline`). If your project has a different name, change that line to match.
2. **Build** section: **Build command** `npm run build`, **Deploy command** `npx wrangler deploy`.
3. **Build variables and secrets** (this is the build section, not the runtime one): add `NODE_VERSION` = `22`.
4. Merge the branch into `main` (or whichever branch the project builds from) so that Cloudflare builds it. A successful deploy creates the Worker code, which is what allows runtime variables in the next step.

The error "Variables cannot be added to a Worker that only has static assets" means the project has no Worker code yet. It goes away after a deploy that includes `wrangler.jsonc`.

### 1c. Cloudflare: add the two settings
Go to **Settings → Variables and Secrets** (the runtime one) and add both as type **Secret**:

| Name | Value |
|---|---|
| `RESEND_API_KEY` | the key from Resend |
| `FEEDBACK_TO` | the email address that should receive reports |

Optional: `FEEDBACK_FROM`, for example `Spikeline beta <beta@yourdomain.com>` (needs a verified domain in Resend). Use **Secret** for these too. Plain-text variables that are set only in the dashboard can be wiped by the next deploy, but secrets stay.

Saving them applies straight away. If it doesn't, redeploy.

### 1d. Test it
1. Open the live site, enter the password, press **Report a bug**, write a message, add a screenshot, and press **Send report**. (Wait a couple of seconds first, since instant submissions are treated as spam.)
2. Check your inbox **and spam**. The subject starts with `[Spikeline beta]`.
3. If it says it couldn't send, open **Workers & Pages → your project → Logs** (turn on Real-time logs) and try again. "not_configured" in the response means a setting is missing. A message about the email service refusing means a wrong key, or an address that isn't your Resend account address.

The email address is kept only in Cloudflare's settings, so it is not in the code or the public site.

### Protect the form from spam

The form is public, so anyone who finds the address could post to it. The function already refuses other websites, hidden-field bots, instant submissions, non-image files and large files. Add one more layer in Cloudflare (on your site's domain, under **Security → WAF → Rate limiting rules → Create rule**; rules need a domain on Cloudflare, so this isn't available on a plain `workers.dev` address), matching **URI Path equals `/api/feedback`**, for example **5 requests per 10 minutes per IP address**, action **Block**. (Check which rate-limiting features your plan includes.)

## 2. The password

The password is `SpikeBeta26`. It is stored in the code only as a hash.

**This is a courtesy gate, not security.** The check runs in the browser, so anyone who reads the site's code can see the hash and try guesses, and the site's files can be fetched without entering the password. It keeps casual visitors and search engines out. It does **not** keep determined people out. Do not rely on it to hide anything confidential. If you need real protection, put **Cloudflare Access** in front of the site (free for small groups; testers sign in with an emailed code). The password screen can then be turned off.

To change the password:

```bash
node scripts/beta-password-hash.mjs "NewPassword"
```

Paste the printed hash into `BETA_PASSWORD_HASH` in `src/beta/gate.ts`, and update the marker in `e2e/unlocked.ts` as the script says. Everyone then needs the new password, because the saved unlock is tied to the hash.

During the beta, shared **Spikeprint links also ask for the password**, so recipients who are not testers can't open them. Tell testers.

## 3. The survey

When you have the follow-up survey, put its link in `SURVEY_URL` in `src/config.ts`. It then appears in the site footer and in the thank-you message after a bug report.

## 4. What a bug report contains

You get an email with the kind of report, what the person wrote, an optional screenshot, an optional reply-to address, and these details: page, page title, time, app version, window and screen size, browser, language, colour, font and text-size settings, whether high contrast or reduced motion is on, whether the browser can save, whether example data is in use, how many questions are answered (a number only), and the last few script errors. It **never** includes their answers, notes, name, profile, backup or the contents of a Spikeprint link. The form lists all of this before sending.

Screenshots are the exception you can't control: a screenshot can show a person's answers. The form warns them and lets them leave it out.

## 5. Data protection

Reports can contain personal data (an email address, a screenshot, and what people write about themselves). Keep them only as long as you need them, delete them when the beta ends, and keep the mailbox secure. The Privacy page tells testers what is sent (it shows a "Bug reports during the beta" section while the beta is on).

## 6. Ending the beta

1. In Cloudflare, under **Settings → Build → Build variables and secrets**, add `VITE_BETA` = `false` and redeploy. (It must be a **build** variable, because it is read while the site is built.) The password screen, bug button, Beta tag, footer build number and the beta section of the Privacy page all disappear, and the build stops blocking search engines.
2. Delete `RESEND_API_KEY` and `FEEDBACK_TO` from Cloudflare, revoke the key in Resend, and remove the rate-limit rule. (To remove the bug-report code completely, delete the `worker/` and `functions/` folders and `public/_routes.json`, and remove `main` and `run_worker_first` from `wrangler.jsonc`.)
3. Delete the report emails once you have worked through them.
4. Check the live site: no password screen, no bug button, and the support numbers and links verified (see the `VERIFY` notes).
