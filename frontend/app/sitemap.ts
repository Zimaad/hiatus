import type { MetadataRoute } from "next";
import { posts } from "./lib/posts";

const BASE = "https://hiatus-three.vercel.app";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/pricing", "/blog", ...posts.map((p) => `/blog/${p.slug}`)].map((path) => ({ url: BASE + path }));
}
