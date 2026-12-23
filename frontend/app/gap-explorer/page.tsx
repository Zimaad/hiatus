"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import AskPanel from "../components/AskPanel";
import { Btn, BtnLink } from "../components/Btn";
import GapList from "../components/GapList";
import PaperMap from "../components/PaperMap";
import Shell from "../components/Shell";
import { useAuth } from "../context/AuthContext";
import { authorLine, download, formatDate, plural, safeUrl, severityLabel, slug, toBibtex, toMarkdown } from "../lib/format";
import { EXAMPLE_ID } from "../lib/example";
import { getAnalysis } from "../lib/store";
import type { Analysis } from "../lib/types";

const VIEWS = ["gaps", "disagreements", "papers", "map"] as const;
type View = (typeof VIEWS)[number];

function Message({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="max-w-[36em] py-16">
      <h1 className="title">{title}</h1>
      <p className="mt-4 mb-8">{children}</p>
      <div className="flex gap-3"><BtnLink href="/library">Open library</BtnLink><BtnLink href="/lab" className="quiet">New scan</BtnLink></div>
    </div>
  );
}

function Papers({ analysis, hit }: { analysis: Analysis; hit: string }) {
  return (
    <div>
      {analysis.papers.map((paper) => {
        const claims = analysis.claims.filter((c) => c.paper === paper.id);
        return (
          <article key={paper.id} id={paper.id} className="paper" data-hit={hit === paper.id}>
            <span><span className="cite">{paper.id}</span></span>
            <div>
              <h3>{safeUrl(paper.url) ? <a className="link" href={safeUrl(paper.url)} target="_blank" rel="noreferrer">{paper.title}</a> : paper.title}</h3>
              <p className="small muted mt-1">{authorLine(paper)}{paper.citations !== null && `, ${plural(paper.citations, "citation")}`}{paper.preprint && ", preprint"}</p>
              {claims.length > 0 && (
                <ul className="mt-3 grid gap-2.5">
                  {claims.map((c) => <li key={c.id}>{c.claim}{c.quote && <span className="small muted mt-0.5 block">From the abstract: <q>{c.quote}</q></span>}</li>)}
                </ul>
              )}
              {paper.abstract && <details className="mt-2"><summary>Abstract</summary><p className="lit mt-1">{paper.abstract}</p></details>}
            </div>
          </article>
        );
      })}
    </div>
  );
}

function Report() {
  const params = useSearchParams();
  const router = useRouter();
  const id = params.get("id") ?? "";
  const view: View = VIEWS.find((v) => v === params.get("view")) ?? "gaps";
  const { user, loading } = useAuth();
  const [loaded, setLoaded] = useState<{ id: string; analysis: Analysis | null; error: string } | null>(null);
  const [hit, setHit] = useState("");
  const [pending, setPending] = useState<{ text: string; key: number } | null>(null);

  useEffect(() => {
    if (!id || (loading && id !== EXAMPLE_ID)) return;
    let live = true;
    getAnalysis(id)
      .then((analysis) => live && setLoaded({ id, analysis, error: "" }))
      .catch((reason) => {
        console.error("Loading the report failed:", reason);
        if (live) setLoaded({ id, analysis: null, error: "It may belong to another account, or the connection failed." });
      });
    return () => {
      live = false;
    };
  }, [id, loading, user]);

  const show = (next: View) => router.replace(`/gap-explorer?id=${id}&view=${next}`, { scroll: false });
  const cite = (paper: string) => {
    show("papers");
    setHit(paper);
    setTimeout(() => document.getElementById(paper)?.scrollIntoView({ block: "start", behavior: "smooth" }), 80);
  };

  if (!id) return <Message title="No scan selected">Pick a scan from your library, or start a new one.</Message>;
  if (!loaded || loaded.id !== id) return <p className="muted py-16" role="status">Opening the report…</p>;
  const { analysis } = loaded;
  if (!analysis) return <Message title="This scan could not be opened">{loaded.error || "It may have been deleted, or it was saved in a different browser."}</Message>;

  const counts: Record<View, string> = {
    gaps: `Gaps ${analysis.gaps.length}`, disagreements: `Disagreements ${analysis.contradictions.length}`, papers: `Papers ${analysis.papers.length}`, map: "Map",
  };
  const name = (paper: string) => analysis.papers.find((p) => p.id === paper);

  return (
    <>
      <header className="mb-12 flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
        <div className="max-w-[46rem]">
          <p className="label mb-3">({id === EXAMPLE_ID ? "Example scan" : "Scan"}, {formatDate(analysis.createdAt)})</p>
          <h1 className="title first-letter:uppercase">{analysis.topic}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Btn className="quiet slim" onClick={() => download(`${slug(analysis.topic)}.md`, toMarkdown(analysis), "text/markdown")}>Save as Markdown</Btn>
          <Btn className="quiet slim" onClick={() => download(`${slug(analysis.topic)}.bib`, toBibtex(analysis.papers))}>Save BibTeX</Btn>
        </div>
      </header>
      {analysis.warnings.map((w) => <p key={w} className="notice mb-6">{w}</p>)}
      <div className="report">
        <div className="min-w-0">
          <div className="tabs" role="tablist" aria-label="Report sections">
            {VIEWS.map((v) => <button key={v} type="button" role="tab" aria-selected={v === view} onClick={() => show(v)}>{counts[v]}</button>)}
          </div>
          <div role="tabpanel">
            {view === "gaps" && (
              <div className="-mt-px">
                <GapList gaps={analysis.gaps} onCite={cite} onAsk={(text) => setPending({ text, key: Date.now() })} />
                <p className="small muted mt-5">Based on abstracts only. “Looks open” means a search found no answer, not that none exists.</p>
              </div>
            )}
            {view === "disagreements" && (analysis.contradictions.length === 0
              ? <p className="py-10">No two papers in this scan reported different results for the same outcome.</p>
              : analysis.contradictions.map((c, i) => (
                <article key={i} className="pt-9 pb-4">
                  <p className="mb-3 font-medium">{severityLabel[c.severity] ?? c.severity}</p>
                  <div className="versus">
                    {[[c.paper_a, c.a], [c.paper_b, c.b]].map(([paper, claim], side) => (
                      <div key={side}>
                        {name(paper) && <p className="small muted"><button type="button" className="cite mr-2" onClick={() => cite(paper)}>{paper}</button>{authorLine(name(paper)!)}</p>}
                        <blockquote className="!text-[1.2rem]">{claim}</blockquote>
                      </div>
                    ))}
                  </div>
                  <p className="mt-4 max-w-[44em]">{c.analysis}</p>
                </article>
              )))}
            {view === "papers" && <Papers analysis={analysis} hit={hit} />}
            {view === "map" && <PaperMap analysis={analysis} onCite={cite} />}
          </div>
        </div>
        <AskPanel key={analysis.id} analysis={analysis} uid={user?.uid} pending={pending} onCite={cite} />
      </div>
    </>
  );
}

export default function ReportPage() {
  return <Shell footer={false}><div className="app wrap"><Suspense><Report /></Suspense></div></Shell>;
}
