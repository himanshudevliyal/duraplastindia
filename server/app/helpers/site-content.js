// Blogs and custom pages on several sites (like product pages).
//
// record.city = the sites: ["Global", "South Africa", ...] ("Global" = main
// site). record.country_content[site] = that site's own content:
//   { slug, title, description, content, meta_title, meta_description,
//     meta_keywords, jsonld_schema, faq, translations }
// translations = its language versions ({ fr: { title, slug, ... } }).
// A slug is unique per site: /za/blog/x can be used once, /ma/blog/x may be
// another blog. The base columns hold a copy of the primary tab (Global if
// selected, else the first site) for the dashboard lists.
import {
  GLOBAL_COUNTRY,
  SITE_MATCH_SQL,
  findCountryKey,
} from "./country-seo.js";
import {
  applyTranslation,
  cleanTranslations,
  toSlug,
  translationSlugs,
} from "./translations.js";

export const SITE_FIELDS = [
  "slug",
  "title",
  "description",
  "content",
  "meta_title",
  "meta_description",
  "meta_keywords",
  "jsonld_schema",
  "faq",
  "translations",
];

const isBlank = (v) =>
  v === undefined ||
  v === null ||
  (typeof v === "string" && v.trim() === "") ||
  (Array.isArray(v) && v.length === 0);

// SQL select column for lists: { [site]: { slug, title, description,
// translation_slugs } }. `alias` = table alias.
export const SITE_TITLES_SQL = (alias) => `COALESCE((
        SELECT jsonb_object_agg(e.key, jsonb_build_object(
          'slug', e.value->'slug',
          'title', e.value->'title',
          'description', e.value->'description',
          'translation_slugs', COALESCE((
            SELECT jsonb_object_agg(t.key, COALESCE(NULLIF(t.value->>'slug', ''), e.value->>'slug'))
            FROM jsonb_each(COALESCE(e.value->'translations', '{}'::jsonb)) t
            WHERE COALESCE(t.value->>'title', '') <> ''
          ), '{}'::jsonb)))
        FROM jsonb_each(${alias}.country_content) e
      ), '{}'::jsonb) AS site_titles`;

// SQL condition for the list search (:query = "%text%"): the title / slug of
// the base columns or of any site tab or its language versions.
export const SITE_SEARCH_SQL = (alias) => `(${alias}.title ILIKE :query
        OR ${alias}.slug ILIKE :query
        OR EXISTS (
          SELECT 1 FROM jsonb_each(${alias}.country_content) e
          WHERE e.value->>'title' ILIKE :query
            OR e.value->>'slug' ILIKE :query
            OR EXISTS (
              SELECT 1 FROM jsonb_each(COALESCE(e.value->'translations', '{}'::jsonb)) t
              WHERE t.value->>'title' ILIKE :query OR t.value->>'slug' ILIKE :query)))`;

// SQL condition: some site uses :slug (lang: its :lang version uses it)
export const SITE_SLUG_MATCH_SQL = (alias, lang) =>
  lang
    ? `(${alias}.translations->(:lang)->>'slug' = :slug OR EXISTS (
        SELECT 1 FROM jsonb_each(${alias}.country_content) e
        WHERE e.value->'translations'->(:lang)->>'slug' = :slug))`
    : `(${alias}.slug = :slug OR EXISTS (
        SELECT 1 FROM jsonb_each(${alias}.country_content) e
        WHERE e.value->>'slug' = :slug))`;

// ORDER BY for a slug look-up: the row whose tab for :site uses the slug,
// then a row on :site under another slug (the website redirects), then any.
export const SITE_SLUG_ORDER_SQL = (alias, lang) => `CASE
        WHEN EXISTS (
          SELECT 1 FROM jsonb_each(${alias}.country_content) e
          WHERE lower(e.key) = :site
            AND ${lang ? "e.value->'translations'->(:lang)->>'slug'" : "e.value->>'slug'"} = :slug) THEN 0
        WHEN ${SITE_MATCH_SQL(alias)} THEN 1
        ELSE 2
      END, ${alias}.created_at`;

// Record for one site (?country=za / South Africa / Global; none = Global)
// and language. Returns the site's content in the base fields plus
//   country: the site, country_slugs: { [site]: slug } of every site,
//   country_translation_slugs: { [site]: { fr: slug } },
//   translation_slugs: this site's language versions.
// null when the language version does not exist.
export const applySiteContent = (record, rawCountry, lang) => {
  if (!record) return record;
  const { country_content: content = {}, country_seo, ...rest } = record;
  const sites = rest.city?.length ? rest.city : [GLOBAL_COUNTRY];

  const key = findCountryKey(content, rawCountry || GLOBAL_COUNTRY);
  const tab = key ? content[key] : null;
  const merged = { ...rest };
  if (tab) {
    SITE_FIELDS.forEach((f) => {
      if (tab[f] !== undefined) merged[f] = tab[f];
    });
  }

  const slugOf = (site) => content[site]?.slug || rest.slug;
  const country_slugs = Object.fromEntries(sites.map((s) => [s, slugOf(s)]));
  const country_translation_slugs = Object.fromEntries(
    sites
      .filter((s) => content[s]?.translations)
      .map((s) => [s, translationSlugs(content[s].translations, slugOf(s))]),
  );

  const out = applyTranslation({ ...merged, translations: merged.translations ?? {} }, lang);
  if (!out) return null;
  return { ...out, country: key ?? null, country_slugs, country_translation_slugs };
};

// List row (with site_titles) for one site: that site's slug / title /
// description / language slugs.
export const localizeRow = (row, rawCountry) => {
  if (!row || !rawCountry) return row;
  const key = findCountryKey(row.site_titles, rawCountry);
  const tab = key ? row.site_titles[key] : null;
  if (!tab) return row;
  return {
    ...row,
    slug: tab.slug || row.slug,
    title: isBlank(tab.title) ? row.title : tab.title,
    description: isBlank(tab.description) ? row.description : tab.description,
    translation_slugs: tab.translation_slugs || {},
  };
};

// Request body => country_content of the selected sites, and the primary
// tab copied into the base fields. Returns an error message or null.
// body.city: the sites; body.country_content: { [site]: tab }.
export const prepareSiteContent = (body) => {
  const city = Array.isArray(body.city) ? body.city.filter(Boolean) : [];
  if (!city.length) return "Select Global and/or at least 1 country.";

  const tabs =
    body.country_content && typeof body.country_content === "object"
      ? body.country_content
      : {};
  const content = {};

  for (const site of city) {
    const tab = tabs[site];
    if (!tab || isBlank(tab.title)) return `${site}: title is required.`;
    const slug = toSlug(tab.slug || tab.title);
    if (!slug) return `${site}: URL slug is required.`;

    content[site] = {
      slug,
      title: String(tab.title).trim(),
      description: tab.description ?? "",
      content: tab.content ?? "",
      meta_title: tab.meta_title ?? "",
      meta_description: tab.meta_description ?? "",
      meta_keywords: tab.meta_keywords ?? "",
      jsonld_schema: isBlank(tab.jsonld_schema) ? null : tab.jsonld_schema,
      faq: Array.isArray(tab.faq) ? tab.faq : [],
      translations: cleanTranslations(tab.translations) ?? {},
    };
  }

  const primary = city.includes(GLOBAL_COUNTRY) ? GLOBAL_COUNTRY : city[0];
  SITE_FIELDS.forEach((f) => {
    body[f] = content[primary][f];
  });
  body.city = city;
  body.country_content = content;
  // replaced by the site tabs
  body.country_seo = {};
  return null;
};

// Slugs of these tabs already used on the same site by another row:
// ['South Africa "x"', 'Morocco FR "y"'] (empty = fine). `table` = table name.
export const findSiteSlugClashes = async (sequelize, table, content, ownId) => {
  const clashes = [];
  const used = async (path, replacements) => {
    const [rows] = await sequelize.query(
      `SELECT t.id FROM "${table}" t
        WHERE ${path} = :slug
          AND (CAST(:ownId AS uuid) IS NULL OR t.id <> CAST(:ownId AS uuid))
        LIMIT 1`,
      { replacements: { ...replacements, ownId: ownId ?? null } },
    );
    return rows.length > 0;
  };

  for (const [site, tab] of Object.entries(content || {})) {
    if (await used(`t.country_content->(:site)->>'slug'`, { site, slug: tab.slug })) {
      clashes.push(`${site} "${tab.slug}"`);
    }
    for (const [lang, version] of Object.entries(tab.translations || {})) {
      if (!version?.slug) continue;
      if (
        await used(`t.country_content->(:site)->'translations'->(:lang)->>'slug'`, {
          site,
          lang,
          slug: version.slug,
        })
      ) {
        clashes.push(`${site} ${lang.toUpperCase()} "${version.slug}"`);
      }
    }
  }
  return clashes;
};
