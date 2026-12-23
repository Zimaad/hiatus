"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { Btn, BtnLink } from "../components/Btn";
import Shell from "../components/Shell";
import TopicForm from "../components/TopicForm";
import { STAGES, useRun, type Run } from "../context/RunContext";
import { useAnalyses } from "../hooks/useAnalyses";
import { formatDate, plural } from "../lib/format";
import { usePrefs } from "../lib/prefs";

function stageResult(run: Run, index: number): string {
  const { findings, stage, read } = run;
  if (index === 1 && stage === 1 && read.total) return `${read.done} of ${read.total} read`;
  if (index >= stage) return "";
  return [
    plural(findings.papers.length, "paper"), plural(findings.claims.length, "claim"),
    plural(findings.contradictions.length, "disagreement"), plural(findings.gaps.length, "question"),
    `${findings.gaps.filter((g) => g.status === "open" || g.status === "partial").length} still worth asking`,
  ][index];
}

function Running({ run, cancel }: { run: Run; cancel: () => void }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (run.connected) return;
    const timer = setTimeout(() => setSlow(true), 5000);
    return () => clearTimeout(timer);
  }, [run.connected]);
  const reading = run.stage === 1 && run.read.total ? run.read.done / run.read.total : 0;
  const { findings } = run;

  return (
    <div className="split">
      <div>
        <h1 className="title">{run.topic}</h1>
        <p className="muted mt-4" role="status">
          {!run.connected ? (slow ? "Waking the server. The first scan of the day can take a minute." : "Connecting…") : "You can leave this page. The scan keeps going."}
        </p>
        <div className="mt-8"><Btn className="quiet slim" onClick={cancel}>Stop scan</Btn></div>
      </div>
      <div>
        <div className="bar" role="progressbar" aria-label="Scan progress" aria-valuemin={0} aria-valuemax={5} aria-valuenow={run.stage}>
          <span style={{ transform: `scaleX(${(run.stage + reading) / 5})` }} />
        </div>
        <ol className="progress">
          {STAGES.map((stage, i) => (
            <li key={stage.key} data-s={i < run.stage ? "done" : i === run.stage && run.connected ? "now" : "next"}>
              <span className="text-xl font-medium">{stage.name}</span>
              <span className="small">{stage.detail}</span>
              <span className="small text-right">{stageResult(run, i)}</span>
            </li>
          ))}
        </ol>
        {findings.papers.length > 0 && (
          <div className="mt-12">
            <p className="label mb-3">{findings.claims.length ? "(Claims so far)" : "(Reading)"}</p>
            <ul className="lit grid gap-3 text-lg">
              {findings.claims.length
                ? findings.claims.slice(0, 6).map((c) => <li key={c.id}>{c.claim} <span className="cite">{c.paper}</span></li>)
                : findings.papers.slice(0, 8).map((p) => <li key={p.id}>{p.title} <span className="muted">{p.year}</span></li>)}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

function Lab() {
  const { run, start, cancel, reset } = useRun();
  const { items } = useAnalyses();
  const prefs = usePrefs();
  const router = useRouter();
  const linkedTopic = useSearchParams().get("topic")?.trim() ?? "";
  const started = useRef(false);

  // Links such as /lab?topic=... start straight away, once.
  useEffect(() => {
    if (started.current || linkedTopic.length < 3) return;
    started.current = true;
    start(linkedTopic.slice(0, 300), prefs);
    router.replace("/lab");
  }, [linkedTopic, prefs, router, start]);

  useEffect(() => {
    if (run.status !== "done" || run.notice) return;
    router.push(`/gap-explorer?id=${run.savedId}`);
    reset();
  }, [run, router, reset]);

  if (run.status === "running") return <Running run={run} cancel={cancel} />;
  return (
    <>
      {run.status === "error" && (
        <div className="notice mb-12" role="alert">
          <p className="font-medium">The scan of “{run.topic}” stopped.</p>
          <p className="mt-1">{run.error}</p>
          <div className="mt-4 flex gap-3">
            <Btn className="slim" onClick={() => start(run.topic, prefs)}>Try again</Btn>
            <Btn className="slim quiet" onClick={reset}>Dismiss</Btn>
          </div>
        </div>
      )}
      {run.status === "done" && run.notice && (
        <div className="notice mb-12" role="status">
          <p>{run.notice}</p>
          <div className="mt-4"><BtnLink className="slim" href={`/gap-explorer?id=${run.savedId}`}>Open the report</BtnLink></div>
        </div>
      )}
      <div className="split">
        <div>
          <h1 className="title">What are you studying?</h1>
          <p className="muted mt-4 max-w-[22em]">Be specific. “Sleep loss and memory in shift workers” finds more than “sleep”.</p>
        </div>
        <div>
          <TopicForm autoFocus />
          <p className="small muted mt-8">
            Reads up to {prefs.max_papers} papers{prefs.year_from ? ` from ${prefs.year_from} on` : ""}, {prefs.include_preprints ? "including" : "without"} preprints. <Link href="/settings" className="link">Change</Link>
          </p>
          {items && items.length > 0 && (
            <section className="library mt-20">
              <h2 className="label mb-3 !text-[15px]">(Recent)</h2>
              <ul>
                {items.slice(0, 4).map((item) => (
                  <li key={item.id}><Link className="row" href={`/gap-explorer?id=${item.id}`}>
                    <span className="small muted">{formatDate(item.createdAt)}</span><h2>{item.topic}</h2><span className="small muted">{plural(item.gaps.length, "gap")}</span>
                  </Link></li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </>
  );
}

export default function LabPage() {
  return <Shell footer={false}><div className="app wrap"><Suspense><Lab /></Suspense></div></Shell>;
}
