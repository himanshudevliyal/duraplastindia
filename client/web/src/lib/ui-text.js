// Page text of a language version (/<country>/<lang>/...).
//
// The English text written in the component is the KEY; messages/_ui.<lang>.json
// ("Ui" namespace) holds its translation. No translation => the English text
// stays, so a new language / country never breaks a page.
//
//   server:  const t = await getT(locale);        t("Our Beginning")
//   client:  const t = useT();                    t("Showing {n} items", { n: 5 })
//   bold:    t("We operate **four facilities** in India")  + renderBold()
import { makeT } from "@/lib/make-t";
import { getMessages } from "next-intl/server";

export { makeT };

export async function getT(locale) {
  return makeT((await getMessages({ locale })).Ui);
}
