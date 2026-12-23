import type { Metadata } from "next";
import GapField from "./components/GapField";
import GapList from "./components/GapList";
import Shell from "./components/Shell";
import TopicForm from "./components/TopicForm";
import Words from "./components/Words";
import { BtnLink } from "./components/Btn";
import { STAGE_COPY } from "./lib/stages";
import { authorLine, plural } from "./lib/format";
import { exampleAnalysis as example } from "./lib/example";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const LIMITS = [
  ["It reads abstracts", "Methods, tables and caveats further inside a paper are not seen. A claim can look stronger here than it is."],
  ["It reads a sample", "A scan covers up to 24 papers, picked for relevance. It is a starting point, not a systematic review."],
  ["The check can miss things", "“Looks open” means a search did not find an answer. The work may exist under other terms or in another language."],
  ["It can misread", "A language model writes the claims and the questions. Every one links to its source so you can look for yourself."],
];

export default function LandingPage() {
  const clash = example.contradictions[example.contradictions.length - 1];
  const paper = (id: string) => example.papers.find((p) => p.id === id)!;
  return (
    <Shell>
      <section className="hero">
        <GapField />
        <div className="hero-body">
          <Words as="h1" text="Find what hasn’t been studied yet." />
          <p className="hero-late">Hiatus reads the abstracts on your topic, compares what they claim, and proposes open questions. Then it searches again to check that each one really is open.</p>
          <div className="hero-late"><TopicForm /></div>
        </div>
      </section>

      <section className="section wrap">
        <div className="split mb-14">
          <p className="label">(A real scan)</p>
          <div>
            <Words text="Does losing sleep erase memory? Two papers disagree." className="title" />
            <p className="mt-5 max-w-[38em]">Hiatus read {plural(example.papers.length, "abstract")} on “{example.topic}” and found this pair. Both tested whether animals remember where an object was.</p>
          </div>
        </div>
        <div className="versus">
          {[[clash.paper_a, clash.a], [clash.paper_b, clash.b]].map(([id, claim]) => (
            <div key={id}>
              <p className="small muted">{authorLine(paper(id))}</p>
              <blockquote>{claim}</blockquote>
            </div>
          ))}
        </div>
        <div className="split mt-24">
          <div>
            <p className="label">(The questions it raised)</p>
            <p className="mt-4 max-w-[22em]">None came back as fully open. The check found related work for all {example.gaps.length}, and says what is still missing.</p>
          </div>
          <GapList gaps={example.gaps} href="/gap-explorer?id=example" />
        </div>
      </section>

      <section className="section wrap">
        <div className="split mb-16">
          <p className="label">(How a scan works)</p>
          <Words text="Five steps, about half a minute." className="title" />
        </div>
        <ol className="stages">
          {STAGE_COPY.map((stage) => <li key={stage.key}><h3>{stage.name}</h3><p className="small muted">{stage.detail}</p></li>)}
        </ol>
      </section>

      <section className="section dark wrap">
        <div className="split">
          <p className="label">(Know the limits)</p>
          <div>
            <Words text="A good lead, not a verdict." className="title" />
            <div className="rows mt-12">
              {LIMITS.map(([name, detail]) => <div key={name}><h3 className="text-xl">{name}</h3><p className="muted">{detail}</p></div>)}
            </div>
            <div className="mt-12"><BtnLink href="/lab" className="invert">Start a scan</BtnLink></div>
          </div>
        </div>
      </section>
    </Shell>
  );
}
