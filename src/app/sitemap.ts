import type { MetadataRoute } from "next";
import { env } from "@/env";
import { INDEXED_PATHS } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  return INDEXED_PATHS.map((path) => ({ url: new URL(path, env.NEXT_PUBLIC_APP_URL).href }));
}
