import { sanitizeCmsHtml } from "@/lib/sanitize";

export default function HtmlComponent({ data }) {
  return <div className="max-w-none" dangerouslySetInnerHTML={{ __html: sanitizeCmsHtml(data.html || "") }} />;
}
