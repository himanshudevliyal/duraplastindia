import { getMessages } from "next-intl/server";
import { BreadcrumbBanner } from "@/components/ui/breadcrumb";
import DistributorDirectory from "./_components/distributor-directory";
import { canonical } from "@/lib/seo";
import { getT } from "@/lib/ui-text";

export async function generateMetadata({ params }) {
  const { locale } = await params;
  const messages = await getMessages({ locale });
  // title = the page heading shown in its banner
  return {
    title: "Channel Partners | Dura Plast India",
    // Seo.channelPartners in messages/<locale>.json (title, description, keywords)
    ...messages.Seo?.channelPartners,
    alternates: canonical(locale, "/channel-partners"),
  };
}

export default async function ChannelPartners({ params }) {
  const { locale } = await params;
  // Pages.channelPartners.h1 in messages/<locale>.json replaces the banner heading
  const h1 = (await getMessages({ locale })).Pages?.channelPartners?.h1;
  const t = await getT(locale);
  return (
    <main>
      <BreadcrumbBanner
        title={h1 ?? t("Channel Partners")}
         backgroundImage="/img/our-patners.jpg"
        breadcrumbs={[
          { label: t("Home"), href: "/" },
          { label: t("Channel Partners") },
        ]}
      />

      <DistributorDirectory></DistributorDirectory>
    </main>
  );
}
