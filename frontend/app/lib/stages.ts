import type { StageKey } from "./api";

export const STAGE_COPY: { key: StageKey; name: string; detail: string }[] = [
  { key: "search", name: "Search", detail: "Looks for the topic in OpenAlex, arXiv and Semantic Scholar, and removes duplicates." },
  { key: "reader", name: "Read", detail: "Pulls the specific claims out of each abstract, with the words that support them." },
  { key: "analyst", name: "Compare", detail: "Looks for papers that report different results for the same outcome." },
  { key: "synthesizer", name: "Propose", detail: "Writes open questions. Each one has to cite the papers that raise it." },
  { key: "checker", name: "Check", detail: "Searches again for every question, to see whether someone has already answered it." },
];
