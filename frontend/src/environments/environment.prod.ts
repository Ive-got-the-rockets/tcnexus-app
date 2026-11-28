export const environment = {
  production: true,
  // Vercel proxies this path to WordPress so the browser receives all catalog
  // feeds from the TC Nexus origin and is never blocked by API CORS headers.
  apiBaseUrl: '/api'
};
