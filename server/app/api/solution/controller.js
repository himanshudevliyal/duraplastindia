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

// Site tabs (city + country_content, see helpers/site-content.js): checks
// them and copies the primary tab into the base fields. A slug is unique per
// site (/za/solutions/x once; /ma/solutions/x may be another solution).
// => null when fine, else { code, message }.
const checkSites = async (req, ownId) => {
  const invalid = prepareSiteContent(req.body);
  if (invalid) return { code: StatusCodes.BAD_REQUEST, message: invalid };

  const clashes = await findSiteSlugClashes(
    sequelize,
    constants.models.SOLUTION_TABLE,
    req.body.country_content,
    ownId,
  );
  return clashes.length
    ? {
        code: StatusCodes.CONFLICT,
        message: `URL slug already used by another solution: ${clashes.join(", ")}`,
      }
    : null;
};

export const schema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string().optional(),
  category_id: z.uuid({ message: "Category required*" }),
  date: z.coerce.date().optional(),
  meta_title: z.string().optional(),
  meta_description: z.string().optional(),
  meta_keywords: z.string().optional(),
  jsonld_schema: z.any().optional(),
  status: z.enum(["active", "draft"]).optional(),

  // sites: "Global" (main site) and / or countries, each with its own tab
  city: z
    .array(z.string())
    .min(1, "Select Global and/or at least 1 country."),
  faq: z
    .array(
      z.object({
        q: z.string().trim().min(3, "Question must be at least 3 characters long."),
        a: z.string().trim().min(3, "Answer must be at least 3 characters long."),
      }),
    )
    .optional(),
  // country-specific SEO: { India: {...}, Australia: {...} } (all optional)
  country_seo: z
    .record(
      z.string(),
      z.object({
        meta_title: z.string().optional(),
        meta_description: z.string().optional(),
        meta_keywords: z.string().optional(),
        jsonld_schema: z.any().optional(),
        faq: z
          .array(
            z.object({
              q: z.string().trim().min(3, "Question must be at least 3 characters long."),
              a: z.string().trim().min(3, "Answer must be at least 3 characters long."),
            }),
          )
          .optional(),
      }),
    )
    .optional(),
});

const create = async (req, res) => {
  try {
    const problem = await checkSites(req);
    if (problem) return res.code(problem.code).send({ message: problem.message });

    schema.parse(req.body);

    await table.SolutionModel.create(req);

    res
      .code(StatusCodes.CREATED)
      .send({ status: true, message: "Solution created." });
  } catch (error) {
    throw error;
  }
};

const updateById = async (req, res) => {
  const transaction = await sequelize.transaction();
  try {
    const record = await table.SolutionModel.getById(req, req.params.id);
    if (!record) {
      return res
        .code(StatusCodes.NOT_FOUND)
        .send({ message: "Solution not found!" });
    }

    const problem = await checkSites(req, record.id);
    if (problem) {
      await transaction.rollback();
      return res.code(problem.code).send({ message: problem.message });
    }

    const documentsToDelete = [];

    const existingPictures = record.pictures;
    const updatedPictures = req.body.picture_urls;
    if (updatedPictures) {
      req.body.pictures = [...(req.body?.pictures ?? []), ...updatedPictures];
      documentsToDelete.push(
        ...getItemsToDelete(existingPictures, updatedPictures)
      );
    }

    await table.SolutionModel.update(req, 0, transaction);
    await cleanupFiles(documentsToDelete);

    await transaction.commit();
    res.code(StatusCodes.OK).send({ status: true, message: "Solution updated." });
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
};

const getById = async (req, res) => {
  try {
    const record = await table.SolutionModel.getById(req, req.params.id);
    if (!record) {
      return res
        .code(StatusCodes.NOT_FOUND)
        .send({ message: "Solution not found!" });
    }

    const data = await table.SolutionModel.getById(req);

    res.code(StatusCodes.OK).send({ status: true, data: data });
  } catch (error) {
    throw error;
  }
};

const getBySlug = async (req, res) => {
  try {
    req.includeDrafts = await auth.canSeeDrafts(req);
    const record = await table.SolutionModel.getBySlug(req);
    if (!record) {
      return res
        .code(StatusCodes.NOT_FOUND)
        .send({ message: "Solution not found!" });
    }

    res.code(StatusCodes.OK).send({ status: true, data: record });
  } catch (error) {
    throw error;
  }
};

const get = async (req, res) => {
  try {
    req.includeDrafts = await auth.canSeeDrafts(req);
    const data = await table.SolutionModel.get(req);

    res.code(StatusCodes.OK).send({ status: true, data: data });
  } catch (error) {
    throw error;
  }
};

const deleteById = async (req, res) => {
  const transaction = await sequelize.transaction();

  try {
    const record = await table.SolutionModel.getById(req);
    if (!record) {
      return res
        .code(StatusCodes.NOT_FOUND)
        .send({ message: "Solution not found!" });
    }

    await table.SolutionModel.deleteById(req, 0, transaction);

    const documentsToDelete = [];
    record.pictures?.forEach((image) => documentsToDelete.push(image));
    await cleanupFiles(documentsToDelete);

    await transaction.commit();
    res.status(StatusCodes.OK).send(record);
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
};

export default {
  create: create,
  updateById: updateById,
  getById: getById,
  get: get,
  deleteById: deleteById,
  getBySlug: getBySlug,
};
