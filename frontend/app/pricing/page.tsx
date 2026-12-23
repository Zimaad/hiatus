import type { Metadata } from "next";
import { BtnLink } from "../components/Btn";
import Shell from "../components/Shell";
import Words from "../components/Words";

export const metadata: Metadata = { title: "Pricing", description: "Hiatus is free to use. Here is what a scan includes and where the limits are.", alternates: { canonical: "/pricing" } };

const ROWS = [
  ["Each scan", "Up to 24 papers from OpenAlex, arXiv and Semantic Scholar, with claims, disagreements and checked gaps."],
  ["How many", "Six scans every ten minutes. All visitors share one language model quota, so busy times can be slower."],
  ["Questions", "Ask about any report. Answers cite the papers in that scan."],
  ["Export", "Markdown for notes, BibTeX for your reference manager, JSON for everything."],
  ["Account", "Optional. It keeps your library across devices."],
];

export default function PricingPage() {
  return (
    <Shell>
      <section className="section wrap split">
        <p className="label">(Pricing)</p>
        <div>
          <Words as="h1" text="Free, with fair limits." className="display" />
          <p className="mt-6 max-w-[34em] text-xl">There is no paid plan. If that changes, scans you have already saved stay yours to open and export.</p>
          <div className="rows mt-16">{ROWS.map(([name, detail]) => <div key={name}><h2 className="text-xl">{name}</h2><p>{detail}</p></div>)}</div>
          <div className="mt-10"><BtnLink href="/lab">Start a scan</BtnLink></div>
        </div>
      </section>
    </Shell>
  );
}
