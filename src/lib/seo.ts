import type { Metadata } from "next";
import { SITE_NAME } from "@/lib/site-facts";

/** The public pages search engines should list: the sitemap is made from these. */
export const INDEXED_PATHS = ["/", "/pricing", "/demo", "/privacy", "/data", "/contact"] as const;

/** Keeps a page out of search results. robots.txt can't: a blocked page can still be listed. */
export const NO_INDEX: Metadata["robots"] = { index: false, follow: false };

/** The site's share picture (src/app/opengraph-image.tsx). */
export const SHARE_IMAGE = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: "FamilyForest: private online family tree maker",
};

/**
 * Title, description, canonical address and share-preview tags for a public page.
 * The image is named here because a page's own openGraph replaces the inherited one.
 * Relative addresses are completed with metadataBase (root layout).
 */
export function publicMetadata({
  title,
  description,
  path,
}: {
  title: string;
  description: string;
  path: (typeof INDEXED_PATHS)[number] | "/auth/sign-in" | "/auth/sign-up";
}): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", siteName: SITE_NAME, locale: "en_US", url: path, title, description, images: [SHARE_IMAGE] },
    twitter: { card: "summary_large_image", title, description, images: [SHARE_IMAGE] },
  };
}
