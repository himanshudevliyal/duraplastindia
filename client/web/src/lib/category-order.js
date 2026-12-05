// Menu / list order of categories and products (client's order, Dec 2026).
// Matched by pattern on the main title, so a small rename or a country title
// does not break the order.
export const categoryOrder = [
  /^skylighting and glazing/i,
  /^roof ventilation/i, // "… & Smoke & Heat Exhaust Ventilation (SHEV) Systems"
  /^specialized industrial roofing/i,
  /^roof curbs/i,
  /^light and air/i,
  /^rain ?water harvesting/i,
];

export const productOrder = [
  // Skylighting and glazing
  [
    /polycarbonate flat sheets/i,
    /polycarbonate corrugated sheets/i,
    /multi-?wall(?!.*panel)/i,
    /standing seam panel|multi-?wall.*panel/i,
    /thermal insulated/i,
    /(fiberglass|frp).*flat sheets/i,
    /(fiberglass|frp).*corrugated sheets/i,
    /barrel vault/i,
    /tubular skylights$/i,
    /acrylic domes|plexiglass domes/i,
    /domes for flat roofs/i,
    /domes for steel roofs/i,
  ],
  // Roof ventilation & SHEV
  [/^(?!.*hybrid).*turbine ventilators/i, /ridge vent/i, /hybrid ventilators/i, /smoke vents/i],
  // Specialized industrial roofing
  [/(fiberglass|frp).*roof sheets/i, /rain ?water gutter/i],
  // Roof curbs
  [/polycarbonate.*roof curbs/i, /frp roof curbs/i],
  // Light and air
  [/skylight dome.*combos/i, /(skylight tube|tubular skylights).*combos/i, /louvers/i],
];

// position in the first list that knows the title; unknown ones go last
const rank = (patterns, title = "") => {
  const i = patterns.findIndex((p) => p.test(title.trim()));
  return i === -1 ? patterns.length : i;
};

export function sortCategories(categories = []) {
  return [...categories]
    .sort((a, b) => rank(categoryOrder, a.title) - rank(categoryOrder, b.title))
    .map((category) => ({
      ...category,
      products: sortProducts(category.title, category.products),
    }));
}

export function sortProducts(categoryTitle, products = []) {
  // categoryOrder and productOrder list the categories in the same order
  const order = productOrder[rank(categoryOrder, categoryTitle)];

  if (!order) return products;

  // base_title: main title of a country-localized product
  return [...products].sort(
    (a, b) => rank(order, a.base_title ?? a.title) - rank(order, b.base_title ?? b.title),
  );
}
