/** Where the landing page is published: Vercel names the project's own domain once one is attached. */
const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
export const SITE_URL = vercel ? `https://${vercel}` : "https://brandanything.tech";
