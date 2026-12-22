import type { ReactNode } from "react";

export interface Post { slug: string; title: string; date: string; description: string; body: ReactNode }

export const posts: Post[] = [
  {
    slug: "detecting-research-gaps-with-llms",
    title: "Detecting research gaps with LLMs",
    date: "2 April 2026",
    description: "What a language model can and cannot tell you about what is missing from a literature.",
    body: (
      <>
        <p>Millions of scholarly papers are published every year. Nobody can keep a complete view of several fields, or even of one. The risk is familiar to anyone who has started a long project: halfway through, you find that another team published the same result years earlier, under a different keyword or in a different discipline.</p>
        <h2>Beyond keywords</h2>
        <p>Traditional search relies on matching words. If you study “distributed ledger efficiency” and someone else calls it “decentralised transaction consensus”, you may miss their work. Language models are good at noticing that two differently worded claims are about the same thing.</p>
        <h2>The trap</h2>
        <p>They are also good at sounding certain. Give a model sixteen abstracts and ask what is missing, and it will tell you that no study has examined a question, when all it knows is that these sixteen did not.</p>
        <p>That is why Hiatus treats every proposed gap as a guess to be tested. It runs a new search for each one, reads the closest papers, and says whether the question looks open, partly studied or already answered. The papers are listed, so you can check the check.</p>
      </>
    ),
  },
  {
    slug: "ai-for-academic-integrity",
    title: "AI for academic integrity",
    date: "28 March 2026",
    description: "Comparing claims across papers is a better use of AI than writing them.",
    body: (
      <>
        <p>The conversation about AI in academia often stops at plagiarism. A more useful question is whether it can help keep the record honest.</p>
        <h2>Comparing at scale</h2>
        <p>Reproducibility problems have troubled psychology, medicine and machine learning for more than a decade. Part of the difficulty is volume: contradictory findings can sit in the same field for years before anyone puts them side by side.</p>
        <p>If one lab keeps reporting a strong effect and ten others with similar methods report none, that pattern deserves a closer look. Software can surface it. Deciding what it means is still a job for people who know the methods.</p>
        <h2>A second reader</h2>
        <p>We think the right role is a tireless second reader: one that checks a paper’s claims against its neighbours, shows its sources, and leaves the verdict to reviewers.</p>
      </>
    ),
  },
  {
    slug: "topology-of-citations",
    title: "The topology of citations",
    date: "15 March 2026",
    description: "Why the shape of a literature tells you more than a list of it.",
    body: (
      <>
        <p>A reference list has one dimension. The work behind it does not. To understand where a finding came from, it helps to see the shape of its descent.</p>
        <h2>Clusters, bridges and outliers</h2>
        <p>Draw papers as points and their relationships as lines, and structure appears. Clusters show where a community has settled. Outliers show who is working alone. The most interesting points are often bridges: papers that connect two groups which otherwise never cite each other.</p>
        <p>A missing bridge is one of the clearest signs of an open question. Two groups study the same thing, and neither has read the other.</p>
      </>
    ),
  },
];
