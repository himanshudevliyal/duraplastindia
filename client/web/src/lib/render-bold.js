import { createElement } from "react";

// "plain **bold** plain" => ["plain ", <strong>bold</strong>, " plain"]
// className: optional classes of the <strong> (default "font-semibold")
export function renderBold(text, className = "font-semibold") {
  return text.split("**").map((part, i) =>
    i % 2 ? createElement("strong", { key: i, className }, part) : part,
  );
}
