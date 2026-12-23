import { redirect } from "next/navigation";

/** The dashboard and the lab did the same job. Old links land on the lab. */
export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ topic?: string }> }) {
  const { topic } = await searchParams;
  redirect(typeof topic === "string" ? `/lab?topic=${encodeURIComponent(topic)}` : "/lab");
}
