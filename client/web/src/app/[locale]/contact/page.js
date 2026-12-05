import { getMessages } from "next-intl/server";

import ContactForm from "@/components/form/contactform";
import { Section } from "@/components/layout/section";
import { BreadcrumbBanner } from "@/components/ui/breadcrumb";
import { canonical } from "@/lib/seo";
import { getT } from "@/lib/ui-text";

export async function generateMetadata({ params }) {
  const { locale } = await params;
  const messages = await getMessages({ locale });
  // title = the page heading shown in its banner
  return {
    title: "Contact Us | Dura Plast India",
    description:
      "Contact Dura Plast for skylights, polycarbonate roofing, glazing and roof ventilation. Get a quote, technical data or project support from our team.",
    // Seo.contact in messages/<locale>.json (title, description, keywords)
    ...messages.Seo?.contact,
    alternates: canonical(locale, "/contact"),
  };
}

export default async function ContactPage({ params, className }) {
  const { locale } = await params;
  // Pages.contact.h1 in messages/<locale>.json replaces the banner heading
  const h1 = (await getMessages({ locale })).Pages?.contact?.h1;
  const t = await getT(locale);
  return (
    <main>
      <BreadcrumbBanner
        title={h1 ?? t("CONTACT US")}
         backgroundImage="/img/contact-us-bg.jpg"
        breadcrumbs={[{ label: t("Home"), href: "/" }, { label: t("Contact Us") }]}
      />
      <Section containerClassName="">
        {/* Heading */}

        <p className="mx-auto mt-3 max-w-xl text-center text-sm leading-6 text-muted-foreground">
          {t("Please use the below form. You can also call customer service on")}{" "}
          <a
            href="tel:+918595060394"
            className="font-medium text-primary hover:underline"
          >
      
            +91 85950 60394
          </a>, {" "}
            <a
            href="tel:+918744060394"
            className="font-medium text-primary hover:underline"
          >
      
            +91  87440 60394
          </a>
          
        </p>

        {/* Google Map */}
        <div className="mt-10 h-[420px]  w-full overflow-hidden rounded-[20px] border border-black/10">
          <iframe
            src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3505.5!2d77.316!3d28.379!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x0%3A0x0!2zMjjCsDIyJzQ0LjQiTiA3N8KwMTknMDAuMCJF!5e0!3m2!1sen!2sin!4v0"
            title={t("Duraplast India Location")}
            className="h-full w-full"
            loading="lazy"
            style={{ border: 0 }}
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>

        {/* Contact Info + Form */}
        <div className="mt-16 grid gap-14 lg:grid-cols-[0.9fr_1.1fr]">
          {/* Left Side */}
          <div>
            <h2 className="text-2xl font-semibold">{t("OUR OFFICES")}</h2>

            <div className="mt-8 space-y-8 text-[15px] leading-7 text-muted-foreground">
              <div>
                <h3 className="font-semibold uppercase text-black">
                  {t("Corporate Office")}
                </h3>

                <p className="mt-2">
                  {t("Plot No. 84, Sector - 46, Faridabad, Haryana - 121001, India")}
                </p>
              </div>

              <div>
                <h3 className="font-semibold uppercase text-black">{t("Plant")}</h3>

                <p className="mt-2">
                  {t("Plot No. 732, Sector - 69, I.M.T., Faridabad, Haryana - 121004, India")}
                </p>
              </div>

              <div>
                <h3 className="font-semibold uppercase text-black">
                  {t("Dubai Office")}
                </h3>

                <p className="mt-2">
                  {t("Business Centre, Level 27, Marina Plaza, Dubai, UAE PO Box 112229")}
                </p>
              </div>

              <div>
                <h3 className="font-semibold uppercase text-black">
                  {t("CALLING SUPPORT")}
                </h3>

                <div className="mt-2 space-y-1">
                  <a
                    href="tel:+918595060394"
                    className="block hover:text-primary"
                  >
                    +91 85950 60394</a>
                  <a
                    href="tel:+918744060394"
                    className="block hover:text-primary"
                  >
                    +91 8744 060 394
                  </a>

                  
                </div>
              </div>

              <div>
                <h3 className="font-semibold uppercase text-black">
                  {t("EMAIL INFORMATION")}
                </h3>

                <div className="mt-2 space-y-1">
                  <a
                    href="mailto:sales@duraplastindia.com"
                    className="block hover:text-primary"
                  >
                    sales@duraplastindia.com
                  </a>

                 
                </div>
              </div>
            </div>
          </div>

          {/* Right Side */}
          <div>
            <h2 className="text-2xl font-semibold">{t("Contact Us")}</h2>

            <p className="mt-3 max-w-md text-[15px] leading-7 text-muted-foreground">
              {t("Please submit all general enquiries in the contact form below and we look forward to hearing from you soon.")}
            </p>

            <ContactForm />
          </div>
        </div>
      </Section>
    </main>
  );
}

