import type { Subject } from "../lib/types";
// planHtml is static content that ships with this repo (src/content/*.html), never user input.
export default function Plan({ sub }: { sub: Subject }) {
  return <div className="plan" dangerouslySetInnerHTML={{ __html: sub.planHtml }} />;
}
