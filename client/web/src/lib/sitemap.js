import { SITE_URL, localePath } from "@/lib/seo";
import { langPath, staticVersions } from "@/lib/lang";
import { getExtraLanguages } from "@/lib/site-languages";
import { fetchProductPages } from "@/services/product-page-services";
import { fetchBlogs } from "@/services/product-service";
import { fetchSolutions } from "@/services/solution-service";
import { fetchCustomPages } from "@/services/custom-page-service";
import { fetchCategories } from "@/services/category-service";
import {
  COUNTRIES,
  GLOBAL_LOCALE,
  getCountryFromLocale,
  isProductAvailableInCountry,
  localizeProduct,
  isShownInCountry,
  isCategoryOnSite,
} from "@/utils/country-mapping";

// Every site that can have a sitemap: the main site ("global", served at
// /sitemap-global.xml) + every country (served at /<locale>/sitemap.xml).
export const SITEMAP_LOCALES = [GLOBAL_LOCALE, ...COUNTRIES.map((c) => c.locale)];

// public URL of one sitemap
export const sitemapUrl = (locale) =>
  locale === "global"
    ? `${SITE_URL}/sitemap-global.xml`
    : `${SITE_URL}/${locale}/sitemap.xml`;

// Public pages that exist in every locale.
const STATIC_PATHS = [
  "/",
  "/about",
  "/product",
  "/blog",
  "/solutions",
  "/contact",
  "/our-works",
  "/our-begining",
  "/channel-partners",
  "/policy-statement",
  "/privacy",
  "/become-a-distributor",
];

const XML_HEADERS = {
  "Content-Type": "application/xml; charset=utf-8",
  "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate",
};

const escapeXml = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

const absolute = (locale, path) => `${SITE_URL}${localePath(locale, path)}`;

const lastmod = (item) => {
  const d = item?.updated_at ? new Date(item.updated_at) : null;
  return d && !isNaN(d) ? d.toISOString() : null;
};

// API errors must not break the sitemap: fall back to the static pages.
async function safe(fn) {
  try {
    return await fn();
  } catch {
    return null;
  }
}

// All active products, blogs, custom pages, solutions and categories
// (list APIs never return drafts).
async function fetchContent() {
  const [productData, blogData, customPageData, solutionData, categoryData] =
    await Promise.all([
      safe(() => fetchProductPages("")),
      safe(() => fetchBlogs("")),
      safe(() => fetchCustomPages("")),
      safe(() => fetchSolutions("")),
      safe(() => fetchCategories("")),
    ]);
  return {
    products: productData?.products ?? [],
    blogs: blogData?.blogs ?? [],
    customPages: customPageData?.pages ?? [],
    solutions: solutionData?.solutions ?? [],
    categories: categoryData?.categories ?? [],
  };
}

// Sitemaps listed in /sitemap.xml: the main site + every country that has
// at least one product, category, blog, solution or custom page turned on.
// A country selected in the dashboard shows up here on its own.
export async function getSitemapLocales() {
  const { products, blogs, customPages, solutions, categories } =
    await fetchContent();
  const used = new Set();
  const add = (city) => {
    // blogs / pages / solutions without a country belong to Global
    if (!Array.isArray(city) || !city.length) return;
    city.forEach((c) => used.add(c));
  };
  products.forEach((p) => add(p.city));
  blogs.forEach((b) => add(b.city));
  customPages.forEach((p) => add(p.city));
  solutions.forEach((s) => add(s.city));
  categories
    .filter((c) => c?.status !== "draft")
    .forEach((c) => add(c.city));

  return [
    GLOBAL_LOCALE,
    ...COUNTRIES.filter((c) => used.has(c.name)).map((c) => c.locale),
  ];
}

// Canonical, indexable URLs of one country site. Same visibility rules as
// the website: products only in their selected countries; blogs / custom
// pages in their selected countries (none selected => Global).
export async function getLocaleEntries(locale) {
  const country = getCountryFromLocale(locale);
  // live extra languages of this site (/<country>/<lang>/...)
  const live = await getExtraLanguages(locale);
  // language URLs of an item: versions = { fr: "<slug>" }, route = "/blog"
  const addVersions = (versions, route, item) => {
    for (const [code, slug] of Object.entries(versions || {})) {
      if (!live.includes(code) || !slug) continue;
      entries.push({
        loc: `${SITE_URL}${langPath(locale, code, `${route}/${slug}`)}`,
        lastmod: lastmod(item),
      });
    }
  };

  const { products, blogs, customPages, solutions, categories } =
    await fetchContent();

  const entries = STATIC_PATHS.map((path) => ({ loc: absolute(locale, path) }));
  // fixed pages that have a language version (e.g. /ma/fr home)
  for (const path of STATIC_PATHS) {
    for (const code of Object.keys(await staticVersions(locale, path))) {
      entries.push({ loc: `${SITE_URL}${langPath(locale, code, path)}` });
    }
  }

  for (const product of products) {
    if (!product?.slug) continue;
    if (!isProductAvailableInCountry(product.city, country)) continue;
    // this country's URL slug
    const { slug } = localizeProduct(product, country);
    entries.push({
      loc: absolute(locale, `/product/${slug}`),
      lastmod: lastmod(product),
    });
    addVersions(product.country_titles?.[country]?.translation_slugs, "/product", product);
  }

  // category pages (drafts and other sites' categories are skipped)
  for (const category of categories) {
    if (!isCategoryOnSite(category, country)) continue;
    entries.push({
      loc: absolute(locale, `/category/${category.slug}`),
      lastmod: lastmod(category),
    });
    addVersions(
      Object.fromEntries(
        (category.country_titles?.[country]?.languages ?? []).map((code) => [code, category.slug]),
      ),
      "/category",
      category,
    );
  }

  // blogs / solutions / custom pages: every site has its own slug
  // (site_titles[site])
  const siteTab = (item) => item.site_titles?.[country] ?? null;

  for (const blog of blogs) {
    if (!blog?.slug) continue;
    if (!isShownInCountry(blog.city, country)) continue;
    const tab = siteTab(blog);
    entries.push({
      loc: absolute(locale, `/blog/${tab?.slug || blog.slug}`),
      lastmod: lastmod(blog),
    });
    addVersions(tab ? tab.translation_slugs : blog.translation_slugs, "/blog", blog);
  }

  for (const solution of solutions) {
    if (!solution?.slug) continue;
    if (!isShownInCountry(solution.city, country)) continue;
    const tab = siteTab(solution);
    entries.push({
      loc: absolute(locale, `/solutions/${tab?.slug || solution.slug}`),
      lastmod: lastmod(solution),
    });
    addVersions(tab ? tab.translation_slugs : solution.translation_slugs, "/solutions", solution);
  }

  // custom pages live at /<slug>
  for (const page of customPages) {
    if (!page?.slug) continue;
    if (!isShownInCountry(page.city, country)) continue;
    const tab = siteTab(page);
    entries.push({
      loc: absolute(locale, `/${tab?.slug || page.slug}`),
      lastmod: lastmod(page),
    });
    addVersions(tab ? tab.translation_slugs : page.translation_slugs, "", page);
  }

  // no duplicate URLs
  const seen = new Set();
  return entries.filter((e) => !seen.has(e.loc) && seen.add(e.loc));
}

export function urlsetXml(entries) {
  const urls = entries
    .map(
      (e) =>
        `  <url>\n    <loc>${escapeXml(e.loc)}</loc>\n` +
        (e.lastmod ? `    <lastmod>${e.lastmod}</lastmod>\n` : "") +
        `  </url>`,
    )
    .join("\n");

  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
    { headers: XML_HEADERS },
  );
}

export function sitemapIndexXml(locales) {
  const items = locales
    .map(
      (l) =>
        `  <sitemap>\n    <loc>${escapeXml(sitemapUrl(l))}</loc>\n  </sitemap>`,
    )
    .join("\n");

  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${items}\n</sitemapindex>\n`,
    { headers: XML_HEADERS },
  );
}
