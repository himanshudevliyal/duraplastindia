import { getSitemapLocales, sitemapIndexXml } from "@/lib/sitemap";

// /sitemap.xml — sitemap index: main site (/sitemap-global.xml) + the sitemap
// of every country that has content turned on (/za/sitemap.xml ...).
// robots.txt links here.
export const revalidate = 3600;

export async function GET() {
  return sitemapIndexXml(await getSitemapLocales());
}
