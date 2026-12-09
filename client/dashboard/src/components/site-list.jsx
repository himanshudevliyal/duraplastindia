"use client";
// Shared by the dashboard lists (products, categories, blogs, custom pages):
//   CountryFilter — "?country=" filter on top of a list: only items on that
//     site, with that site's title / URL slug (the API localizes the rows);
//   StatusFilter (?status=), CategoryParamFilter (?categories=),
//   ResetListFilters — clears the search and every filter;
//   SiteBadges — compact sites column (Global + country codes, "+N");
//   SiteUrl — the item's URL on the filtered site (else its main site),
//     linking to the live page.
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CircleDot, ExternalLink, Globe, Tags, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useFormattedCategories } from "@/hooks/use-categories";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  GLOBAL_COUNTRY,
  SITE_LOCALES,
  WEBSITE_URL,
  siteOptions,
} from "./forms/seo-tabs";

const ALL = "all";

// URL params of the list filters (cleared by ResetListFilters)
const FILTER_PARAMS = ["q", "country", "status", "categories"];

// the list's ?country= value ("" = all)
export const useListCountry = () => useSearchParams().get("country") || "";

// one ?<name>= filter as a dropdown; "All…" removes it. Back to page 1.
function ParamFilter({ name, allLabel, options, icon: Icon, className, disabled }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const value = searchParams.get(name) || ALL;

  const onChange = (next) => {
    const params = new URLSearchParams(searchParams.toString());
    if (next === ALL) params.delete(name);
    else params.set(name, next);
    // back to page 1 (the table needs page + limit in the URL)
    params.set("page", "1");
    if (!params.get("limit")) params.set("limit", "10");
    router.push(`${pathname}?${params.toString()}`);
  };

  return (
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger className={cn("bg-card h-10 w-[200px] rounded-full", className)}>
        {Icon && <Icon className="size-4 opacity-60" />}
        <SelectValue placeholder={allLabel} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{allLabel}</SelectItem>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

// only items on this site, with its titles / URLs
export function CountryFilter() {
  return (
    <ParamFilter
      name="country"
      allLabel="All countries"
      options={siteOptions}
      icon={Globe}
      className="w-[220px]"
    />
  );
}

// Active (on the website) / Draft (dashboard only)
export function StatusFilter() {
  return (
    <ParamFilter
      name="status"
      allLabel="All statuses"
      options={[
        { label: "Active", value: "active" },
        { label: "Draft", value: "draft" },
      ]}
      icon={CircleDot}
      className="w-[170px]"
    />
  );
}

// ?categories=<id> (products / blogs)
export function CategoryParamFilter() {
  const { data: categories = [], isLoading } = useFormattedCategories();
  return (
    <ParamFilter
      name="categories"
      allLabel="All categories"
      options={categories}
      icon={Tags}
      className="w-[240px]"
      disabled={isLoading}
    />
  );
}

// clears search + every filter above (shown only when one is set)
export function ResetListFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const active = FILTER_PARAMS.some((p) => searchParams.get(p));
  if (!active) return null;

  const reset = () => {
    const params = new URLSearchParams(searchParams.toString());
    FILTER_PARAMS.forEach((p) => params.delete(p));
    params.set("page", "1");
    if (!params.get("limit")) params.set("limit", "10");
    router.push(`${pathname}?${params.toString()}`);
  };

  return (
    <Button variant="outline" className="h-10 rounded-full" onClick={reset}>
      <X className="size-4" /> Reset filters
    </Button>
  );
}

const siteCode = (site) =>
  site === GLOBAL_COUNTRY ? "Global" : SITE_LOCALES[site]?.toUpperCase() || site;

// Global first, then the countries
const ordered = (sites) => [
  ...sites.filter((s) => s === GLOBAL_COUNTRY),
  ...sites.filter((s) => s !== GLOBAL_COUNTRY),
];

export function SiteBadges({ sites, max = 6 }) {
  const list = ordered(Array.isArray(sites) ? sites.filter(Boolean) : []);
  const current = useListCountry();
  if (!list.length) return <span className="text-muted-foreground text-xs">—</span>;

  const shown = list.slice(0, max);
  const hidden = list.length - shown.length;
  return (
    <div className="flex w-[210px] flex-wrap gap-1" title={list.join(", ")}>
      {shown.map((site) => (
        <span
          key={site}
          className={cn(
            "rounded px-1.5 py-0.5 text-[11px] leading-4 font-medium whitespace-nowrap",
            site === current
              ? "bg-primary text-primary-foreground"
              : "bg-muted",
          )}
        >
          {siteCode(site)}
        </span>
      ))}
      {hidden > 0 && (
        <span className="bg-muted text-muted-foreground rounded px-1.5 py-0.5 text-[11px] leading-4 font-medium">
          +{hidden}
        </span>
      )}
    </div>
  );
}

// main site of an item: Global if selected, else its first country
export const mainSite = (sites = []) =>
  sites.includes(GLOBAL_COUNTRY) ? GLOBAL_COUNTRY : sites[0] || GLOBAL_COUNTRY;

// path on the website, e.g. /za/blog/<slug>. route: "/blog", "" ...
export const sitePath = (site, route, slug) =>
  `${site === GLOBAL_COUNTRY || !SITE_LOCALES[site] ? "" : `/${SITE_LOCALES[site]}`}${route}/${slug}`;

// URL of the item on the filtered site (the API already sent that site's
// slug), else on its main site
export function SiteUrl({ sites, route = "", slug }) {
  const current = useListCountry();
  if (!slug) return <span className="text-muted-foreground text-xs">—</span>;
  const site = current || mainSite(sites);
  const path = sitePath(site, route, slug);
  return (
    <a
      href={`${WEBSITE_URL}${path}`}
      target="_blank"
      rel="noreferrer"
      title={`${WEBSITE_URL}${path}`}
      className="text-muted-foreground hover:text-foreground inline-flex max-w-[280px] items-center gap-1 font-mono text-xs hover:underline"
    >
      <span className="truncate">{path}</span>
      <ExternalLink className="size-3 shrink-0 opacity-60" />
    </a>
  );
}
