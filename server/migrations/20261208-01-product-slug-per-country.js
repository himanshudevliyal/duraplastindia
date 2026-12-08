// Product slugs unique per country (npm run migrate:up).
//
// product_pages.slug had a UNIQUE constraint, so one slug could be used by
// only one product in all countries. Now a slug is unique inside a country:
// /za/product/x can not be used twice, but /ma/product/x may be another
// product. The app checks this (findUsedSlugs); this step drops the old
// constraint / unique index on the slug column.
import constants from "../app/lib/constants/index.js";

const TABLE = constants.models.PRODUCT_PAGE_TABLE;

// unique constraints + unique indexes on exactly (slug)
const uniqueOnSlug = async (sequelize, transaction) => {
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
    { bind: [TABLE], transaction },
  );
  return rows;
};

export async function up({ sequelize, transaction }) {
  const [[exists]] = await sequelize.query(`SELECT to_regclass($1) AS t`, {
    bind: [TABLE],
    transaction,
  });
  if (!exists?.t) return;

  for (const { name, kind } of await uniqueOnSlug(sequelize, transaction)) {
    await sequelize.query(
      kind === "constraint"
        ? `ALTER TABLE "${TABLE}" DROP CONSTRAINT IF EXISTS "${name}"`
        : `DROP INDEX IF EXISTS "${name}"`,
      { transaction },
    );
    console.log(`    dropped unique ${kind}: ${name}`);
  }

  // plain index for slug look-ups
  await sequelize.query(
    `CREATE INDEX IF NOT EXISTS "${TABLE}_slug" ON "${TABLE}" (slug)`,
    { transaction },
  );
}

// Fails when two products already share a slug (fix those first).
export async function down({ sequelize, transaction }) {
  await sequelize.query(`DROP INDEX IF EXISTS "${TABLE}_slug"`, { transaction });
  await sequelize.query(
    `ALTER TABLE "${TABLE}" ADD CONSTRAINT "${TABLE}_slug_key" UNIQUE (slug)`,
    { transaction },
  );
}
