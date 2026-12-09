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

let SolutionModel = null;

const init = async (sequelize) => {
  SolutionModel = sequelize.define(
    constants.models.SOLUTION_TABLE,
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
      category_id: {
        type: DataTypes.UUID,
        allowNull: true,
        references: {
          model: constants.models.CATEGORY_TABLE,
          key: "id",
        },
        onDelete: "CASCADE",
      },
      date: {
        type: DataTypes.DATE,
        allowNull: true,
        defaultValue: DataTypes.NOW,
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

      // Sites the solution is on ("Global" = main site, + countries)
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

      // Country-specific SEO, keyed by country name (same as product pages):
      // { "India": { meta_title, meta_description, meta_keywords, jsonld_schema, faq } }
      country_seo: {
        type: DataTypes.JSONB,
        allowNull: false,
        defaultValue: {},
      },

      // Language versions (e.g. French on /ma/fr/...):
      // { fr: { title, slug, description, content, meta_*, jsonld_schema, faq } }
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
      indexes: [{ fields: ["title"] }, { fields: ["category_id"] }],
    },
  );
  return SolutionModel;
};

const bulkCreate = async (bulkData, transaction) => {
  const options = {};
  if (transaction) options.transaction = transaction;

  const data = await SolutionModel.bulkCreate(bulkData, options);

  return data.dataValues;
};

const create = async (req, transaction) => {
  const options = {};
  if (transaction) options.transaction = transaction;

  const data = await SolutionModel.create(
    {
      slug: req.body.slug,
      pictures: req.body.pictures,
      title: req.body.title,
      description: req.body.description,
      date: req.body.date,
      content: req.body.content,
      category_id: req.body.category_id,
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

  return await SolutionModel.update(
    {
      slug: req.body.slug,
      pictures: req.body.pictures,
      title: req.body.title,
      description: req.body.description,
      date: req.body.date,
      content: req.body.content,
      category_id: req.body.category_id,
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
    },
    options,
  );
};

const get = async (req) => {
  const whereConditions = [];
  const queryParams = {};
  const q = req.query.q ? req.query.q : null;
  if (q) {
    // every site tab's title / slug too
    whereConditions.push(SITE_SEARCH_SQL("blg"));
    queryParams.query = `%${q}%`;
  }

  // website: active solutions only; dashboard (req.includeDrafts): all
  if (!req.includeDrafts) whereConditions.push(`blg.status = 'active'`);

  // ?status=active / draft (dashboard filter)
  if (["active", "draft"].includes(req.query.status)) {
    whereConditions.push(`blg.status = :status`);
    queryParams.status = req.query.status;
  }

  // ?country=India / Global => solutions of that site (old rows without a
  // country count as Global)
  const country = req.query.country ? String(req.query.country) : null;
  if (country) {
    whereConditions.push(`(:country = ANY(blg.city) OR (cardinality(blg.city) = 0 AND :country = 'Global'))`);
    queryParams.country = country;
  }

  const categories = req.query.categories
    ? req.query.categories.split(".")
    : null;
  if (categories?.length) {
    whereConditions.push(`blg.category_id = ANY(:categories)`);
    queryParams.categories = `{${categories.join(",")}}`;
  }

  const page = req.query.page ? Number(req.query.page) : 1;
  const limit = req.query.limit ? Number(req.query.limit) : null;
  const offset = (page - 1) * limit;

  let whereClause = "";
  if (whereConditions.length) {
    whereClause = `WHERE ${whereConditions.join(" AND ")}`;
  }

  const query = `
  SELECT 
      blg.id, blg.slug, blg.title, blg.pictures, blg.description, blg.date, blg.city, blg.status, blg.created_at,
      blg.updated_at, ${TRANSLATION_SLUGS_SQL("blg")}, ${SITE_TITLES_SQL("blg")}
    FROM ${constants.models.SOLUTION_TABLE} blg
    LEFT JOIN ${constants.models.CATEGORY_TABLE} cat ON cat.id = blg.category_id
    ${whereClause}
    ORDER BY blg.created_at DESC
    LIMIT :limit OFFSET :offset
  `;

  const countQuery = `
  SELECT 
     COUNT(blg.id) OVER()::integer as total
    FROM ${constants.models.SOLUTION_TABLE} blg
    LEFT JOIN ${constants.models.CATEGORY_TABLE} cat ON cat.id = blg.category_id
    ${whereClause}
  `;
  // LEFT JOIN ${constants.models.PACKAGE_TABLE} pkg ON pkg.id IN (SELECT jsonb_array_elements_text(cat.packages)::uuid)

  const solutions = await SolutionModel.sequelize.query(query, {
    replacements: { ...queryParams, limit, offset },
    type: QueryTypes.SELECT,
    raw: true,
  });

  const count = await SolutionModel.sequelize.query(countQuery, {
    replacements: { ...queryParams },
    type: QueryTypes.SELECT,
    raw: true,
    plain: true,
  });

  // ?country= => that site's slug / title / description
  return {
    solutions: solutions.map((b) => localizeRow(b, country)),
    total: count?.total ?? 0,
  };
};

const getById = async (req, id) => {
  return await SolutionModel.findOne({
    where: { id: req.params?.id || id },
    order: [["created_at", "DESC"]],
    limit: 1,
    raw: true,
    plain: true,
  });
};

const getBySlug = async (req, slug) => {
  let query = `
  SELECT
      blg.*,
      cat.title as category_title
    FROM ${constants.models.SOLUTION_TABLE} blg
    LEFT JOIN ${constants.models.CATEGORY_TABLE} cat ON cat.id = blg.category_id
    WHERE ${SITE_SLUG_MATCH_SQL("blg", !!req.query?.lang)}
    -- a slug may be used on several sites: this site's solution first
    ORDER BY ${SITE_SLUG_ORDER_SQL("blg", !!req.query?.lang)}
    LIMIT 1
  `;

  const record = await SolutionModel.sequelize.query(query, {
    replacements: {
      slug: req.params?.slug || slug,
      lang: req.query?.lang || null,
      site: siteKey(req.query?.country),
    },
    type: QueryTypes.SELECT,
    raw: true,
    plain: true,
  });

  if (!record) return record;
  // drafts are not shown on the website
  if (record.status === "draft" && !req.includeDrafts) return null;

  // ?country=za (URL code) or ?country=South Africa (name) => that site's
  // tab; ?lang=fr => its language version (null when it does not exist).
  // Its slug may differ from the requested one (the website redirects).
  return applySiteContent(record, req.query?.country, req.query?.lang || null);
};

const deleteById = async (req, id, transaction) => {
  const options = { where: { id: req.params?.id || id } };
  if (transaction) options.transaction = transaction;

  return await SolutionModel.destroy(options);
};

const getProductByCategory = async () => {
  const query = `
    SELECT 
      c.title AS category_name,
      COUNT(p.id)::int AS product_count
    FROM ${constants.models.SOLUTION_TABLE} p
    JOIN ${constants.models.CATEGORY_TABLE} c ON c.id = p.category_id
    GROUP BY c.title
    ORDER BY product_count DESC;
  `;

  return await SolutionModel.sequelize.query(query, {
    type: QueryTypes.SELECT,
  });
};

export default {
  init: init,
  bulkCreate: bulkCreate,
  create: create,
  update: update,
  getById: getById,
  getBySlug: getBySlug,
  get: get,
  deleteById: deleteById,
  getProductByCategory: getProductByCategory,
};
