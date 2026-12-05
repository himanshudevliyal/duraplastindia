// Client-safe part of lib/ui-text.js (no server-only imports)
export const makeT = (ui) => (text, vars) => {
  let out = ui?.[text] ?? text;
  if (vars) for (const [k, v] of Object.entries(vars)) out = out.replaceAll(`{${k}}`, v);
  return out;
};
