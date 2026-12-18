// Cloudflare Worker entry point. It serves the built site (static assets) and handles the one API route, /api/feedback.
// Everything except /api/* is answered straight from the assets by Cloudflare without running this code (see wrangler.jsonc).
// The same bug-report logic is also available as a Pages Function in functions/api/feedback.ts, for a Pages project.
import { handleFeedback, type Env as FeedbackEnv } from '../functions/_lib/feedback';

interface Env extends FeedbackEnv {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/feedback') {
      if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST' } });
      return handleFeedback(request, env);
    }
    return env.ASSETS.fetch(request);
  },
};
