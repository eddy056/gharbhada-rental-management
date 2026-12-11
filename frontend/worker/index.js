/**
 * Cloudflare Worker entry point for the GharBhada frontend.
 *
 * - `fetch` serves the built SPA (Vite output in ./dist) through the ASSETS
 *   binding, with single-page-app fallback so client-side routes work.
 * - `scheduled` is the keep-alive cron. Render's free plan spins the API down
 *   after ~15 minutes idle, so this pings /api/health every 9 minutes.
 */
export default {
  async fetch(request, env) {
    return env.ASSETS.fetch(request);
  },

  async scheduled(_event, env, ctx) {
    ctx.waitUntil(
      fetch(env.API_HEALTH_URL)
        .then((res) => console.log(`keep-alive ${res.status} ${env.API_HEALTH_URL}`))
        .catch((err) => console.error(`keep-alive failed: ${err.message}`))
    );
  },
};
