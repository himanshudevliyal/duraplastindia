"use client";

import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { ArrowUpRight } from "lucide-react";
import { useMemo } from "react";
import { useLocale } from "next-intl";

import { Section } from "@/components/layout/section";
import Heading from "@/components/layout/heading";

import { useProductPages } from "@/hooks/use-product-pages";
import { useCategories } from "@/hooks/use-categories";
import {
  getCountryFromLocale,
  getLocalePrefix,
  isProductAvailableInCountry,
  localizeProduct,
} from "@/utils/country-mapping";
import { sortCategories, sortProducts } from "@/lib/category-order";
import { getFileUrl } from "@/utils/file-url";
import { useT } from "@/hooks/use-t";

// headingAs: "h3" where the card follows an h2 directly (keeps the h4 look)
export function ProductCard({ product, prefix, headingAs: Title = "h4" }) {
  const t = useT();
  return (
    <article className="group p-4 flex h-full flex-col rounded-[20px] overflow-hidden border border-gray-200 bg-white transition-all duration-500">
      <Link
        href={`/product/${product.slug}`}
        className="relative block overflow-hidden"
      >
   <div className="relative   aspect-video overflow-hidden rounded-[20px] bg-gradient-to-br from-gray-100 to-gray-200">
  {getFileUrl(product.pictures?.[0]) && (
    <Image
      src={getFileUrl(product.pictures?.[0])}
      alt={product.title}
      fill
      /* desktop cards are ~360-400px wide (3 per row in the content width) */
      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 400px"
      className="object-cover transition-all duration-700 group-hover:scale-110 group-hover:rotate-1"
    />
  )}

  <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
</div>
      </Link>

  <div className="mt-4 flex flex-1 flex-col">
  <Title className={`min-h-[56px] text-xl font-bold leading-7 text-gray-900 transition-colors duration-300 group-hover:text-primary ${Title === "h3" ? "heading-h4-size" : ""}`}>
    {product.title}
  </Title>

  <Link
    href={`/product/${product.slug}`}
    className="mt-auto inline-flex items-center gap-3 pt-8 font-semibold text-primary"
  >
    <span className="relative">
      {t("Learn More")}
      <span className="sr-only"> {t("about {title}", { title: product.title })}</span>
      <span className="absolute -bottom-1 left-0 h-[2px] w-0 bg-primary transition-all duration-300 group-hover:w-full" />
    </span>

    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary text-white transition-all duration-300 group-hover:translate-x-2 group-hover:rotate-45 group-hover:shadow-lg">
      <ArrowUpRight className="h-5 w-5" />
    </span>
  </Link>
</div>
    </article>
  );
}

// "SKYLIGHTING AND GLAZING" / "Skylighting & Glazing" => "skylightingandglazing"
const titleKey = (title = "") =>
  title.toLowerCase().replace(/&/g, "and").replace(/[^a-z]/g, "");

function SolutionCategory({ category, prefix, description }) {
  return (
    <section>
      <div className="mb-8 flex flex-col gap-4 border-b border-primary/15 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-display text-2xl font-bold uppercase tracking-wide text-foreground sm:text-3xl">
            {category.title}
          </h3>

          <div className="mt-2 h-1 w-16 rounded-full bg-primary" />
          {description && (
            <p className="mt-4 max-w-3xl text-base leading-relaxed text-muted-foreground">
              {description}
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {category.products.map((product) => (
          <ProductCard key={product.id} product={product} prefix={prefix} />
        ))}
      </div>
    </section>
  );
}

export function OurSolutions({
  heading = "World Class Skylighting & Natural Ventilation Solutions",
  subheading = "Innovative & technologically advanced products engineered to match the diverse natural lighting & ventilation requirements of buildings that are meant to be green, carbon neutral and energy efficient besides being safe, reliable & high performing",
  // no products for this country: hide the section (home) or show a note
  // (products page, hideIfEmpty={false})
  hideIfEmpty = true,
  // { "Skylighting and Glazing": "text" } — shown under each category title
  categoryDescriptions = {},
} = {}) {
  const t = useT();
  const locale = useLocale();

  const prefix = getLocalePrefix(locale);
  const country = getCountryFromLocale(locale); // "Global" on the main site

  const { data: productResponse, isLoading } = useProductPages();
  const { data: categoryResponse } = useCategories();

  const products = productResponse?.products ?? [];

  const categories =
    categoryResponse?.categories ?? categoryResponse?.data?.categories ?? [];

const solutionCategories = useMemo(() => {
  // this country's slug / category / picture / title for every product
  const filteredProducts = products
    .filter((product) => isProductAvailableInCountry(product.city, country))
    .map((product) => localizeProduct(product, country));

  return categories
    .map((category) => {
      const categoryProducts = filteredProducts.filter(
        (product) =>
          String(product.category_id) === String(category.id) ||
          String(product.category?.id) === String(category.id),
      );

      return {
        id: category.id,
        title: category.title,
        products: sortProducts(category.title, categoryProducts),
      };
    })
    .filter((category) => category.products.length > 0);
}, [products, categories, country]);


  const orderedCategories = sortCategories(solutionCategories);
  const isEmpty = !isLoading && orderedCategories.length === 0;

  if (isEmpty && hideIfEmpty) return null;

  return (
    <Section className="bg-gray-100">
      <Heading
        eyebrow={t("Our Solutions")}
        heading={t(heading)}
        subheading={t(subheading)}
        className="mx-auto max-w-4xl"
        eyebrowClassName="justify-center"
        headingClassName="text-2xl font-bold capitalize tracking-wide sm:text-3xl"
        subheadingClassName="mx-auto mt-5 max-w-3xl text-base leading-relaxed text-muted-foreground normal-case"
      />

      {isLoading ? (
        <div className="text-center mt-10">{t("Loading...")}</div>
      ) : isEmpty ? (
        <p className="mx-auto mt-12 max-w-xl rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-8 text-center text-base text-gray-600">
          {t("Products for this country are being added. Contact us for a quote and we will share the right Rhino Tuff products for your project.")}
        </p>
      ) : (
        <div className="mt-14 space-y-16">
          {orderedCategories.map((category) => (
            <SolutionCategory
              key={category.id}
              category={category}
              prefix={prefix}
              description={
                Object.entries(categoryDescriptions).find(
                  ([title]) => titleKey(title) === titleKey(category.title),
                )?.[1]
              }
            />
          ))}
        </div>
      )}
    </Section>
  );
}