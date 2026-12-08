// Blogs and custom pages on several sites, slugs unique per site
// (npm run migrate:up).
//
// 1. Adds country_content (one tab per site, like product pages; see
//    app/helpers/site-content.js) and fills it: every row gets one tab for
//    its current site (city[0], none = Global) with its current slug and
//    content, so live URLs do not change.
// 2. blogs.slug and custom_pages.slug had a UNIQUE constraint (a slug only
//    once on all sites). Now a slug is unique inside one site: /za/blog/x
//    once, /ma/blog/x may be another blog. The app checks it on save; the old
//    constraint / unique index is dropped (a plain index is kept).
import constants from "../app/lib/constants/index.js";

const TAB_SQL = `jsonb_build_object(
    'slug', slug,
    'title', title,
    'description', COALESCE(description, ''),
    'content', COALESCE(content, ''),
    'meta_title', COALESCE(meta_title, ''),
    'meta_description', COALESCE(meta_description, ''),
    'meta_keywords', COALESCE(meta_keywords, ''),
    'jsonld_schema', jsonld_schema,
    'faq', COALESCE(faq, '[]'::jsonb),
    'translations', COALESCE(translations, '{}'::jsonb))`;

const TABLES = [constants.models.BLOG_TABLE, constants.models.CUSTOM_PAGE_TABLE];

// unique constraints + unique indexes on exactly (slug)
const uniqueOnSlug = async (sequelize, transaction, table) => {
  const [rows] = await sequelize.query(
    `SELECT c.conname AS name, 'constraint' AS kind
       FROM pg_constraint c
       JOIN pg_attribute a
         ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
      WHERE c.conrelid = to_regclass($1)
        AND c.contype = 'u'
        AND array_length(c.conkey, 1) = 1
        AND a.attname = 'slug'
     UNION
     SELECT i.relname, 'index'
       FROM pg_index x
       JOIN pg_class i ON i.oid = x.indexrelid
       JOIN pg_attribute a
         ON a.attrelid = x.indrelid AND a.attnum = x.indkey[0]
      WHERE x.indrelid = to_regclass($1)
        AND x.indisunique
        AND NOT x.indisprimary
        AND x.indnatts = 1
        AND a.attname = 'slug'
        AND NOT EXISTS (SELECT 1 FROM pg_constraint c WHERE c.conindid = x.indexrelid)`,
    { bind: [table], transaction },
  );
  return rows;
};

export async function up({ sequelize, transaction }) {
  for (const table of TABLES) {
    const [[exists]] = await sequelize.query(`SELECT to_regclass($1) AS t`, {
      bind: [table],
      transaction,
    });
    if (!exists?.t) continue;

    await sequelize.query(
      `ALTER TABLE "${table}"
         ADD COLUMN IF NOT EXISTS country_content JSONB NOT NULL DEFAULT '{}'::jsonb`,
      { transaction },
    );
    // one tab for the current site; rows already filled are skipped
    const [, meta] = await sequelize.query(
      `UPDATE "${table}"
          SET city = ARRAY[COALESCE(NULLIF(city[1], ''), 'Global')]::varchar[],
              country_content = jsonb_build_object(
                COALESCE(NULLIF(city[1], ''), 'Global'), ${TAB_SQL})
        WHERE country_content = '{}'::jsonb`,
      { transaction },
    );
    console.log(`    ${table}: site tabs filled for ${meta?.rowCount ?? "?"} rows`);

    for (const { name, kind } of await uniqueOnSlug(sequelize, transaction, table)) {
      await sequelize.query(
        kind === "constraint"
          ? `ALTER TABLE "${table}" DROP CONSTRAINT IF EXISTS "${name}"`
          : `DROP INDEX IF EXISTS "${name}"`,
        { transaction },
      );
      console.log(`    ${table}: dropped unique ${kind} ${name}`);
    }

    await sequelize.query(
      `CREATE INDEX IF NOT EXISTS "${table}_slug_lookup" ON "${table}" (slug)`,
      { transaction },
    );
  }
}

// Removes the site tabs (the base columns keep the primary site's content;
// rows keep only their first site) and restores the unique slug. Fails when
// two rows of a table already share a slug (fix those first).
export async function down({ sequelize, transaction }) {
  for (const table of TABLES) {
    await sequelize.query(
      `UPDATE "${table}" SET city = city[1:1] WHERE cardinality(city) > 1`,
      { transaction },
    );
    await sequelize.query(
      `ALTER TABLE "${table}" DROP COLUMN IF EXISTS country_content`,
      { transaction },
    );
    await sequelize.query(`DROP INDEX IF EXISTS "${table}_slug_lookup"`, { transaction });
    await sequelize.query(
      `ALTER TABLE "${table}" ADD CONSTRAINT "${table}_slug_key" UNIQUE (slug)`,
      { transaction },
    );
  }
}
