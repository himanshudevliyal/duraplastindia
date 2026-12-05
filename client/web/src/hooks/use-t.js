"use client";

import { useMemo } from "react";
import { useMessages } from "next-intl";
import { makeT } from "@/lib/make-t";

// Client components: const t = useT(); t("English text")  (see lib/ui-text.js)
export function useT() {
  const ui = useMessages()?.Ui;
  return useMemo(() => makeT(ui), [ui]);
}
