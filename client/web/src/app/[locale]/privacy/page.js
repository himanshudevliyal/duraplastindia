import { BreadcrumbBanner } from "@/components/ui/breadcrumb";
import { Section } from "@/components/layout/section";
import { footerAddresses, footerContact } from "@/lib/data/footer-data";
import { canonical } from "@/lib/seo";
import { getT } from "@/lib/ui-text";

// French text: messages/_ui.fr.json (the English text is the key)
const sections = [
  {
    heading: "Information you give us",
    items: [
      "Contact form: your name, phone number, email address, company, subject and message.",
      "Distributor application: company name, country, city or region, website, business type, contact person, designation, email address, WhatsApp or mobile number, products of interest, a description of your business and how you heard about us.",
      "Newsletter: your email address.",
    ],
  },
  {
    heading: "Information collected automatically",
    items: [
      "We use Google Analytics to understand how the website is used, for example the pages visited, the type of device and browser, and the approximate location of visitors.",
      "Our servers may record technical details such as your IP address for security and troubleshooting.",
    ],
  },
  {
    heading: "How we use your information",
    items: [
      "To reply to your enquiry and provide quotations or product information.",
      "To review distributor applications and contact applicants.",
      "To send product updates and project stories to newsletter subscribers.",
      "To improve the website and keep it secure.",
    ],
  },
  {
    heading: "Cookies and third-party services",
    items: [
      "Google Analytics uses cookies. Our contact page also shows a Google Map, and Google may set its own cookies when it loads.",
      "You can block or delete cookies in your browser settings. Parts of the website may then work differently.",
      "Links to other websites are governed by the privacy policies of those websites.",
    ],
  },
  {
    heading: "Sharing your information",
    items: [
      "We do not sell your personal information.",
      "We share it only with service providers who help us run the website, send email and measure traffic, or when the law requires it.",
      "We are based in India. Your information may be processed in India and in other countries where our service providers operate.",
    ],
  },
  {
    heading: "How long we keep it and how we protect it",
    items: [
      "We keep your information only for as long as it is needed for the purposes above or as required by law.",
      "We take reasonable measures to protect it. No method of transmission or storage over the internet is completely secure.",
    ],
  },
  {
    heading: "Your choices and rights",
    items: [
      "You may ask us to show, correct or delete your information, or to stop sending you emails, by writing to us. Depending on where you live, you may have further rights under local law.",
      "We may update this policy. The date at the top shows the latest version.",
    ],
  },
];

export async function generateMetadata({ params }) {
  const { locale } = await params;
  const t = await getT(locale);
  return {
    title: `${t("Privacy Policy")} | Dura Plast`,
    description: t("How Dura Plast collects, uses and protects the information you share on this website."),
    alternates: canonical(locale, "/privacy"),
  };
}

export default async function PrivacyPolicyPage({ params }) {
  const { locale } = await params;
  const t = await getT(locale);
  return (
    <main>
      <BreadcrumbBanner
        title={t("Privacy Policy")}
        breadcrumbs={[{ label: t("Home"), href: "/" }, { label: t("Privacy Policy") }]}
      />

      <Section className="bg-white" containerClassName="max-w-3xl">
        <p className="text-sm text-neutral-500">{t("Last updated: 5 December 2026")}</p>
        <p className="mt-4 text-[15px] leading-8 text-neutral-700">
          {t("This policy explains what information Dura Plast (\"we\", \"us\") collects through www.duraplastindia.com and its country websites, why we collect it and what choices you have.")}
        </p>

        {sections.map(({ heading, items }) => (
          <div key={heading} className="mt-10">
            <h2 className="heading-h3-size text-xl font-semibold text-neutral-900">{t(heading)}</h2>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-[15px] leading-8 text-neutral-700">
              {items.map((item) => (
                <li key={item}>{t(item)}</li>
              ))}
            </ul>
          </div>
        ))}

        <div className="mt-10">
          <h2 className="heading-h3-size text-xl font-semibold text-neutral-900">{t("Contact us")}</h2>
          <p className="mt-4 text-[15px] leading-8 text-neutral-700">
            {t("For any question about this policy or your information, contact us:")}
          </p>
          <address className="mt-3 text-[15px] not-italic leading-8 text-neutral-700">
            Dura Plast
            <br />
            {footerAddresses[0].lines.join(" ")}
            <br />
            <a href={`mailto:${footerContact.email}`} className="text-primary underline">
              {footerContact.email}
            </a>
            <br />
            {footerContact.phones.join(", ")}
          </address>
        </div>
      </Section>
    </main>
  );
}
