import { redirect } from "next/navigation";

/** The graph is now the Map tab of a report. */
export default async function GraphPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  redirect(typeof id === "string" ? `/gap-explorer?id=${encodeURIComponent(id)}&view=map` : "/library");
}
