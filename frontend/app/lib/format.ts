import type { Analysis, Gap, GapStatus, Paper } from "./types";

export const statusLabel: Record<GapStatus, string> = {
  open: "Looks open", partial: "Partly studied", studied: "Already studied", unchecked: "Not checked",
};
export const typeLabel: Record<string, string> = {
  structural: "Untested", contradictory: "Unresolved", intersection: "Not combined",
};
export const severityLabel: Record<string, string> = {
  direct: "Direct conflict", partial: "Conflict under some conditions", contextual: "Different setups",
};

export const formatDate = (time: number) =>
  time ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(time) : "Undated";

export const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

export function authorLine(paper: Paper): string {
  const [first, ...rest] = paper.authors;
  return [first ? (rest.length ? `${first} et al.` : first) : "", paper.year ?? "", paper.venue].filter(Boolean).join(", ");
}

/** Only http(s) links are rendered: the URLs come from other people's databases. */
export const safeUrl = (url: string) => (/^https?:\/\//i.test(url) ? url : undefined);

export function toMarkdown(a: Analysis): string {
  const cite = (ids: string[]) => ids.map((id) => `[${id}]`).join(" ");
  const gap = (g: Gap, i: number) => [
    `### ${i + 1}. ${g.title}`, "", `**${statusLabel[g.status]}.** ${g.status_reason}`.trim(), "", g.description, "",
    g.why_it_matters && `- Why it matters: ${g.why_it_matters}`,
    g.suggested_approach && `- First study: ${g.suggested_approach}`,
    g.evidence.length > 0 && `- Evidence: ${cite(g.evidence)}`,
    ...g.closest.map((c) => `- Closest work: ${c.title} (${c.year ?? "n.d."}) ${c.url}`),
  ].filter((line) => line !== false && line !== undefined).join("\n");
  return [
    `# ${a.topic}`, "", `Hiatus scan, ${formatDate(a.createdAt)}. Based on ${plural(a.papers.length, "abstract")}, not full papers.`, "",
    "## Gaps", "", a.gaps.map(gap).join("\n\n"), "",
    "## Disagreements", "",
    a.contradictions.map((c) => `- [${c.paper_a}] ${c.a}\n  vs [${c.paper_b}] ${c.b}\n  ${c.analysis}`).join("\n") || "None found.", "",
    "## Papers", "", a.papers.map((p) => `- [${p.id}] ${p.title}. ${authorLine(p)}. ${p.url}`).join("\n"), "",
  ].join("\n");
}

export function toBibtex(papers: Paper[]): string {
  const safe = (value: string) => value.replace(/[{}\\]/g, "").replace(/([&%$#_])/g, "\\$1");
  return papers.map((p) => {
    const surname = (p.authors[0] ?? "anon").split(" ").pop()!.replace(/[^A-Za-z]/g, "").toLowerCase() || "anon";
    const doi = /doi\.org\/(.+)$/.exec(p.url)?.[1];
    const fields = [
      ["title", safe(p.title)], ["author", p.authors.map(safe).join(" and ")], ["year", p.year ? String(p.year) : ""],
      ["journal", safe(p.venue)], ["doi", doi ?? ""], ["url", p.url],
    ].filter(([, value]) => value);
    return `@article{${surname}${p.year ?? ""}${p.id.toLowerCase()},\n${fields.map(([k, v]) => `  ${k} = {${v}}`).join(",\n")}\n}`;
  }).join("\n\n");
}

export function download(name: string, content: string, type = "text/plain") {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = Object.assign(document.createElement("a"), { href: url, download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const slug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "scan";
