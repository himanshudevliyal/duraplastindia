"use strict";
import constants from "../../lib/constants/index.js";
import { DataTypes, QueryTypes } from "sequelize";
import {
  applyCountryContent,
  findCountryKey,
  normalizeCountry,
  GLOBAL_COUNTRY,
} from "../../helpers/country-seo.js";

// { [country]: { slug, category_id, pictures, title, description } } for
// product lists (each country's own URL, category, picture and title).
// `alias` = the product_pages table alias in the query.
export const COUNTRY_TITLES_SQL = (alias) => `COALESCE((
        SELECT jsonb_object_agg(e.key, jsonb_build_object(
          'slug', e.value->'slug',
          'category_id', e.value->'category_id',
          'pictures', e.value->'pictures',
          'title', e.value->'title',
          'description', e.value->'description',
          'translation_slugs', COALESCE((
            SELECT jsonb_object_agg(t.key, COALESCE(NULLIF(t.value->>'slug', ''), e.value->>'slug'))
            FROM jsonb_each(COALESCE(e.value->'translations', '{}'::jsonb)) t
            WHERE COALESCE(t.value->>'title', '') <> ''
          ), '{}'::jsonb)))
        FROM jsonb_each(${alias}.country_content) e
      ), '{}'::jsonb) AS country_titles`;

// SQL condition: the product uses :slug as its URL in some country
// SQL condition: some country tab has a :lang version with URL :slug
const LANG_SLUG_MATCH_SQL = (alias) => `EXISTS (
        SELECT 1 FROM jsonb_each(${alias}.country_content) e
        WHERE e.value->'translations'->(:lang)->>'slug' = :slug)`;

const SLUG_MATCH_SQL = (alias) => `(${alias}.slug = :slug OR EXISTS (
        SELECT 1 FROM jsonb_each(${alias}.country_content) e
        WHERE e.value->>'slug' = :slug))`;

// Slugs are unique per country only (/za/product/x and /ma/product/x may be
// two products), so a slug can match several products. Order: the product
// whose tab for this country (:country, lowercase name) uses the slug, then a
// product that is on this country under another slug (the website
// redirects), then any other.
const SLUG_ORDER_SQL = (alias, lang) => `CASE
        WHEN EXISTS (
          SELECT 1 FROM jsonb_each(${alias}.country_content) e
          WHERE lower(e.key) = :country
            AND ${lang ? "e.value->'translations'->(:lang)->>'slug'" : "e.value->>'slug'"} = :slug) THEN 0
        WHEN EXISTS (
          SELECT 1 FROM jsonb_each(${alias}.country_content) e
          WHERE lower(e.key) = :country) THEN 1
        ELSE 2
      END, ${alias}.created_at`;

let ProductPageModel = null;

const init = async (sequelize) => {
  ProductPageModel = sequelize.define(
    constants.models.PRODUCT_PAGE_TABLE,
    {
      id: {
        type: DataTypes.UUID,
        primaryKey: true,
        defaultValue: DataTypes.UUIDV4,
      },
      slug: {
        type: DataTypes.TEXT,
        // not unique: slugs are unique per country (see findUsedSlugs)
        allowNull: false,
      },
      title: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      city: {
        type: DataTypes.ARRAY(DataTypes.STRING),
        allowNull: false,
      },
      pictures: {
        type: DataTypes.JSONB,
        defaultValue: [],
      },
      description: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      category_id: {
        type: DataTypes.UUID,
        allowNull: true,
        references: {
          model: constants.models.CATEGORY_TABLE,
          key: "id",
        },
        onDelete: "CASCADE",
      },
      product_page_slug: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      content: { type: DataTypes.TEXT },

      // Global SEO (duraplast.com)
      meta_title: { type: DataTypes.TEXT },
      meta_description: { type: DataTypes.TEXT },
      meta_keywords: { type: DataTypes.TEXT },
      jsonld_schema: {
        type: DataTypes.JSONB,
        allowNull: true,
      },

      // Country-specific SEO, keyed by country code. Shape:
      // {
      //   "in": { meta_title, meta_description, meta_keywords, jsonld_schema, faq },
      //   "au": { ... },
      //   "us": { ... }
      // }
      country_seo: {
        type: DataTypes.JSONB,
        allowNull: false,
        defaultValue: {},
      },

      // Content of every selected country tab, incl. "Global" (main site):
      // { [country]: { title, description, content, overview, why_choose,
      //   applications, benefits, meta_*, jsonld_schema, faq } }
      // The base columns hold a copy of the primary tab (Global if selected,
      // else the first country) for lists and the dashboard table.
      country_content: {
        type: DataTypes.JSONB,
        allowNull: false,
        defaultValue: {},
      },

      overview: {
        type: DataTypes.JSONB,
        allowNull: true,
        defaultValue: {
          heading: "",
          paragraphs: [],
        },
      },

      why_choose: {
        type: DataTypes.JSONB,
        allowNull: true,
        defaultValue: {
          heading: "",
          short_paragraph: "",
          features: [],
        },
      },

      applications: {
        type: DataTypes.JSONB,
        allowNull: true,
        defaultValue: {
          heading: "",
          short_paragraph: "",
          features: [],
        },
      },

      benefits: {
        type: DataTypes.JSONB,
        allowNull: true,
        defaultValue: {
          heading: "",
          short_paragraph: "",
          features: [],
        },
      },

      faq: {
        type: DataTypes.JSONB,
        defaultValue: [],
        allowNull: false,
      },
    },
    {
      createdAt: "created_at",
      updatedAt: "updated_at",
      indexes: [
        { fields: ["title"] },
        { fields: ["category_id"] },
        { fields: ["product_page_slug"] },
      ],
    },
  );
  return ProductPageModel;
};

const bulkCreate = async (bulkData, transaction) => {
  const options = {};
  if (transaction) options.transaction = transaction;

  // Ensure city is array for each record
  const processedData = bulkData.map((item) => ({
    ...item,
    city: Array.isArray(item.city) ? item.city : item.city ? [item.city] : [],
  }));

  const data = await ProductPageModel.bulkCreate(processedData, options);

  return data.map((d) => d.dataValues);
};

const create = async (req, transaction) => {
  const options = {};
  if (transaction) options.transaction = transaction;

  // Ensure city is array

  const data = await ProductPageModel.create(
    {
      city: req.body.city,
      slug: req.body.slug,
      pictures: req.body.pictures || [],
      title: req.body.title,
      description: req.body.description,
      content: req.body.content,
      category_id: req.body.category_id,
      product_page_slug: req.body.product_page_slug,
      meta_title: req.body.meta_title,
      meta_description: req.body.meta_description,
      meta_keywords: req.body.meta_keywords,
      jsonld_schema: req.body.jsonld_schema,
      country_seo: req.body.country_seo || {},
      country_content: req.body.country_content || {},
      faq: req.body.faq || [],

      overview: req.body.overview || { heading: "", paragraphs: [] },
      why_choose: req.body.why_choose || {
        heading: "",
        short_paragraph: "",
        features: [],
      },
      applications: req.body.applications || {
        heading: "",
        short_paragraph: "",
        features: [],
      },
      benefits: req.body.benefits || {
        heading: "",
        short_paragraph: "",
        features: [],
      },
    },
    options,
  );

  return data.dataValues;
};

const update = async (req, id, transaction) => {
  const options = {
    where: { id: req?.params?.id || id },
    returning: true,
    raw: true,
  };

  if (transaction) options.transaction = transaction;

  return await ProductPageModel.update(
    {
      city: req.body.city,
      slug: req.body.slug,
      pictures: req.body.pictures || [],
      title: req.body.title,
      description: req.body.description,
      content: req.body.content,
      category_id: req.body.category_id,
      product_page_slug: req.body.product_page_slug,
      meta_title: req.body.meta_title,
      meta_description: req.body.meta_description,
      meta_keywords: req.body.meta_keywords,
      jsonld_schema: req.body.jsonld_schema,
      country_seo: req.body.country_seo || {},
      country_content: req.body.country_content || {},
      faq: req.body.faq || [],

      overview: req.body.overview || { heading: "", paragraphs: [] },
      why_choose: req.body.why_choose || {
        heading: "",
        short_paragraph: "",
        features: [],
      },
      applications: req.body.applications || {
        heading: "",
        short_paragraph: "",
        features: [],
      },
      benefits: req.body.benefits || {
        heading: "",
        short_paragraph: "",
        features: [],
      },
    },
    options,
  );
};

const get = async (req) => {
  const whereConditions = [];
  const queryParams = {};

  const q = req.query.q || null;
  if (q) {
    whereConditions.push(
      `(prdp.title ILIKE :query OR prdp.product_page_slug ILIKE :query)`,
    );
    queryParams.query = `%${q}%`;
  }

  const isMain = req.query.main || null;
  if (isMain === "true") {
    whereConditions.push("prdp.product_page_slug IS NULL");
  }

  // ?country=South Africa (dashboard filter) => products on that site, with
  // that site's slug / title
  const country = req.query.country ? String(req.query.country) : null;
  if (country) {
    whereConditions.push(`:country = ANY(prdp.city)`);
    queryParams.country = country;
  }

  // Filter by city
  const cities = req.query.cities ? req.query.cities.split(".") : null;
  if (cities?.length) {
    whereConditions.push(`prdp.city && :cities::text[]`);
    queryParams.cities = cities;
  }

  // Filter by category
  const categories = req.query.categories
    ? req.query.categories.split(".")
    : null;

  if (categories?.length) {
    whereConditions.push(`prdp.category_id = ANY(:categories)`);
    queryParams.categories = `{${categories.join(",")}}`;
  }

  // Filter by page slug
  const productPageSlug = req.query.page_slug || null;
  if (productPageSlug) {
    whereConditions.push(`prdp.product_page_slug = :productPageSlug`);
    queryParams.productPageSlug = productPageSlug;
  }

  const whereClause = whereConditions.length
    ? `WHERE ${whereConditions.join(" AND ")}`
    : "";

  // Pagination
  const isPagination =
    req.query.page !== undefined || req.query.limit !== undefined;

  const page = Number(req.query.page || 1);
  const limit = Number(req.query.limit || 10);
  const offset = (page - 1) * limit;

  let query = `
    SELECT
      prdp.id,
      prdp.slug,
      prdp.title,
      prdp.city,
      prdp.product_page_slug,
      prdp.pictures,
      prdp.description,
      prdp.created_at,
      prdp.category_id,
      ${COUNTRY_TITLES_SQL("prdp")}
    FROM ${constants.models.PRODUCT_PAGE_TABLE} prdp
    LEFT JOIN ${constants.models.CATEGORY_TABLE} cat
      ON cat.id = prdp.category_id
    ${whereClause}
    ORDER BY prdp.created_at DESC
  `;

  if (isPagination) {
    query += `
      LIMIT :limit
      OFFSET :offset
    `;
  }

  const countQuery = `
    SELECT COUNT(prdp.id)::integer AS total
    FROM ${constants.models.PRODUCT_PAGE_TABLE} prdp
    LEFT JOIN ${constants.models.CATEGORY_TABLE} cat
      ON cat.id = prdp.category_id
    ${whereClause}
  `;

  const replacements = { ...queryParams };

  if (isPagination) {
    replacements.limit = limit;
    replacements.offset = offset;
  }

  const products = await ProductPageModel.sequelize.query(query, {
    replacements,
    type: QueryTypes.SELECT,
    raw: true,
  });

  const count = await ProductPageModel.sequelize.query(countQuery, {
    replacements: queryParams,
    type: QueryTypes.SELECT,
    raw: true,
    plain: true,
  });

  return {
    products: country
      ? products.map((p) => {
          const tab = p.country_titles?.[findCountryKey(p.country_titles, country)];
          return tab
            ? {
                ...p,
                slug: tab.slug || p.slug,
                product_page_slug: tab.slug || p.product_page_slug,
                title: tab.title || p.title,
              }
            : p;
        })
      : products,
    total: count?.total ?? 0,
  };
};

const getById = async (req, id) => {
  return await ProductPageModel.findOne({
    where: { id: req.params?.id || id },
    order: [["created_at", "DESC"]],
    limit: 1,
    raw: true,
    plain: true,
  });
};

const getBySlug = async (req, slug) => {
  const query = `
    SELECT
      prdp.id,
      prdp.slug,
      prdp.title,
      prdp.city,
      prdp.product_page_slug,
      prdp.pictures,
      prdp.description,
      prdp.content,
      prdp.category_id,

      prdp.overview,
      prdp.why_choose,
      prdp.applications,
      prdp.benefits,

      prdp.meta_title,
      prdp.meta_description,
      prdp.meta_keywords,
      prdp.jsonld_schema,
      prdp.country_seo,
      prdp.country_content,
      prdp.faq,

      prdp.created_at,
      prdp.updated_at,

      cat.title AS category_title
    FROM ${constants.models.PRODUCT_PAGE_TABLE} prdp
    LEFT JOIN ${constants.models.CATEGORY_TABLE} cat
      ON cat.id = prdp.category_id
    WHERE ${req.query?.lang ? LANG_SLUG_MATCH_SQL("prdp") : SLUG_MATCH_SQL("prdp")}
    ORDER BY ${SLUG_ORDER_SQL("prdp", !!req.query?.lang)}
    LIMIT 1
  `;

  const record = await ProductPageModel.sequelize.query(query, {
    replacements: {
      slug: req.params?.slug || slug,
      lang: req.query?.lang || null,
      country: normalizeCountry(req.query?.country || GLOBAL_COUNTRY),
    },
    type: QueryTypes.SELECT,
    raw: true,
    plain: true,
  });

  if (!record) return record;

  // ?country=za (URL code) / South Africa / Global => that country's tab.
  // Its `slug` may differ from the requested one (the website redirects).
  // ?lang=fr => that language version of the tab (null when missing).
  return applyCountryContent(record, req.query?.country, req.query?.lang || null);
};

// Language slugs already used by another product in the same country:
// pairs [{ country, lang, slug }] => the used ones.
const findUsedTranslationSlugs = async (pairs, excludeId) => {
  const used = [];
  for (const { country, lang, slug } of pairs) {
    const rows = await ProductPageModel.sequelize.query(
      `SELECT 1 FROM ${constants.models.PRODUCT_PAGE_TABLE} prdp
        WHERE prdp.country_content->(:country)->'translations'->(:lang)->>'slug' = :slug
          AND (CAST(:excludeId AS uuid) IS NULL OR prdp.id <> CAST(:excludeId AS uuid))
        LIMIT 1`,
      {
        replacements: { country, lang, slug, excludeId: excludeId || null },
        type: QueryTypes.SELECT,
      },
    );
    if (rows.length) used.push({ country, lang, slug });
  }
  return used;
};

// Slugs already used by another product in the same country (tab):
// pairs [{ country, slug }] => the used ones. The same slug may be used in
// another country (/za/product/x and /ma/product/x).
const findUsedSlugs = async (pairs, excludeId) => {
  const used = [];
  for (const { country, slug } of pairs) {
    const rows = await ProductPageModel.sequelize.query(
      `SELECT 1 FROM ${constants.models.PRODUCT_PAGE_TABLE} prdp
        WHERE prdp.country_content->(:country)->>'slug' = :slug
          AND (CAST(:excludeId AS uuid) IS NULL OR prdp.id <> CAST(:excludeId AS uuid))
        LIMIT 1`,
      {
        replacements: { country, slug, excludeId: excludeId || null },
        type: QueryTypes.SELECT,
      },
    );
    if (rows.length) used.push({ country, slug });
  }
  return used;
};

const deleteById = async (req, id, transaction) => {
  const options = { where: { id: req.params?.id || id } };
  if (transaction) options.transaction = transaction;

  return await ProductPageModel.destroy(options);
};

const getProductByCategory = async () => {
  const query = `
    SELECT 
      c.title AS category_name,
      COUNT(p.id)::int AS product_count
    FROM ${constants.models.PRODUCT_PAGE_TABLE} p
    JOIN ${constants.models.CATEGORY_TABLE} c ON c.id = p.category_id
    GROUP BY c.title
    ORDER BY product_count DESC;
  `;

  return await ProductPageModel.sequelize.query(query, {
    type: QueryTypes.SELECT,
  });
};

export default {
  findUsedTranslationSlugs,
  init: init,
  bulkCreate: bulkCreate,
  create: create,
  update: update,
  getById: getById,
  getBySlug: getBySlug,
  findUsedSlugs: findUsedSlugs,
  get: get,
  deleteById: deleteById,
  getProductByCategory: getProductByCategory,
};