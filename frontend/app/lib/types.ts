export type GapStatus = "open" | "partial" | "studied" | "unchecked";

export interface Paper {
  id: string;
  title: string;
  abstract: string;
  year: number | null;
  authors: string[];
  url: string;
  source: string;
  citations: number | null;
  venue: string;
  preprint: boolean;
}

export interface Claim {
  id: string;
  paper: string;
  claim: string;
  quote: string;
  type: string;
}

export interface Contradiction {
  paper_a: string;
  a: string;
  paper_b: string;
  b: string;
  analysis: string;
  severity: string;
}

export interface Gap {
  title: string;
  description: string;
  type: string;
  why_it_matters: string;
  suggested_approach: string;
  evidence: string[];
  confidence: string;
  status: GapStatus;
  status_reason: string;
  closest: { title: string; year: number | null; url: string; citations: number | null }[];
}

export interface Findings {
  papers: Paper[];
  claims: Claim[];
  contradictions: Contradiction[];
  gaps: Gap[];
  sources: Record<string, string>;
  warnings: string[];
}

export interface Analysis extends Findings {
  id: string;
  topic: string;
  createdAt: number;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ScanOptions {
  max_papers: number;
  year_from: number | null;
  include_preprints: boolean;
}

export const emptyFindings: Findings = { papers: [], claims: [], contradictions: [], gaps: [], sources: {}, warnings: [] };
