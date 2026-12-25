import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

const languages = { tr: SITE_URL, en: `${SITE_URL}/en` };

export default function sitemap(): MetadataRoute.Sitemap {
  return Object.values(languages).map((url) => ({ url, alternates: { languages } }));
}
