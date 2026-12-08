"use client";
// Blogs and custom pages on several sites (like product pages): pick
// Global and / or countries on top (SitePicker); every site gets its own tab
// (SiteTabs) with its own URL slug, title, description, content, SEO,
// schema, FAQs and language versions (e.g. French on /ma/fr/...).
// A slug is unique per site: /za/blog/x once, /ma/blog/x may be another blog.
//
// Form values: city = [{ label, value }], country_content = { [site]: tab }.
// Use toSiteTabForm / fromSiteTabForm to convert between the API and the form.
import { useCallback, useRef, useState } from "react";
import { Controller, useFormContext } from "react-hook-form";
import { z } from "zod";
import { Globe } from "lucide-react";

import { cn } from "@/lib/utils";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Textarea } from "../ui/textarea";
import { Separator } from "../ui/separator";
import TextEditor from "../editor";
import CustomMultiSelect from "../custom-multi-select";
import {
  FaqFields,
  GLOBAL_COUNTRY,
  SITE_LOCALES,
  SchemaFields,
  SeoFields,
  WEBSITE_URL,
  faqListSchema,
  fromSchemaList,
  schemaListSchema,
  toSchemaList,
} from "./seo-tabs";
import {
  LanguageVersions,
  fromVersionsForm,
  toVersionsForm,
  versionsSchema,
} from "./language-versions";

// ================= data helpers =================
// While typing: lowercase, anything except a-z / 0-9 becomes "-".
export const toSlugInput = (value = "") =>
  value
    .toString()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+/, "");
export const toSlug = (value = "") => toSlugInput(value).replace(/-+$/g, "");

// "Global" first, then the countries in the order they were picked
export const orderSites = (values) => [
  ...values.filter((v) => v === GLOBAL_COUNTRY),
  ...values.filter((v) => v !== GLOBAL_COUNTRY),
];

// live URL on a site (lang: a language version, e.g. /ma/fr/...).
// path: "blog", "" (custom pages at /<slug>)
export const siteUrl = (site, path, slug, lang) =>
  `${WEBSITE_URL}${
    site === GLOBAL_COUNTRY || !SITE_LOCALES[site] ? "" : `/${SITE_LOCALES[site]}`
  }${lang ? `/${lang}` : ""}${path ? `/${path}` : ""}/${slug || "your-slug"}`;

const TEXT_FIELDS = [
  "slug",
  "title",
  "description",
  "content",
  "meta_title",
  "meta_description",
  "meta_keywords",
];

export const emptySiteTab = () => ({
  ...Object.fromEntries(TEXT_FIELDS.map((f) => [f, ""])),
  schemas: [],
  faq: [],
  translations: {},
});

// saved tab => form values
export const toSiteTabForm = (tab = {}) => ({
  ...Object.fromEntries(TEXT_FIELDS.map((f) => [f, tab[f] ?? ""])),
  schemas: toSchemaList(tab.jsonld_schema),
  faq: tab.faq ?? [],
  translations: toVersionsForm(tab.translations),
});

// form values => saved tab (empty slug => made from the title)
export const fromSiteTabForm = ({ schemas, translations, ...tab } = {}) => ({
  ...tab,
  slug: toSlug(tab.slug || tab.title),
  jsonld_schema: fromSchemaList(schemas),
  translations: fromVersionsForm(translations),
});

const optional = z.string().optional().nullable();
export const siteTabSchema = z.object({
  title: z.string().trim().min(1, "Title is required"),
  slug: optional,
  description: optional,
  content: optional,
  meta_title: optional,
  meta_description: optional,
  meta_keywords: optional,
  schemas: schemaListSchema,
  faq: faqListSchema,
  translations: versionsSchema,
});

export const sitesSchema = z
  .array(z.object({ label: z.string(), value: z.string() }))
  .min(1, "Select Global and/or at least 1 country.")
  .transform((data) => data.map((d) => d.value));

// API record => form values { city, country_content }. Old records without
// tabs: one tab per site from the base fields.
export const toSitesForm = (data, labelOf) => {
  const sites = orderSites(data?.city?.length ? data.city : [GLOBAL_COUNTRY]);
  const saved = data?.country_content || {};
  return {
    city: sites.map((value) => ({ value, label: labelOf(value) })),
    country_content: Object.fromEntries(
      sites.map((site) => [site, toSiteTabForm(saved[site] ?? data)]),
    ),
  };
};

// form values => payload fields { city, country_content }
export const fromSitesForm = (values) => {
  const sites = orderSites(values.city);
  return {
    city: sites,
    country_content: Object.fromEntries(
      sites.map((site) => [site, fromSiteTabForm(values.country_content[site])]),
    ),
  };
};

// ================= countries picker (top of the form) =================
// Keeps one tab per selected site; a removed site's tab is set aside and
// restored if it is selected again.
export function SitePicker({ options, kind = "page" }) {
  const {
    control,
    getValues,
    setValue,
    formState: { errors },
  } = useFormContext();
  const removedTabs = useRef({});

  const syncTabs = useCallback(
    (selected) => {
      const current = getValues("country_content") || {};
      const next = {};
      selected.forEach(({ value }) => {
        next[value] =
          current[value] ?? removedTabs.current[value] ?? emptySiteTab();
        delete removedTabs.current[value];
      });
      Object.keys(current).forEach((site) => {
        if (!next[site]) removedTabs.current[site] = current[site];
      });
      setValue("country_content", next);
    },
    [getValues, setValue],
  );

  return (
    <div className="bg-card space-y-5 rounded-[28px] border p-6 shadow">
      <div className="flex items-center gap-4">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full border">
          <Globe className="size-[18px]" />
        </span>
        <div>
          <p className="text-base font-semibold">Countries</p>
          <p className="text-muted-foreground text-xs">
            Select the countries for this {kind}. Each country gets its own tab
            below, with its own URL slug and content.
          </p>
        </div>
      </div>
      <div className="space-y-2">
        <Label>Countries *</Label>
        <Controller
          control={control}
          name="city"
          render={({ field }) => (
            <CustomMultiSelect
              options={options}
              value={field.value || []}
              onChange={(value) => {
                field.onChange(value);
                syncTabs(value || []);
              }}
              placeholder="Select countries (Global = main site)"
              className={cn({ "border-red-500": errors.city })}
            />
          )}
        />
        <p className="text-muted-foreground text-xs">
          The {kind} is shown only in the selected countries. Without Global it
          is not shown on the main site. The same URL slug may be used in
          different countries, but only once per country.
        </p>
        {errors.city && (
          <span className="text-xs text-red-500">{errors.city.message}</span>
        )}
      </div>
    </div>
  );
}

// ================= content tabs, one per site =================
// path: URL part before the slug ("blog", "" for custom pages)
export function SiteTabs({ labelOf, path = "", kind = "page" }) {
  const { watch, getValues, setValue, formState } = useFormContext();
  const [activeTab, setActiveTab] = useState(null);
  // sites whose slug was typed by hand (else it follows the title)
  const slugEdited = useRef({});

  const sites = orderSites((watch("city") || []).map((s) => s.value));
  const active = sites.includes(activeTab) ? activeTab : sites[0];
  const tabErrors = formState.errors?.country_content || {};

  const copyFrom = (source) => {
    if (
      !window.confirm(
        `Replace all ${labelOf(active)} content with a copy of ${labelOf(source)}? (Its URL slug is kept.)`,
      )
    )
      return;
    const all = getValues("country_content");
    const copy = JSON.parse(JSON.stringify(all[source] ?? emptySiteTab()));
    copy.slug = all[active]?.slug || copy.slug;
    setValue(`country_content.${active}`, copy, { shouldDirty: true });
    // remount the tab so its lists (FAQs, schemas) read the copied values
    setActiveTab(null);
    setTimeout(() => setActiveTab(active));
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h3 className="text-3xl font-semibold tracking-tight">
          Content by country
        </h3>
        <p className="text-muted-foreground text-sm">
          Every country has its own URL slug, title, content, SEO and FAQs.
          Use “Copy from…” to start a country from another one.
        </p>
      </div>

      {!sites.length ? (
        <div className="text-muted-foreground bg-card flex flex-col items-center gap-2 rounded-[28px] border border-dashed p-12 text-center shadow">
          <Globe className="size-5" />
          <p className="text-foreground font-medium">No country selected yet</p>
          <p className="max-w-sm text-sm">
            Pick Global and/or countries above. Each one gets its own tab.
          </p>
        </div>
      ) : (
        <>
          <div className="bg-background/95 sticky top-0 z-20 -mx-1 px-1 py-2 backdrop-blur">
            <div
              role="tablist"
              className="bg-card flex gap-1 overflow-x-auto rounded-full border p-1.5 shadow"
            >
              {sites.map((site) => (
                <button
                  key={site}
                  type="button"
                  role="tab"
                  aria-selected={site === active}
                  onClick={() => setActiveTab(site)}
                  className={cn(
                    "flex shrink-0 items-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium transition-all",
                    site === active
                      ? "bg-brand shadow-md"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted",
                  )}
                >
                  {site === GLOBAL_COUNTRY && <Globe className="size-4" />}
                  {labelOf(site)}
                  {tabErrors[site] && (
                    <span className="flex size-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white">
                      !
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>

          {active && (
            <SiteTab
              key={active}
              site={active}
              label={labelOf(active)}
              path={path}
              kind={kind}
              others={sites.filter((s) => s !== active)}
              labelOf={labelOf}
              onCopyFrom={copyFrom}
              slugEdited={slugEdited}
            />
          )}
        </>
      )}
    </div>
  );
}

// content of one site
function SiteTab({ site, label, path, kind, others, labelOf, onCopyFrom, slugEdited }) {
  const { register, control, watch, getValues, setValue, formState } =
    useFormContext();
  const prefix = `country_content.${site}.`;
  const errors = formState.errors?.country_content?.[site] || {};
  const slug = toSlug(watch(`${prefix}slug`) || watch(`${prefix}title`) || "");
  const url = siteUrl(site, path, slug);

  // a saved slug counts as typed by hand
  if (slugEdited.current[site] === undefined) {
    slugEdited.current[site] = !!getValues(`${prefix}slug`);
  }

  return (
    <div className="bg-card space-y-6 rounded-[28px] border p-6 shadow">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h4 className="text-xl font-semibold">{label}</h4>
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="text-muted-foreground text-xs break-all hover:underline"
          >
            {url}
          </a>
        </div>
        {others.length > 0 && (
          <select
            className="bg-background rounded-md border px-3 py-2 text-sm"
            value=""
            onChange={(e) => e.target.value && onCopyFrom(e.target.value)}
          >
            <option value="">Copy from…</option>
            {others.map((s) => (
              <option key={s} value={s}>
                {labelOf(s)}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label>Title *</Label>
          <Input
            {...register(`${prefix}title`, {
              onChange: (e) => {
                if (!slugEdited.current[site]) {
                  setValue(`${prefix}slug`, toSlug(e.target.value));
                }
              },
            })}
            className={cn({ "border-red-500": errors.title })}
            placeholder="Enter title"
          />
          {errors.title && (
            <span className="text-xs text-red-500">{errors.title.message}</span>
          )}
        </div>
        <div className="space-y-2">
          <Label>URL slug</Label>
          <Input
            {...register(`${prefix}slug`, {
              onChange: (e) => {
                slugEdited.current[site] = true;
                setValue(`${prefix}slug`, toSlugInput(e.target.value));
              },
            })}
            placeholder="Empty = made from the title"
          />
          <p className="text-muted-foreground text-xs">
            Unique in {label}; other countries may use the same slug. Changing
            it changes the live URL.
          </p>
        </div>
        <div className="space-y-2 md:col-span-2">
          <Label>Description</Label>
          <Textarea
            {...register(`${prefix}description`)}
            placeholder={
              kind === "blog"
                ? "Short intro shown above the article"
                : "Short intro shown under the page title"
            }
          />
        </div>
        <div className="space-y-2 md:col-span-2">
          <Label>Content</Label>
          <Controller
            name={`${prefix}content`}
            control={control}
            render={({ field }) => (
              <TextEditor
                onChange={field.onChange}
                value={field.value}
                className="bg-background"
              />
            )}
          />
        </div>
      </div>

      <Separator />

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <SeoFields prefix={prefix} idKey={site.replace(/\W+/g, "_")} />
          <SchemaFields prefix={prefix} />
        </div>
        <FaqFields
          name={`${prefix}faq`}
          hint="Shown on the page with FAQPage schema."
        />
      </div>

      {/* other languages of this site (e.g. French) */}
      <LanguageVersions
        country={site}
        prefix={`${prefix}translations.`}
        kind="page"
        withPicker
        urlFor={(lang, s) => siteUrl(site, path, s, lang)}
      />
    </div>
  );
}
