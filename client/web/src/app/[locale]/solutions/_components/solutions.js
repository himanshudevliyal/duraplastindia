"use client";

import { useMemo, useState } from "react";
import { useSolutions } from "@/hooks/use-solutions";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { Section } from "@/components/layout/section";
import { ArrowUpRight } from "lucide-react";
import { useLocale } from "next-intl";
import { countryQuery } from "@/utils/country-mapping";
import { useT } from "@/hooks/use-t";

// Normalizes a raw picture path coming from the API (Windows-style
// backslashes, "public/images/..." prefix) into a clean web path, then
// prefixes it with the file host.
function resolveImageSrc(picture) {
  if (!picture) return null;
  const cleaned = picture.replaceAll("\\", "/");
  return `${process.env.NEXT_PUBLIC_FILE_BASE}${cleaned}`;
}

function formatDate(date) {
  return new Date(date).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function SolutionsPage() {
  const t = useT();
  // solutions for this country (+ solutions with no country selected); global => all
  const { data, isLoading, isError } = useSolutions(countryQuery(useLocale()));
  const [query, setQuery] = useState("");

  const solutions = data?.solutions ?? [];

  return (
    <Section>
      <div className="container">
        {isLoading && <LoadingState />}

        {!isLoading && isError && (
          <div className="text-center py-5">
            <h4 className="bp-title">{t("Failed to load articles")}</h4>
            <p className="bp-desc">
              {t("Please refresh the page or try again shortly.")}
            </p>
          </div>
        )}

        {!isLoading && !isError && solutions.length === 0 && (
          <p className="mx-auto max-w-xl rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-8 text-center text-base text-gray-600">
            {t("No solutions for this country yet. Please check back soon.")}
          </p>
        )}

        {!isLoading && !isError && solutions.length > 0 && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {solutions.map((solution) => (
              <div key={solution.id}>
                <SolutionCard solution={solution} />
              </div>
            ))}
          </div>
        )}
      </div>
    </Section>
  );
}

function SolutionCard({ solution }) {
  const t = useT();
  const src = solution?.pictures?.[0]
    ? resolveImageSrc(solution.pictures[0])
    : "/img/hero-1.png";

  return (
    <div className="h-full gap-6 overflow-hidden p-0 shadow-none">
      <div className="relative aspect-[4/3] w-full">
        <Image
          src={src}
          alt={solution?.title || "Solution Image"}
          fill
          sizes="(min-width: 1024px) 33vw, 90vw"
          className="object-cover rounded-[10px]"
        />
      </div>

      <div className="bg-none pt-5">
        <h2 className="heading-h3-size font-display text-xl font-bold leading-snug text-foreground">
          {solution.title}
        </h2>

        <p className="mt-2 text-md leading-relaxed text-muted-foreground  line-clamp-3">
          {solution.description}
        </p>
      </div>

      {solution.slug && (
        <div className=" mt-4">
          <Link
            href={`/solutions/${solution.slug}`}
            className="group flex items-center gap-3 text-sm font-semibold text-foreground"
          >
            {t("Read More")}
            <span className="sr-only"> {t("about")} {solution.title}</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-white transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
              <ArrowUpRight className="h-4 w-4" strokeWidth={2.5} />
            </span>
          </Link>
        </div>
      )}
    </div>
  );
}
function LoadingState() {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
      <div className="bp-card rounded-4 overflow-hidden">
        <div className="row g-0">
          <div className="col-md-6">
            <div className="bp-skeleton w-100" style={{ height: 280 }} />
          </div>
          <div className="col-md-6 p-4 p-lg-5">
            <div
              className="bp-skeleton rounded-2 mb-3"
              style={{ height: 14, width: "40%" }}
            />
            <div
              className="bp-skeleton rounded-2 mb-2"
              style={{ height: 28, width: "90%" }}
            />
            <div
              className="bp-skeleton rounded-2 mb-4"
              style={{ height: 28, width: "60%" }}
            />
            <div
              className="bp-skeleton rounded-2 mb-2"
              style={{ height: 14, width: "100%" }}
            />
            <div
              className="bp-skeleton rounded-2"
              style={{ height: 14, width: "80%" }}
            />
          </div>
        </div>
      </div>

      {Array.from({ length: 6 }).map((_, i) => (
        <div className="col-lg-4 col-md-6" key={i}>
          <div className="bp-card h-100 rounded-4 overflow-hidden">
            <div className="bp-skeleton w-100" style={{ height: 240 }} />
            <div className="p-4">
              <div
                className="bp-skeleton rounded-2 mb-3"
                style={{ height: 12, width: "35%" }}
              />
              <div
                className="bp-skeleton rounded-2 mb-2"
                style={{ height: 20, width: "90%" }}
              />
              <div
                className="bp-skeleton rounded-2 mb-3"
                style={{ height: 20, width: "70%" }}
              />
              <div
                className="bp-skeleton rounded-2 mb-2"
                style={{ height: 12, width: "100%" }}
              />
              <div
                className="bp-skeleton rounded-2"
                style={{ height: 12, width: "85%" }}
              />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
