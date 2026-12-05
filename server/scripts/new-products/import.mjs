// Adds the product pages of the client's 3 Dec 2026 request (products.json +
// images/) to the database in server/.env. Safe to run again: a product or
// category whose slug already exists is left untouched.
//   cd server && node scripts/new-products/import.mjs
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import pg from "pg";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SERVER = path.resolve(HERE, "../..");

// Global site + African country hubs
const CITIES = ["Global", "South Africa", "Egypt", "Nigeria", "Morocco", "Algeria", "Kenya", "Tanzania"];
const CATEGORIES = {
  "skylighting-and-glazing": "SKYLIGHTING AND GLAZING",
  "specialized-industrial-roofing": "SPECIALIZED INDUSTRIAL ROOFING",
  "roof-ventilation": "ROOF VENTILATION & SMOKE & HEAT EXHAUST VENTILATION (SHEV) SYSTEMS",
  "rainwater-harvesting-systems": "RAINWATER HARVESTING SYSTEMS",
};

const products = JSON.parse(fs.readFileSync(path.join(HERE, "products.json"), "utf8"));

fs.mkdirSync(path.join(SERVER, "public/images"), { recursive: true });
for (const file of fs.readdirSync(path.join(HERE, "images"))) {
  fs.copyFileSync(path.join(HERE, "images", file), path.join(SERVER, "public/images", file));
}

const db = new pg.Client({
  host: process.env.PG_HOST || "localhost",
  port: process.env.PG_PORT || 5432,
  database: process.env.PG_DATABASE_NAME,
  user: process.env.PG_USERNAME,
  password: process.env.PG_PASSWORD,
});
await db.connect();

// insert using only the columns this database has
async function insert(table, row) {
  const { rows } = await db.query(
    "SELECT column_name, data_type FROM information_schema.columns WHERE table_name = $1",
    [table],
  );
  const types = Object.fromEntries(rows.map((r) => [r.column_name, r.data_type]));
  const cols = Object.keys(row).filter((c) => types[c]);
  const values = cols.map((c) => (types[c].startsWith("json") ? JSON.stringify(row[c]) : row[c]));
  await db.query(
    `INSERT INTO ${table} (${cols.map((c) => `"${c}"`).join(", ")}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(", ")})`,
    values,
  );
}

try {
  await db.query("BEGIN");
  const now = new Date();
  const categoryIds = {};

  for (const [slug, title] of Object.entries(CATEGORIES)) {
    const found = await db.query("SELECT id FROM categories WHERE slug = $1", [slug]);
    if (found.rows[0]) {
      categoryIds[slug] = found.rows[0].id;
      continue;
    }
    categoryIds[slug] = randomUUID();
    await insert("categories", {
      id: categoryIds[slug], title, slug, city: CITIES, status: "active", featured: false,
      packages: [], pictures: [], created_at: now, updated_at: now,
    });
    console.log("category added:", title);
  }

  for (const { category, ...product } of products) {
    const found = await db.query("SELECT 1 FROM product_pages WHERE slug = $1", [product.slug]);
    if (found.rows[0]) {
      console.log("already there:", product.slug);
      continue;
    }
    await insert("product_pages", {
      ...product, id: randomUUID(), city: CITIES, category_id: categoryIds[category],
      product_page_slug: product.slug, content: "", country_seo: {}, country_content: {},
      created_at: now, updated_at: now,
    });
    console.log("product added:", product.title);
  }
  await db.query("COMMIT");
} catch (error) {
  await db.query("ROLLBACK");
  throw error;
} finally {
  await db.end();
}
