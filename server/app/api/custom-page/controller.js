"use strict";
import table from "../../db/models.js";
import { StatusCodes } from "http-status-codes";
import { cleanupFiles } from "../../helpers/cleanup-files.js";
import { sequelize } from "../../db/postgres.js";
import { getItemsToDelete } from "../../helpers/filter.js";
import { z } from "zod";
import auth from "../../helpers/auth.js";
import constants from "../../lib/constants/index.js";
import {
  findSiteSlugClashes,
  prepareSiteContent,
} from "../../helpers/site-content.js";

// Custom pages live at the website root (/<slug>), so a slug must not take
// the place of an existing website route or a country prefix.
const RESERVED_SLUGS = [
  // website routes
  "about",
  "become-a-distributor",
  "blog",
  "blogs",
  "channel-partners",
  "contact",
  "our-begining",
  "our-works",
  "policy-statement",
  "product",
  "products",
  "category",
  "login",
  "api",
  "sitemap",
  "robots",
  // country prefixes (client/web/src/i18n/routing.js)
  "global",
  "in",
  "au",
  "nz",
  "us",
  "gb",
  "ae",
  "za",
  "eg",
  "ng",
  "ma",
  "dz",
  "ke",
  "tz",
];

const faqSchema = z
  .array(
    z.object({
      q: z.string().trim().min(3, "Question must be at least 3 characters long."),
      a: z.string().trim().min(3, "Answer must be at least 3 characters long."),
    }),
  )
  .optional();

export const schema = z.object({
  title: z.string().trim().min(1, "Title is required"),
  slug: z
    .string()
    .min(1, "Slug is required")
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Invalid slug format")
    .refine((slug) => !RESERVED_SLUGS.includes(slug), {
      message: "This slug is reserved for an existing page. Use another slug.",
    }),
  description: z.string().optional().nullable(),
  content: z.string().optional().nullable(),
  meta_title: z.string().optional(),
  meta_description: z.string().optional(),
  meta_keywords: z.string().optional(),
  jsonld_schema: z.any().optional(),
  status: z.enum(["active", "draft"]).optional(),
  // sites: "Global" (main site) and / or countries, each with its own tab
  city: z
    .array(z.string())
    .min(1, "Select Global and/or at least 1 country."),
  faq: faqSchema,
  // country-specific SEO: { India: {...}, Australia: {...} } (all optional)
  country_seo: z
    .record(
      z.string(),
      z.object({
        meta_title: z.string().optional(),
        meta_description: z.string().optional(),
        meta_keywords: z.string().optional(),
        jsonld_schema: z.any().optional(),
        faq: faqSchema,
      }),
    )
    .optional(),
});

// /<country>/<lang>/... : a page slug must not be a language code
const isLanguageCode = async (slug) =>
  !!(await table.LanguageModel.getLanguage(slug));

// Site tabs (city + country_content, see helpers/site-content.js): checks
// them and copies the primary tab into the base fields. Every slug (and
// language slug) must not be reserved / a language code, and is unique per
// site (/za/x once; /ma/x may be another page).
// => null when fine, else { code, message }.
const checkSites = async (req, ownId) => {
  const invalid = prepareSiteContent(req.body);
  if (invalid) return { code: StatusCodes.BAD_REQUEST, message: invalid };

  for (const [site, tab] of Object.entries(req.body.country_content)) {
    const slugs = [
      ["", tab.slug],
      ...Object.entries(tab.translations || {}).map(([lang, v]) => [
        `${lang.toUpperCase()} `,
        v?.slug,
      ]),
    ];
    for (const [label, slug] of slugs) {
      if (!slug) continue; // language version not filled yet
      if (RESERVED_SLUGS.includes(slug) || (await isLanguageCode(slug))) {
        return {
          code: StatusCodes.BAD_REQUEST,
          message: `${site} ${label}slug "${slug}" is reserved (an existing page or a language code). Use another slug.`,
        };
      }
    }
  }

  const clashes = await findSiteSlugClashes(
    sequelize,
    constants.models.CUSTOM_PAGE_TABLE,
    req.body.country_content,
    ownId,
  );
  return clashes.length
    ? {
        code: StatusCodes.CONFLICT,
        message: `URL slug already used by another page: ${clashes.join(", ")}`,
      }
    : null;
};

const create = async (req, res) => {
  try {
    const problem = await checkSites(req);
    if (problem) return res.code(problem.code).send({ message: problem.message });

    schema.parse(req.body);

    await table.CustomPageModel.create(req);

    res
      .code(StatusCodes.CREATED)
      .send({ status: true, message: "Page created." });
  } catch (error) {
    if (req.filePaths?.length) await cleanupFiles(req.filePaths);
    throw error;
  }
};

const updateById = async (req, res) => {
  const transaction = await sequelize.transaction();
  try {
    const record = await table.CustomPageModel.getById(req, req.params.id);
    if (!record) {
      await transaction.rollback();
      return res
        .code(StatusCodes.NOT_FOUND)
        .send({ message: "Page not found!" });
    }

    const problem = await checkSites(req, record.id);
    if (problem) {
      await transaction.rollback();
      return res.code(problem.code).send({ message: problem.message });
    }
    schema.parse(req.body);

    const documentsToDelete = [];
    const existingPictures = record.pictures;
    const updatedPictures = req.body.picture_urls;
    if (updatedPictures) {
      req.body.pictures = [...(req.body?.pictures ?? []), ...updatedPictures];
      documentsToDelete.push(
        ...getItemsToDelete(existingPictures, updatedPictures),
      );
    } else {
      // no picture changes sent: keep the existing ones
      req.body.pictures = [...(req.body?.pictures ?? []), ...(existingPictures ?? [])];
    }

    await table.CustomPageModel.update(req, 0, transaction);
    await transaction.commit();
    await cleanupFiles(documentsToDelete);

    res.code(StatusCodes.OK).send({ status: true, message: "Page updated." });
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
};

const getById = async (req, res) => {
  const record = await table.CustomPageModel.getById(req, req.params.id);
  if (!record) {
    return res.code(StatusCodes.NOT_FOUND).send({ message: "Page not found!" });
  }

  res.code(StatusCodes.OK).send({ status: true, data: record });
};

const getBySlug = async (req, res) => {
  req.includeDrafts = await auth.canSeeDrafts(req);
  const record = await table.CustomPageModel.getBySlug(req);
  if (!record) {
    return res.code(StatusCodes.NOT_FOUND).send({ message: "Page not found!" });
  }

  res.code(StatusCodes.OK).send({ status: true, data: record });
};

const get = async (req, res) => {
  req.includeDrafts = await auth.canSeeDrafts(req);
  const data = await table.CustomPageModel.get(req);

  res.code(StatusCodes.OK).send({ status: true, data });
};

const deleteById = async (req, res) => {
  const transaction = await sequelize.transaction();

  try {
    const record = await table.CustomPageModel.getById(req);
    if (!record) {
      await transaction.rollback();
      return res
        .code(StatusCodes.NOT_FOUND)
        .send({ message: "Page not found!" });
    }

    await table.CustomPageModel.deleteById(req, 0, transaction);
    await transaction.commit();
    await cleanupFiles(record.pictures ?? []);

    res.status(StatusCodes.OK).send(record);
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
};

export default {
  create,
  updateById,
  getById,
  getBySlug,
  get,
  deleteById,
};
