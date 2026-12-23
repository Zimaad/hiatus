import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Shell from "../../components/Shell";
import { BtnLink } from "../../components/Btn";
import { posts } from "../../lib/posts";

type Props = { params: Promise<{ slug: string }> };

export const generateStaticParams = () => posts.map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = posts.find((p) => p.slug === slug);
  return post ? { title: post.title, description: post.description, alternates: { canonical: `/blog/${slug}` } } : {};
}

export default async function PostPage({ params }: Props) {
  const { slug } = await params;
  const post = posts.find((p) => p.slug === slug);
  if (!post) notFound();
  return (
    <Shell>
      <article className="section wrap split">
        <div><p className="label">({post.date})</p><Link href="/blog" className="link mt-3 inline-block">All notes</Link></div>
        <div>
          <h1 className="title mb-12">{post.title}</h1>
          <div className="prose">{post.body}</div>
          <div className="mt-14"><BtnLink href="/lab">Scan your topic</BtnLink></div>
        </div>
      </article>
    </Shell>
  );
}
