import Link from "next/link";
import { draftMode } from "next/headers";
import { notFound } from "next/navigation";
import CockpitImage from "@/components/cockpit-image";
import LayoutRenderer from "@/components/layout-renderer";
import { PRO_PAGES_ENABLED } from "@/config/cockpit";
import { getLatestPosts, getPageBySlug, getSiteSettings } from "@/lib/cockpit-queries";
import { isSupportedLocale, localePath } from "@/lib/i18n";
import { sanitizeCmsHtml } from "@/lib/sanitize";

// TODO: Cache Components adoption. Refactor this route so this opt-out can be removed.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
// export const instant = false;

export async function generateMetadata({ params }) {
  const { locale } = await params;
  if (!isSupportedLocale(locale)) return {};

  try {
    const [settings, homePage] = await Promise.all([
      getSiteSettings({ locale }),
      PRO_PAGES_ENABLED ? getPageBySlug({ locale, slug: "/" }).catch(() => null) : Promise.resolve(null),
    ]);

    const pageSeo = homePage?.seo || {};
    const siteSeo = settings?.seo || {};

    const title = pageSeo.title || homePage?.seo_title || siteSeo.title || settings?.site_title || "Cockpit Site";
    let description = pageSeo.description || homePage?.seo_description || siteSeo.description || settings?.site_description || "Content managed from Cockpit";
    if (typeof description === "string" && description.length > 160) {
      description = description.slice(0, 157).trim() + "...";
    }
    const keywords = pageSeo.keywords || siteSeo.keywords || undefined;

    // Resolve OG image URL
    const seoImage = pageSeo.image || siteSeo.image || null;
    let ogImages = undefined;
    if (seoImage?.path) {
      const path = seoImage.path;
      const normalizeAssetPath = (val) => {
        if (!val) return "";
        const p = String(val).trim();
        if (/^https?:\/\//.test(p)) return p;
        const clean = p.replace(/^\/+/, "");
        if (clean.startsWith("storage/")) return `/${clean}`;
        if (clean.startsWith("uploads/")) return `/storage/${clean}`;
        return `/storage/uploads/${clean}`;
      };

      const toOrigin = (url) => {
        if (!url) return "";
        try {
          return new URL(url).origin;
        } catch {
          return url.replace(/\/api(?:\/.*)?$/, "").replace(/\/$/, "");
        }
      };

      const origin = toOrigin(process.env.COCKPIT_API_URL || "");
      const normalizedPath = normalizeAssetPath(path);
      const imageUrl = origin ? `${origin}${normalizedPath}` : normalizedPath;
      ogImages = [{ url: imageUrl, width: seoImage.width, height: seoImage.height, alt: seoImage.title || seoImage.altText }];
    }

    const noindex = pageSeo.noindex !== undefined ? pageSeo.noindex : siteSeo.noindex;
    const nofollow = pageSeo.nofollow !== undefined ? pageSeo.nofollow : siteSeo.nofollow;

    const robots = noindex !== undefined || nofollow !== undefined ? {
      index: noindex === true ? false : noindex === false ? true : undefined,
      follow: nofollow === true ? false : nofollow === false ? true : undefined,
    } : undefined;

    const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || process.env.SITE_URL || "https://bmdev.web.id";

    return {
      title,
      description,
      keywords,
      robots,
      alternates: {
        canonical: baseUrl,
      },
      openGraph: ogImages ? { images: ogImages } : undefined,
      icons: settings.favicon_url ? {
        icon: settings.favicon_url,
        shortcut: settings.favicon_url,
        apple: settings.favicon_url,
      } : undefined,
    };
  } catch (err) {
    console.error("Failed to generate homepage metadata:", err);
    return {
      title: "Cockpit Site",
      description: "Content managed from Cockpit",
    };
  }
}

export default async function LocaleHomePage({ params }) {
  const { locale } = await params;
  if (!isSupportedLocale(locale)) {
    notFound();
  }

  const { isEnabled: preview } = await draftMode();

  if (PRO_PAGES_ENABLED) {
    const homePage = await getPageBySlug({ locale, slug: "/", preview }).catch(() => null);

    if (homePage) {
      const pageTitle = homePage.title || homePage.seo?.title || homePage.seo_title;
      const pageExcerpt = homePage.excerpt || homePage.seo?.description || homePage.seo_description;
      const htmlContent = homePage.content || homePage.body || "";

      const hasHtmlContent = typeof htmlContent === "string" && htmlContent.trim().length > 0;

      const layoutComponents = Array.isArray(homePage?.layout)
        ? homePage.layout
        : Array.isArray(homePage?.content)
          ? homePage.content
          : Array.isArray(homePage?.body)
            ? homePage.body
            : [];

      if (layoutComponents.length) {
        return <LayoutRenderer components={layoutComponents} locale={locale} />;
      }

      if (hasHtmlContent || pageTitle || pageExcerpt) {
        return (
          <article className="space-y-6">
            {pageTitle || pageExcerpt ? (
              <header className="space-y-2">
                {pageTitle ? <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#111111]">{pageTitle}</h1> : null}
                {pageExcerpt ? <p className="max-w-3xl text-sm text-[#57534E] leading-relaxed">{pageExcerpt}</p> : null}
              </header>
            ) : null}

            {hasHtmlContent ? (
              <div
                className="prose prose-neutral max-w-none prose-headings:text-[#111111] prose-p:text-[#57534E] prose-a:text-[#D9541E]"
                dangerouslySetInnerHTML={{ __html: sanitizeCmsHtml(htmlContent) }}
              />
            ) : null}
          </article>
        );
      }
    }
  }

  const [settings, posts] = await Promise.all([
    getSiteSettings({ locale, preview }),
    getLatestPosts({ locale, preview, limit: 6 }),
  ]);

  return (
    <section className="space-y-10 max-w-7xl mx-auto w-full px-5">
      <div className="space-y-3">
        <p className="text-xs uppercase tracking-[0.25em] text-[#D9541E] font-mono font-semibold">Cockpit CMS</p>
        <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-[#111111]">
          {settings.hero_title || settings.site_title || "Kelola konten dari Cockpit"}
        </h1>
        <p className="max-w-2xl text-sm text-[#57534E]">
          {settings.hero_description || settings.site_description || "Aplikasi Next.js ini membaca konten langsung dari Cockpit API."}
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {posts.map((post) => (
          <article key={post._id} className="overflow-hidden rounded-xl border border-[#111111]/15 bg-[#FAF7F0] p-5 shadow-sm transition-colors hover:border-[#111111]/40">
            <CockpitImage
              asset={post.featured_image}
              alt={post.title}
              width={640}
              height={360}
              className="h-44 w-full object-cover rounded-lg"
            />
            <div className="space-y-2 pt-4">
              <h2 className="text-lg font-bold tracking-tight text-[#111111] hover:text-[#D9541E] transition-colors">
                <Link href={localePath(locale, `blog/${post.slug}`)}>{post.title}</Link>
              </h2>
              {post.excerpt ? <p className="text-xs text-[#57534E] leading-relaxed line-clamp-3">{post.excerpt}</p> : null}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
