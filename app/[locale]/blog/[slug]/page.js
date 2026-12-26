import { draftMode } from "next/headers";
import { notFound } from "next/navigation";
import CockpitImage from "@/components/cockpit-image";
import { LOCALES } from "@/config/cockpit";
import { getAllPostSlugs, getPostBySlug } from "@/lib/cockpit-queries";
import { isSupportedLocale } from "@/lib/i18n";
import { sanitizeCmsHtml } from "@/lib/sanitize";

// TODO: Cache Components adoption. Refactor this route so this opt-out can be removed.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
// export const instant = false;

export async function generateStaticParams() {
  const allParams = await Promise.all(
    LOCALES.map(async (locale) => {
      const slugs = await getAllPostSlugs({ locale }).catch(() => []);
      return slugs.map((slug) => ({ locale, slug }));
    })
  );

  return allParams.flat();
}

export async function generateMetadata({ params }) {
  const { locale, slug } = await params;
  if (!isSupportedLocale(locale)) return {};

  const post = await getPostBySlug({ locale, slug }).catch(() => null);
  if (!post) return {};

  return {
    title: post.title,
    description: post.excerpt || post.title,
  };
}

export default async function BlogDetailPage({ params }) {
  const { locale, slug } = await params;
  if (!isSupportedLocale(locale)) {
    notFound();
  }

  const { isEnabled: preview } = await draftMode();
  const post = await getPostBySlug({ locale, slug, preview });

  if (!post) {
    notFound();
  }

  return (
    <article className="space-y-6 max-w-4xl mx-auto px-4 py-8">
      <header className="space-y-3">
        <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-[#111111]">{post.title}</h1>
        {post.excerpt ? <p className="max-w-3xl text-sm text-[#57534E] leading-relaxed">{post.excerpt}</p> : null}
      </header>

      <CockpitImage
        asset={post.featured_image}
        alt={post.title}
        width={1400}
        height={800}
        className="h-auto w-full rounded-xl border border-[#111111]/15 object-cover"
      />

      <div
        className="prose prose-neutral max-w-none prose-headings:text-[#111111] prose-p:text-[#57534E] prose-a:text-[#D9541E]"
        dangerouslySetInnerHTML={{ __html: sanitizeCmsHtml(post.content || "") }}
      />
    </article>
  );
}
