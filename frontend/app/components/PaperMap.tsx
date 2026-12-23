"use client";
import { useMemo, useState } from "react";
import type { Analysis } from "@/app/lib/types";

const W = 1000, H = 600, PAD = 60, AXIS = 548;

/**
 * Papers sit on a timeline, questions above them. Every line is a citation the
 * scan recorded: a question to a paper that raises it, or two papers that disagree.
 */
export default function PaperMap({ analysis, onCite }: { analysis: Analysis; onCite: (id: string) => void }) {
  const [focus, setFocus] = useState<string | null>(null);
  const { papers, gaps, ticks } = useMemo(() => {
    const years = analysis.papers.map((p) => p.year).filter((y): y is number => y !== null);
    const min = Math.min(...years, new Date().getFullYear() - 1), max = Math.max(...years, min + 1);
    const placed: { id: string; title: string; x: number; y: number; r: number }[] = [];
    for (const p of [...analysis.papers].sort((a, b) => (a.year ?? min) - (b.year ?? min))) {
      const x = PAD + (((p.year ?? min) - min) / (max - min)) * (W - PAD * 2);
      const r = 13 + Math.min(11, Math.log10((p.citations ?? 0) + 1) * 4);
      let y = 490;
      while (placed.some((q) => Math.hypot(q.x - x, q.y - y) < q.r + r + 5)) y -= 9;
      placed.push({ id: p.id, title: `${p.title} (${p.year ?? "no date"})`, x, y, r });
    }
    const step = Math.max(1, Math.ceil((max - min) / 6));
    return {
      papers: placed,
      gaps: analysis.gaps.map((g, i) => ({ ...g, key: `G${i}`, x: PAD + ((i + 0.5) / analysis.gaps.length) * (W - PAD * 2), y: 64 })),
      ticks: Array.from({ length: Math.floor((max - min) / step) + 1 }, (_, i) => min + i * step).map((year) => ({ year, x: PAD + ((year - min) / (max - min)) * (W - PAD * 2) })),
    };
  }, [analysis]);

  const at = (id: string) => papers.find((p) => p.id === id);
  const related = (id: string) => {
    if (!focus || focus === id) return true;
    const gap = gaps.find((g) => g.key === focus);
    if (gap) return gap.evidence.includes(id);
    return gaps.some((g) => g.key === id && g.evidence.includes(focus))
      || analysis.contradictions.some((c) => (c.paper_a === focus && c.paper_b === id) || (c.paper_b === focus && c.paper_a === id));
  };
  const on = (a: string, b: string) => !focus || focus === a || focus === b;
  const hover = (id: string) => ({ onPointerEnter: () => setFocus(id), onPointerLeave: () => setFocus(null), onFocus: () => setFocus(id), onBlur: () => setFocus(null) });

  if (!papers.length) return <p className="py-10">This scan has no papers to draw.</p>;
  return (
    <div className="pt-6">
      <div className="overflow-x-auto">
        <svg viewBox={`0 0 ${W} ${H}`} className="min-w-[720px] w-full" role="group" aria-label="Map of questions and the papers behind them">
          <line x1={PAD - 30} x2={W - PAD + 30} y1={AXIS} y2={AXIS} stroke="var(--ink)" />
          {ticks.map((t) => <text key={t.year} x={t.x} y={AXIS + 26} textAnchor="middle" fontSize="15" fill="var(--muted)">{t.year}</text>)}
          {gaps.flatMap((g) => g.evidence.map((id) => {
            const p = at(id);
            return p && <path key={g.key + id} d={`M${g.x} ${g.y + 15} C${g.x} ${(g.y + p.y) / 2} ${p.x} ${(g.y + p.y) / 2} ${p.x} ${p.y - p.r}`} fill="none" stroke="var(--ink)" strokeWidth={1.2} opacity={on(g.key, id) ? 0.6 : 0.08} style={{ transition: "opacity .25s" }} />;
          }))}
          {analysis.contradictions.map((c, i) => {
            const a = at(c.paper_a), b = at(c.paper_b);
            return a && b && <path key={i} d={`M${a.x} ${a.y} Q${(a.x + b.x) / 2} ${Math.min(a.y, b.y) - 90} ${b.x} ${b.y}`} fill="none" stroke="var(--rubine)" strokeWidth={2.4} strokeDasharray="7 5" opacity={on(c.paper_a, c.paper_b) ? 1 : 0.1} style={{ transition: "opacity .25s" }} />;
          })}
          {papers.map((p) => (
            <g key={p.id} role="button" tabIndex={0} aria-label={p.title} className="cursor-pointer" opacity={related(p.id) ? 1 : 0.2} style={{ transition: "opacity .25s" }}
              {...hover(p.id)} onClick={() => onCite(p.id)} onKeyDown={(e) => e.key === "Enter" && onCite(p.id)}>
              <title>{p.title}</title>
              <circle cx={p.x} cy={p.y} r={p.r} fill={focus === p.id ? "var(--ink)" : "var(--sheet)"} stroke="var(--ink)" strokeWidth={1.4} />
              <text x={p.x} y={p.y + 4.5} textAnchor="middle" fontSize="12.5" fill={focus === p.id ? "var(--sheet)" : "var(--ink)"}>{p.id.slice(1)}</text>
            </g>
          ))}
          {gaps.map((g, i) => (
            <g key={g.key} tabIndex={0} role="img" aria-label={g.title} opacity={related(g.key) ? 1 : 0.2} style={{ transition: "opacity .25s" }} {...hover(g.key)}>
              <title>{g.title}</title>
              <circle cx={g.x} cy={g.y} r={16} fill="var(--rubine)" />
              <text x={g.x} y={g.y + 5} textAnchor="middle" fontSize="15" fontWeight={600} fill="var(--sheet)">{i + 1}</text>
            </g>
          ))}
        </svg>
      </div>
      <p className="mt-4 min-h-[3em] text-lg" aria-live="polite">
        {focus ? (gaps.find((g) => g.key === focus)?.title ?? at(focus)?.title) : <span className="muted">Point at a question or a paper to follow its links.</span>}
      </p>
      <p className="small muted">Filled dots are questions. Outlined dots are papers by year, larger when cited more. Dashed lines join papers that disagree.</p>
    </div>
  );
}
