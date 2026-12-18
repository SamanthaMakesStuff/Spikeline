# Running the Spikeline beta

The beta adds three things, all controlled by one switch (`VITE_BETA`, on by default):

1. A **password screen** in front of the whole site.
2. A **Report a bug** button on every page, which emails a report to you.
3. A **Beta** tag, the build number in the footer, and a block on search engines.

## 1. Set up bug reports (do this before sharing the link)

Bug reports are sent by a small server function in `functions/api/feedback.ts`, which Cloudflare Pages runs for you automatically. It needs an email service to send the email. These steps use [Resend](https://resend.com), which has a free tier.

1. Make a Resend account **using the address that should receive reports**. Without a verified domain, Resend only lets you send to your own account address, and from its own `onboarding@resend.dev` sender. (Check Resend's current rules, as free-tier limits change. To send from your own domain, verify the domain in Resend.)
2. In Resend, create an **API key**.
3. In Cloudflare: **Workers & Pages → your project → Settings → Variables and Secrets**. Add these for **Production** (and Preview, if you want to test on preview addresses):

   | Name | Value | Type |
   |---|---|---|
   | `RESEND_API_KEY` | the key from Resend | **Secret** |
   | `FEEDBACK_TO` | the email address that should receive reports | Plaintext |
   | `FEEDBACK_FROM` | optional, for example `Spikeline beta <beta@yourdomain.com>` (needs a verified domain) | Plaintext |

4. **Redeploy** (Deployments → the latest one → Retry deployment). Variables only apply to new deployments.
5. **Test it.** Open the live site, enter the password, press **Report a bug**, send a report, and check your inbox and spam folder. If the form says it couldn't send, the most likely cause is a missing variable (the function answers "not configured") or a wrong API key. Look in Cloudflare under **Workers & Pages → your project → Functions → Real-time logs**.

The email address is kept only in Cloudflare's settings, so it is not in the code or the public site.

### Protect the form from spam

The form is public, so anyone who finds the address could post to it. The function already refuses other websites, hidden-field bots, instant submissions, non-image files and large files. Add one more layer in Cloudflare: **Security → WAF → Rate limiting rules → Create rule**, matching **URI Path equals `/api/feedback`**, for example **5 requests per 10 minutes per IP address**, action **Block**. (Check which rate-limiting features your plan includes.)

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

1. In Cloudflare, add the variable `VITE_BETA` = `false` (plaintext) and redeploy. The password screen, bug button, Beta tag, footer build number and the beta section of the Privacy page all disappear, and the build stops blocking search engines.
2. Delete `RESEND_API_KEY` and `FEEDBACK_TO` from Cloudflare, revoke the key in Resend, and remove the rate-limit rule. (To remove the function completely, delete the `functions/` folder and `public/_routes.json`.)
3. Delete the report emails once you have worked through them.
4. Check the live site: no password screen, no bug button, and the support numbers and links verified (see the `VERIFY` notes).
