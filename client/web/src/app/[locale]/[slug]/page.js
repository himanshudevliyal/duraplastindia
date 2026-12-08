import { cache } from "react";
import { notFound, permanentRedirect } from "next/navigation";

import { BreadcrumbBanner } from "@/components/ui/breadcrumb";
import { JsonLd } from "@/components/layout/json-ld";
import { ProseStyle, proseFont } from "@/components/layout/prose";
import FAQSection from "../product/_components/faq";
import { routing } from "@/i18n/routing";
import { canonical } from "@/lib/seo";
import { getRequestLang, langPath, withLanguages } from "@/lib/lang";
import { getSchemas } from "@/lib/schemas";
import { fetchCustomPageBySlug } from "@/services/custom-page-service";
import {
  getSeoCountry,
  getCountryFromLocale,
  isShownInCountry,
} from "@/utils/country-mapping";

// Custom pages from the dashboard, served at /<slug> and /<country>/<slug>.
// Every selected site has its own slug and content (the API returns this
// site's). Missing, draft, or not selected for this country => 404.

// One API call per request, shared by generateMetadata and the page.
// lang: language version (/<country>/<lang>/<slug>), null = default
const getPage = cache(async (slug, locale, lang) => {
  const page = await fetchCustomPageBySlug(slug, getSeoCountry(locale), lang);
  if (!page || !isShownInCountry(page.city, getCountryFromLocale(locale))) {
    return null;
  }
  return page;
});

// locales where this page exists (for hreflang)
const pageLocales = (page) =>
  routing.locales.filter((l) =>
    isShownInCountry(page.city, getCountryFromLocale(l)),
  );
// the page's slug on a locale's site (every site has its own slug)
const pageSlugOf = (page, l) =>
  page.country_slugs?.[getCountryFromLocale(l)] || page.base_slug || page.slug;

const fileUrl = (picture) =>
  picture
    ? `${process.env.NEXT_PUBLIC_FILE_BASE}${picture.replaceAll("\\", "/")}`
    : null;

export async function generateMetadata({ params }) {
  const { slug, locale } = await params;
  const lang = await getRequestLang();
  const page = await getPage(slug, locale, lang);
  if (!page) return {};

  return {
    title: page.meta_title || page.title,
    description: page.meta_description || page.description || undefined,
    keywords: page.meta_keywords || undefined,
    alternates: await withLanguages(
      canonical(
        locale,
        `/${page.base_slug || page.slug}`,
        pageLocales(page),
        (l) => `/${pageSlugOf(page, l)}`,
      ),
      {
        locale,
        lang,
        path: `/${page.slug}`,
        versions: Object.fromEntries(
          Object.entries(page.translation_slugs || {}).map(([code, s]) => [code, `/${s}`]),
        ),
      },
    ),
  };
}

export default async function CustomPage({ params }) {
  const { slug, locale } = await params;
  const lang = await getRequestLang();
  const page = await getPage(slug, locale, lang);

  if (!page) notFound();

  // another site's slug (e.g. after switching country) => this site's URL
  if (page.slug && page.slug !== slug) {
    permanentRedirect(langPath(locale, lang, `/${page.slug}`));
  }

  const banner = fileUrl(page.pictures?.[0]);
  const schemas = getSchemas(page.jsonld_schema);

  return (
    <main className={`${proseFont.variable} bg-white`}>
      {schemas.length > 0 && <JsonLd data={schemas} />}
      <ProseStyle />

      <BreadcrumbBanner
        title={page.title}
        {...(banner ? { backgroundImage: banner } : {})}
        breadcrumbs={[{ label: "Home", href: "/" }, { label: page.title }]}
      />

      {(page.description || page.content) && (
        <section className="py-16 sm:py-20">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            {page.description && (
              <p className="mb-10 border-l-4 border-red-200 pl-5 text-lg italic leading-relaxed text-gray-500">
                {page.description}
              </p>
            )}

            {page.content && (
              <div
                className="blog-prose text-lg leading-8"
                dangerouslySetInnerHTML={{ __html: page.content }}
              />
            )}
          </div>
        </section>
      )}

      {page.faq?.length > 0 && <FAQSection faq={page.faq} />}
    </main>
  );
}