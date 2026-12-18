// Cloudflare Worker entry point. It serves the built site (static assets) and handles the API routes.
// Cloudflare runs this code only for the routes listed in wrangler.jsonc (run_worker_first); everything else is served straight from the assets.
// The bug-report logic is also available as a Pages Function in functions/api/feedback.ts, for a Pages project (analytics is Worker-only).
import { handleEvent, handleStats, recordVisit, type AnalyticsEnv } from '../functions/_lib/analytics';
import { handleFeedback, type Env as FeedbackEnv } from '../functions/_lib/feedback';

interface Env extends FeedbackEnv, AnalyticsEnv {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/feedback') {
      if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST' } });
      return handleFeedback(request, env);
    }
    if (pathname === '/api/event') return handleEvent(request, env);
    if (pathname === '/api/stats') return handleStats(request, env);
    // Opening the site: count it (anonymously) and serve the page. A counting problem must never stop the page loading.
    if (pathname === '/' || pathname === '/index.html') {
      try {
        recordVisit(request, env);
      } catch {
        /* ignore */
      }
    }
    return env.ASSETS.fetch(request);
  },
};
