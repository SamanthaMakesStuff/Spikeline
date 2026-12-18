import { handleFeedback, type Env } from '../_lib/feedback';

// POST /api/feedback. Everything else is refused.
export const onRequestPost = ({ request, env }: { request: Request; env: Env }) => handleFeedback(request, env);
export const onRequest = () => new Response('Method not allowed', { status: 405, headers: { Allow: 'POST' } });
