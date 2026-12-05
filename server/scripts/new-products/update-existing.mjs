// Changes to the EXISTING products (client mail, 3 Dec 2026). Run it on the
// database that has them, after import.mjs.
//   cd server && node scripts/new-products/update-existing.mjs           preview only
//   cd server && node scripts/new-products/update-existing.mjs --apply   write
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { RENAMES, SITES, renameProduct } from "./rename.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SERVER = path.resolve(HERE, "../..");
const APPLY = process.argv.includes("--apply");
const OLD_ROOF_SHEETS = "rhino-tuff-frp-roof-sheets";
const NEW_ROOF_SHEETS = "rhino-tuff-frp-chemical-corrosion-resistant-roof-sheets";
const TURBINE = "rhino-tuff-wind-driven-turbine-ventilators";
const SHEV = "ROOF VENTILATION & SMOKE & HEAT EXHAUST VENTILATION (SHEV) SYSTEMS";

const db = new pg.Client({
  host: process.env.PG_HOST || "localhost",
  port: process.env.PG_PORT || 5432,
  database: process.env.PG_DATABASE_NAME,
  user: process.env.PG_USERNAME,
  password: process.env.PG_PASSWORD,
});
await db.connect();

const isJson = (v) => v !== null && typeof v === "object";
async function update(table, id, values) {
  const cols = Object.keys(values);
  await db.query(
    `UPDATE ${table} SET ${cols.map((c, i) => `"${c}" = $${i + 2}`).join(", ")}, updated_at = now() WHERE id = $1`,
    [id, ...cols.map((c) => (isJson(values[c]) && c !== "city" ? JSON.stringify(values[c]) : values[c]))],
  );
}
const one = async (slug) => (await db.query("SELECT * FROM product_pages WHERE slug = $1", [slug])).rows[0];

try {
  await db.query("BEGIN");

  // 1. names (incl. Multi-Wall & Panel Systems => Standing Seam Panel Systems)
  for (const slug of Object.keys(RENAMES)) {
    const row = await one(slug);
    if (!row) { console.log("not in this database:", slug); continue; }
    const next = renameProduct(row);
    const changed = Object.keys(next).filter((k) => JSON.stringify(next[k]) !== JSON.stringify(row[k]));
    if (!changed.length) continue;
    console.log(`${row.title}  =>  ${next.title}   [${changed.join(", ")}]`);
    await update("product_pages", row.id, Object.fromEntries(changed.map((k) => [k, next[k]])));
  }

  // 2. category title
  const cat = (await db.query("SELECT * FROM categories WHERE slug = 'roof-ventilation'")).rows[0];
  if (cat && cat.title !== SHEV) {
    console.log("category:", cat.title, " => ", SHEV);
    await update("categories", cat.id, { title: SHEV });
  }

  // 3. Vertical Vane pictures on the Turbine Ventilators page
  const turbine = await one(TURBINE);
  const vane = [1, 2, 3].map((n) => `public/images/vertical-vane-turbine-ventilator-${n}.jpeg`);
  const missing = turbine ? vane.filter((p) => !JSON.stringify(turbine.pictures).includes(p)) : [];
  if (missing.length) {
    console.log("turbine ventilators: +", missing.length, "Vertical Vane pictures");
    if (APPLY) {
      fs.mkdirSync(path.join(SERVER, "public/images"), { recursive: true });
      for (const p of missing) fs.copyFileSync(path.join(HERE, "images", path.basename(p)), path.join(SERVER, p));
    }
    await update("product_pages", turbine.id, { pictures: JSON.stringify([...turbine.pictures, ...missing]) });
  }

  // 4. old FRP Roof Sheets page: off the global + African sites only
  const old = await one(OLD_ROOF_SHEETS);
  if (old && (await one(NEW_ROOF_SHEETS))) {
    const city = old.city.filter((c) => !SITES.includes(c));
    if (city.length !== old.city.length) {
      console.log("old FRP Roof Sheets stays only on:", city.join(", ") || "(nowhere)");
      await update("product_pages", old.id, { city });
    }
  }

  await db.query(APPLY ? "COMMIT" : "ROLLBACK");
  console.log(APPLY ? "\nSaved." : "\nPreview only, nothing saved. Add --apply to write.");
} catch (error) {
  await db.query("ROLLBACK");
  throw error;
} finally {
  await db.end();
}
