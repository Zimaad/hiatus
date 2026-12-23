import type { Metadata } from "next";
import Link from "next/link";
import Shell from "../components/Shell";
import { posts } from "../lib/posts";

export const metadata: Metadata = { title: "Notes", description: "Notes on finding research gaps, comparing claims and reading a literature.", alternates: { canonical: "/blog" } };

export default function BlogPage() {
  return (
    <Shell>
      <section className="section wrap library">
        <h1 className="display mb-16">Notes</h1>
        <ul>
          {posts.map((post) => (
            <li key={post.slug}><Link className="row" href={`/blog/${post.slug}`}>
              <span className="small muted">{post.date}</span>
              <div><h2>{post.title}</h2><p className="muted mt-1.5">{post.description}</p></div>
            </Link></li>
          ))}
        </ul>
      </section>
    </Shell>
  );
}
