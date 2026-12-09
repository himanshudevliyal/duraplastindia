"use strict";
import constants from "../../lib/constants/index.js";
import { DataTypes, QueryTypes } from "sequelize";
import { siteKey } from "../../helpers/country-seo.js";
import { TRANSLATION_SLUGS_SQL } from "../../helpers/translations.js";
import {
  SITE_SEARCH_SQL,
  SITE_SLUG_MATCH_SQL,
  SITE_SLUG_ORDER_SQL,
  SITE_TITLES_SQL,
  applySiteContent,
  localizeRow,
} from "../../helpers/site-content.js";

// Custom pages: standalone website pages served at /<slug> (and /<country>/<slug>).
let CustomPageModel = null;

const init = async (sequelize) => {
  CustomPageModel = sequelize.define(
    constants.models.CUSTOM_PAGE_TABLE,
    {
      id: {
        type: DataTypes.UUID,
        primaryKey: true,
        defaultValue: DataTypes.UUIDV4,
      },
      slug: {
        type: DataTypes.TEXT,
        // not unique: unique per site (Global / country), checked on save
        allowNull: false,
      },
      title: {
        type: DataTypes.STRING,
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
      content: { type: DataTypes.TEXT },
      meta_title: { type: DataTypes.TEXT },
      meta_description: { type: DataTypes.TEXT },
      meta_keywords: { type: DataTypes.TEXT },
      jsonld_schema: {
        type: DataTypes.JSONB,
        allowNull: true,
      },

      // "active" = shown on the website, "draft" = dashboard only
      status: {
        type: DataTypes.STRING,
        allowNull: false,
        defaultValue: "active",
      },

      // Countries the page is shown in. Empty => shown in every country.
      city: {
        type: DataTypes.ARRAY(DataTypes.STRING),
        allowNull: false,
        defaultValue: [],
      },

      faq: {
        type: DataTypes.JSONB,
        allowNull: false,
        defaultValue: [],
      },

      // Country-specific SEO, keyed by country name (same as blogs / product pages):
      // { "India": { meta_title, meta_description, meta_keywords, jsonld_schema, faq } }
      country_seo: {
        type: DataTypes.JSONB,
        allowNull: false,
        defaultValue: {},
      },

      // Language versions (e.g. French on /ma/fr/<slug>), each with its own
      // slug: { fr: { title, slug, description, content, meta_*, ... } }
      // — see helpers/translations.js
      translations: {
        type: DataTypes.JSONB,
        allowNull: false,
        defaultValue: {},
      },

      // Content of every site: { [site]: { slug, title, description, content,
      // meta_*, jsonld_schema, faq, translations } } — helpers/site-content.js.
      // The base columns hold a copy of the primary site (Global if selected).
      country_content: {
        type: DataTypes.JSONB,
        allowNull: false,
        defaultValue: {},
      },
    },
    {
      createdAt: "created_at",
      updatedAt: "updated_at",
      indexes: [{ fields: ["title"] }, { fields: ["slug"] }],
    },
  );
  return CustomPageModel;
};

const fields = (req) => ({
  slug: req.body.slug,
  pictures: req.body.pictures || [],
  title: req.body.title,
  description: req.body.description,
  content: req.body.content,
  meta_title: req.body.meta_title,
  meta_description: req.body.meta_description,
  meta_keywords: req.body.meta_keywords,
  jsonld_schema: req.body.jsonld_schema || null,
  city: Array.isArray(req.body.city) ? req.body.city : [],
  status: req.body.status === "draft" ? "draft" : "active",
  faq: req.body.faq || [],
  country_seo: req.body.country_seo || {},
  // not sent => unchanged (undefined is skipped)
  translations: req.body.translations,
  country_content: req.body.country_content,
});

const create = async (req, transaction) => {
  const options = {};
  if (transaction) options.transaction = transaction;

  const data = await CustomPageModel.create(fields(req), options);

  return data.dataValues;
};

const update = async (req, id, transaction) => {
  const options = {
    where: { id: req?.params?.id || id },
    returning: true,
    raw: true,
  };

  if (transaction) options.transaction = transaction;

  return await CustomPageModel.update(fields(req), options);
};

const get = async (req) => {
  const whereConditions = [];
  const queryParams = {};

  const q = req.query.q ? req.query.q : null;
  if (q) {
    // every site tab's title / slug too
    whereConditions.push(SITE_SEARCH_SQL("cp"));
    queryParams.query = `%${q}%`;
  }

  // website: active pages only; dashboard (req.includeDrafts): all
  if (!req.includeDrafts) whereConditions.push(`cp.status = 'active'`);

  // ?status=active / draft (dashboard filter)
  if (["active", "draft"].includes(req.query.status)) {
    whereConditions.push(`cp.status = :status`);
    queryParams.status = req.query.status;
  }

  // ?country=India / Global => pages of that site (old rows without a
  // country count as Global)
  const country = req.query.country ? String(req.query.country) : null;
  if (country) {
    whereConditions.push(
      `(:country = ANY(cp.city) OR (cardinality(cp.city) = 0 AND :country = 'Global'))`,
    );
    queryParams.country = country;
  }

  const page = req.query.page ? Number(req.query.page) : 1;
  const limit = req.query.limit ? Number(req.query.limit) : null;
  const offset = (page - 1) * (limit || 0);

  const whereClause = whereConditions.length
    ? `WHERE ${whereConditions.join(" AND ")}`
    : "";

  const query = `
    SELECT
      cp.id, cp.slug, cp.title, cp.pictures, cp.description, cp.city, cp.status,
      cp.created_at, cp.updated_at, ${TRANSLATION_SLUGS_SQL("cp")},
      ${SITE_TITLES_SQL("cp")}
    FROM ${constants.models.CUSTOM_PAGE_TABLE} cp
    ${whereClause}
    ORDER BY cp.created_at DESC
    LIMIT :limit OFFSET :offset
  `;

  const countQuery = `
    SELECT COUNT(cp.id)::integer AS total
    FROM ${constants.models.CUSTOM_PAGE_TABLE} cp
    ${whereClause}
  `;

  const pages = await CustomPageModel.sequelize.query(query, {
    replacements: { ...queryParams, limit, offset },
    type: QueryTypes.SELECT,
    raw: true,
  });

  const count = await CustomPageModel.sequelize.query(countQuery, {
    replacements: { ...queryParams },
    type: QueryTypes.SELECT,
    raw: true,
    plain: true,
  });

  // ?country= => that site's slug / title / description
  return {
    pages: pages.map((p) => localizeRow(p, country)),
    total: count?.total ?? 0,
  };
};

const getById = async (req, id) => {
  return await CustomPageModel.findOne({
    where: { id: req.params?.id || id },
    raw: true,
    plain: true,
  });
};

// Page using this slug (lang: its language version uses it). A slug may be
// used on several sites (/za/x and /ma/x): this site's page first.
const getBySlug = async (req, slug) => {
  const lang = req.query?.lang || null;
  const rows = await CustomPageModel.sequelize.query(
    `SELECT * FROM ${constants.models.CUSTOM_PAGE_TABLE} cp
      WHERE ${SITE_SLUG_MATCH_SQL("cp", !!lang)}
      ORDER BY ${SITE_SLUG_ORDER_SQL("cp", !!lang)}
      LIMIT 1`,
    {
      replacements: {
        slug: req.params?.slug || slug,
        lang,
        site: siteKey(req.query?.country),
      },
      type: QueryTypes.SELECT,
      raw: true,
    },
  );
  const record = rows[0] ?? null;
  if (!record) return record;
  // drafts are not shown on the website
  if (record.status === "draft" && !req.includeDrafts) return null;

  // ?country=za (URL code) or ?country=South Africa (name) => that site's
  // tab; ?lang=fr => its language version (null when it does not exist).
  // Its slug may differ from the requested one (the website redirects).
  return applySiteContent(record, req.query?.country, lang);
};

const deleteById = async (req, id, transaction) => {
  const options = { where: { id: req.params?.id || id } };
  if (transaction) options.transaction = transaction;

  return await CustomPageModel.destroy(options);
};

export default {
  init,
  create,
  update,
  get,
  getById,
  getBySlug,
  deleteById,
};
