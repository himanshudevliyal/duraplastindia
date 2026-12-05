// Official product names (client mail, 3 Dec 2026) and the other spellings
// found on the existing pages. Pure functions, no database.

// Sites in scope: global website + African country hubs
export const SITES = ["Global", "South Africa", "Egypt", "Nigeria", "Morocco", "Algeria", "Kenya", "Tanzania"];

const P = "RHINO TUFF ";
export const RENAMES = {
  "rhino-tuff-polycarbonate-flat-sheets": ["Polycarbonate Flat Sheets", ["Flat Sheets"]],
  "rhino-tuff-polycarbonate-corrugated-sheets": ["Polycarbonate Corrugated Sheets", [
    "Polycarbonate Single Skin Corrugated Skylight Sheets", "Polycarbonate Corrugated Skylight Sheets",
    "Corrugated Polycarbonate Skylight Sheets", "Polycarbonate Corrugated Skylights"]],
  "rhino-tuff-polycarbonate-multiwall-sheets": ["Polycarbonate Standing Seam Panel Systems", [
    "Polycarbonate Multiwall Sheets & Panel Systems", "Multiwall Polycarbonate Sheets & Panel Systems",
    "Multiwall Polycarbonate Sheets (Multi-Wall & Multi-Cell Panel Systems)", "Multiwall Polycarbonate Sheets",
    "Multi-Wall & Multi-Cell Panel Systems", "Polycarbonate Standing Seam Systems"]],
  "rhino-tuff-polycarbonate-thermal-insulated-skylights-for-sandwich-panels": ["Polycarbonate Thermal Insulated Skylights", [
    "Polycarbonate (Thermal Insulated) Skylights for Sandwich Panel Roofs",
    "Polycarbonate (Thermal Insulated) Skylights for Sandwich Panels",
    "Polycarbonate Thermal Insulated Skylights for Sandwich Panels",
    "Polycarbonate Double Skin Thermal Insulated Skylight Panels",
    "Double Skin Thermal Insulated Skylight Panels", "Double Skin Panels"]],
  "rhino-tuff-polycarbonate-skylights-barrel-vaults-for-standing-seam-roofs": ["Polycarbonate Skylights (Barrel Vaults) for Standing Seam Roofs", [
    "Polycarbonate Barrel Vault Skylights for Standing Seam Roofs", "Polycarbonate Skylights for Standing Seam Roofs",
    "Polycarbonate Barrel Vault Skylights", "Barrel Vault Skylights"]],
  "rhino-tuff-tubular-skylights": ["Tubular Skylights", ["Skylight Tubes", "Skylight Tube"]],
  "rhino-tuff-plexiglass-domes": ["Acrylic Domes", []],
  "rhino-tuff-polycarbonate-skylight-domes-for-flat-roofs": ["Polycarbonate Skylight Domes for Flat Roofs", [
    "Polycarbonate Domes for Flat Roofs", "Polycarbonate Skylight Domes", "Skylight Domes"]],
  "rhino-tuff-polycarbonate-skylight-domes-for-steel-roofs": ["Polycarbonate Skylight Domes for Steel Roofs", []],
  "rhino-tuff-wind-driven-turbine-ventilators": ["Turbine Ventilators", [
    "Wind Driven Turbine Ventilators", "Auto Rotator", "Turbine Ventilator"]],
  "rhino-tuff-hybrid-ventilators": ["Hybrid Ventilators", []],
};

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// one pass, longest spelling first, so the official name is never doubled
export function renamer(slug) {
  const [name, aliases] = RENAMES[slug];
  const all = [name, ...aliases].sort((a, b) => b.length - a.length);
  const pattern = new RegExp(`(?:RHINO|RHNO)[ -]?TUFF (?:${all.map(escape).join("|")})(?![A-Za-z])`, "gi");
  return (text) => text.replace(pattern, P + name);
}

// every string inside a value (objects, arrays), except links and file paths
export function deepRename(value, fix) {
  if (typeof value === "string") return /^(https?:|public\/)/.test(value) ? value : fix(value);
  if (Array.isArray(value)) return value.map((v) => deepRename(v, fix));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, deepRename(v, fix)]));
  }
  return value;
}

// New values of one product row. country_content / country_seo: only the
// in-scope sites change; India, Australia ... stay as they are.
export function renameProduct(row) {
  const fix = renamer(row.slug);
  const out = { title: P + RENAMES[row.slug][0] };
  for (const field of ["description", "content", "meta_title", "meta_description", "meta_keywords",
    "overview", "why_choose", "applications", "benefits", "faq", "jsonld_schema"]) {
    if (row[field] != null) out[field] = deepRename(row[field], fix);
  }
  for (const field of ["country_content", "country_seo"]) {
    if (!row[field]) continue;
    out[field] = Object.fromEntries(Object.entries(row[field]).map(([site, tab]) => {
      if (!SITES.includes(site)) return [site, tab];
      const next = deepRename(tab, fix);
      if (tab?.title) next.title = out.title;
      return [site, next];
    }));
  }
  return out;
}
