import { getMessages } from "next-intl/server";
import DistributorForm from "@/components/form/distributor-form";
import { Section } from "@/components/layout/section";
import { BreadcrumbBanner } from "@/components/ui/breadcrumb";
import { canonical } from "@/lib/seo";
import { getT } from "@/lib/ui-text";
import { renderBold } from "@/lib/render-bold";

export async function generateMetadata({ params }) {
  const { locale } = await params;
  const messages = await getMessages({ locale });

  return {
    title: "Become a Distributor | Dura Plast India",
    description:
      "Partner with Dura Plast India as a distributor, importer or dealer for skylighting, roofing, polycarbonate and natural ventilation products.",
    // Seo.becomeADistributor in messages/<locale>.json (title, description, keywords)
    ...messages.Seo?.becomeADistributor,
    alternates: canonical(locale, "/become-a-distributor"),
  };
}

export default async function BecomeADistributorPage({ params }) {
  const { locale } = await params;
  // Pages.becomeADistributor.h1 in messages/<locale>.json replaces the banner heading
  const h1 = (await getMessages({ locale })).Pages?.becomeADistributor?.h1;
  const t = await getT(locale);
  return (
    <main>
      <BreadcrumbBanner
        title={h1 ?? t("BECOME A DISTRIBUTOR")}
        backgroundImage="/img/become-a-distributor.jpg"
        breadcrumbs={[
          { label: t("Home"), href: "/" },
          { label: t("Become a Distributor") },
        ]}
      />

      <Section>
        <div className="mx-auto max-w-3xl">
          <h2 className="text-center text-2xl font-semibold">
           {t("BECOME A RHINO TUFF INTERNATIONAL DISTRIBUTOR")}
          </h2>

          <p className="mx-auto mt-3 max-w-7xl text-center text-[15px] leading-7 text-muted-foreground">
           {renderBold(t("We are looking for business partners worldwide to promote our RHINO TUFF **Roofing, Skylighting & Natural Ventilation Solutions.**"))}
          </p>
          <p>{t("If you are interested, please fill-up and send us the Form given below and we shall get back to you!")}</p>

          <div className="mt-10">
          <div className=" bg-white p-5 rounded-lg shadow-md">
            <DistributorForm />
            </div>
          </div>
        </div>
      </Section>
    </main>
  );
}
