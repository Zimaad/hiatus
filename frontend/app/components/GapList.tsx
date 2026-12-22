"use client";
import { useState } from "react";
import { safeUrl, statusLabel, typeLabel } from "@/app/lib/format";
import type { Gap } from "@/app/lib/types";
import { BtnLink, Btn } from "./Btn";

export default function GapList({ gaps, onCite, onAsk, href }: {
  gaps: Gap[]; onCite?: (id: string) => void; onAsk?: (question: string) => void; href?: string;
}) {
  const [open, setOpen] = useState(0);
  return (
    <div className="ledger">
      {gaps.map((gap, i) => (
        <article key={gap.title} className="gap" data-open={open === i}>
          <button type="button" className="gap-head" aria-expanded={open === i} onClick={() => setOpen(open === i ? -1 : i)}>
            <span className="n muted">{i + 1}</span>
            <h3>{gap.title}</h3>
            <span className="status" data-s={gap.status}>{statusLabel[gap.status]}</span>
          </button>
          <div className="gap-body"><div><div className="gap-inner">
            <p className="max-w-[44em]">{gap.description}</p>
            <dl>
              {gap.status_reason && <><dt>What the check found</dt><dd>{gap.status_reason}</dd></>}
              {gap.closest.length > 0 && (
                <><dt>Closest work</dt><dd><ul className="grid gap-1.5">
                  {gap.closest.map((paper) => (
                    <li key={paper.title}><a className="link lit" href={safeUrl(paper.url)} target="_blank" rel="noreferrer">{paper.title}</a>{paper.year && <span className="muted"> {paper.year}</span>}</li>
                  ))}
                </ul></dd></>
              )}
              {gap.why_it_matters && <><dt>Why it matters</dt><dd>{gap.why_it_matters}</dd></>}
              {gap.suggested_approach && <><dt>A first study</dt><dd>{gap.suggested_approach}</dd></>}
              {gap.evidence.length > 0 && (
                <><dt>Raised by</dt><dd className="flex flex-wrap gap-1.5">
                  {gap.evidence.map((id) => onCite
                    ? <button key={id} type="button" className="cite" onClick={() => onCite(id)}>{id}</button>
                    : <span key={id} className="cite">{id}</span>)}
                </dd></>
              )}
              <dt>Kind</dt><dd>{typeLabel[gap.type] ?? gap.type}, {gap.confidence} confidence</dd>
            </dl>
            {onAsk && <div><Btn className="quiet slim" onClick={() => onAsk(`How strong is the evidence for the gap “${gap.title}”, and what would weaken it?`)}>Question this gap</Btn></div>}
            {href && <div><BtnLink href={href} className="quiet slim">Open the full report</BtnLink></div>}
          </div></div></div>
        </article>
      ))}
    </div>
  );
}
