import { SITEMAP_LOCALES, getLocaleEntries, urlsetXml } from "@/lib/sitemap";

// /<locale>/sitemap.xml (rewritten here in next.config.mjs) — canonical URLs
// of one country site.
// Every country of utils/country-mapping.js (COUNTRIES) has one; unknown
// codes => 404. /sitemap.xml lists only the countries with content.
export const revalidate = 3600;

export function generateStaticParams() {
  return SITEMAP_LOCALES.map((locale) => ({ locale }));
}

export async function GET(_request, { params }) {
  const { locale } = await params;

  if (!SITEMAP_LOCALES.includes(locale)) {
    return new Response("Not found", { status: 404 });
  }

  return urlsetXml(await getLocaleEntries(locale));
}
