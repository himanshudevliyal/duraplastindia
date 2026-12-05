import { getMessages } from "next-intl/server";
import { getT } from "@/lib/ui-text";
import { BreadcrumbBanner } from "@/components/ui/breadcrumb";
import ProjectsPage from "./_components/work";
import { canonical } from "@/lib/seo";

export async function generateMetadata({ params }) {
  const { locale } = await params;
  const messages = await getMessages({ locale });
  // title = the page heading shown in its banner
  return {
    title: "Project Gallery | Dura Plast India",
    // Seo.ourWorks in messages/<locale>.json (title, description, keywords)
    ...messages.Seo?.ourWorks,
    alternates: canonical(locale, "/our-works"),
  };
}

export default async function OurWork({ params }) {
  const { locale } = await params;
  // Pages.ourWorks.h1 in messages/<locale>.json replaces the banner heading
  const h1 = (await getMessages({ locale })).Pages?.ourWorks?.h1;
  const t = await getT(locale);
  return (
    <main>
      <BreadcrumbBanner
        title={h1 ?? t("Project Gallery")}
       backgroundImage="/img/project-section-bg.png"
        breadcrumbs={[{ label: t("Home"), href: "/" }, { label: t("Project Gallery") }]}
      />

      <ProjectsPage></ProjectsPage>
    </main>
  );
}
