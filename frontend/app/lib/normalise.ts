import type { Analysis, Claim, Gap, GapStatus, Paper } from "./types";

type Raw = Record<string, unknown>;

const list = (value: unknown): Raw[] => (Array.isArray(value) ? value.filter((v) => v && typeof v === "object") : []);
const text = (value: unknown) => (typeof value === "string" ? value : "");
const strings = (value: unknown) => (Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : []);
const number = (value: unknown) => (typeof value === "number" ? value : null);
const statuses: GapStatus[] = ["open", "partial", "studied", "unchecked"];

function millis(value: unknown): number {
  if (typeof value === "number") return value;
  if (value && typeof value === "object" && "toMillis" in value) return (value as { toMillis(): number }).toMillis();
  return 0;
}

/**
 * Turns anything we have ever stored into the current shape. Analyses saved by
 * the first version have papers without ids, claims grouped by paper title and
 * gaps without evidence, and they should still open.
 */
export function normaliseAnalysis(id: string, raw: Raw): Analysis {
  const papers: Paper[] = list(raw.papers).map((p, i) => ({
    id: text(p.id) || `P${i + 1}`,
    title: text(p.title) || "Untitled paper",
    abstract: text(p.abstract),
    year: number(p.year),
    authors: strings(p.authors),
    url: text(p.url),
    source: text(p.source),
    citations: number(p.citations),
    venue: text(p.venue),
    preprint: p.preprint === true,
  }));
  const idByTitle = new Map(papers.map((p) => [p.title, p.id]));

  const claims: Claim[] = [];
  for (const entry of list(raw.claims)) {
    const nested = list(entry.claims);
    const source = nested.length ? nested : [entry];
    for (const c of source) {
      if (!text(c.claim)) continue;
      claims.push({
        id: text(c.id) || `C${claims.length + 1}`,
        paper: text(c.paper) || idByTitle.get(text(entry.paper_title)) || "",
        claim: text(c.claim),
        quote: text(c.quote),
        type: text(c.type) || "finding",
      });
    }
  }

  const gaps: Gap[] = list(raw.gaps).map((g) => ({
    title: text(g.title) || text(g.gap) || "Untitled gap",
    description: text(g.description) || text(g.desc),
    type: text(g.type) || "structural",
    why_it_matters: text(g.why_it_matters),
    suggested_approach: text(g.suggested_approach),
    evidence: strings(g.evidence),
    confidence: text(g.confidence) || "low",
    status: statuses.includes(g.status as GapStatus) ? (g.status as GapStatus) : "unchecked",
    status_reason: text(g.status_reason),
    closest: list(g.closest).map((c) => ({ title: text(c.title), year: number(c.year), url: text(c.url), citations: number(c.citations) })),
  }));

  return {
    id,
    topic: text(raw.topic) || "Untitled scan",
    createdAt: millis(raw.createdAt),
    papers,
    claims,
    gaps,
    contradictions: list(raw.contradictions).map((c) => ({
      paper_a: text(c.paper_a),
      a: text(c.a),
      paper_b: text(c.paper_b),
      b: text(c.b),
      analysis: text(c.analysis),
      severity: text(c.severity) || "contextual",
    })),
    sources: (raw.sources as Record<string, string>) ?? {},
    warnings: strings(raw.warnings),
  };
}
