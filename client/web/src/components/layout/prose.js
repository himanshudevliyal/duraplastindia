import { Fraunces } from "next/font/google";

// Typography for rich-text (TinyMCE) HTML content: blog posts and custom pages.
// The HTML has no classes, so it is styled through the .blog-prose wrapper.
export const proseFont = Fraunces({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-display",
});

export function ProseStyle() {
  return (
    <style>{`
      .blog-prose h3, .blog-prose h4 {
        font-family: var(--font-display), Georgia, serif;
        font-weight: 700;
        color: #111827;
        margin-top: 2.2rem;
        margin-bottom: 0.9rem;
        line-height: 1.3;
      }
      .blog-prose h3 { font-size: 1.5rem; }
      .blog-prose h4 { font-size: 1.2rem; }
      .blog-prose p { margin-bottom: 1.15rem; color: #374151; }
      .blog-prose strong { color: #111827; }
      .blog-prose em { color: #6b7280; }
      .blog-prose ul { margin: 0 0 1.4rem 0; padding-left: 1.4rem; }
      .blog-prose li { margin-bottom: 0.6rem; padding-left: 0.3rem; }
      .blog-prose li::marker { color: #b91c1c; }
      .blog-prose a { color: #b91c1c; text-decoration: underline; }

      /* tables from the editor (blogs, solutions, categories, custom pages) */
      :is(.blog-prose, .solution-prose) table {
        width: 100% !important;
        height: auto !important;
        border-collapse: collapse;
        margin: 1.75rem 0;
        font-size: 0.95rem;
        line-height: 1.6;
        border: 1px solid #e5e7eb !important;
      }
      :is(.blog-prose, .solution-prose) tr { height: auto !important; }
      :is(.blog-prose, .solution-prose) th,
      :is(.blog-prose, .solution-prose) td {
        border: 1px solid #e5e7eb !important;
        padding: 0.7rem 0.9rem;
        text-align: left;
        vertical-align: top;
        height: auto !important;
        color: #374151;
      }
      :is(.blog-prose, .solution-prose) th,
      :is(.blog-prose, .solution-prose) thead td,
      :is(.blog-prose, .solution-prose) table > tbody:first-child > tr:first-child > td {
        background: #f9fafb;
        font-weight: 600;
        color: #111827;
      }
      :is(.blog-prose, .solution-prose) tbody tr:nth-child(even) td { background: #fcfcfd; }
      :is(.blog-prose, .solution-prose) :is(td, th) p { margin: 0; }
      @media (max-width: 640px) {
        :is(.blog-prose, .solution-prose) table {
          display: block;
          overflow-x: auto;
          font-size: 0.875rem;
        }
        :is(.blog-prose, .solution-prose) :is(td, th) { min-width: 9rem; }
      }
    `}</style>
  );
}
