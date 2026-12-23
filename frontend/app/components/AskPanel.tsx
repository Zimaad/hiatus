"use client";
import { Fragment, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ask } from "@/app/lib/api";
import { loadChat, saveChat } from "@/app/lib/store";
import type { Analysis, ChatMessage } from "@/app/lib/types";
import { Btn } from "./Btn";

/** Renders the small amount of Markdown the model uses, with [P3] as a button. */
function rich(text: string, known: Set<string>, onCite: (id: string) => void): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\[P\d+(?:\s*,\s*P\d+)*\])/g).map((part, i) => {
    if (part.startsWith("**") && part.length > 4) return <strong key={i}>{rich(part.slice(2, -2), known, onCite)}</strong>;
    const ids = /^\[P\d/.test(part) ? part.match(/P\d+/g) : null;
    if (!ids) return <Fragment key={i}>{part}</Fragment>;
    return ids.map((id) => known.has(id) && <button key={`${i}${id}`} type="button" className="cite mx-0.5" onClick={() => onCite(id)}>{id}</button>);
  });
}

function Answer({ text, known, onCite }: { text: string; known: Set<string>; onCite: (id: string) => void }) {
  const bullet = /^\s*(?:[-*•–]|\d+[.)])\s+/;
  const blocks: { list: boolean; lines: string[] }[] = [];
  let open = false;
  for (const line of text.split("\n")) {
    if (!line.trim()) {
      open = false;
      continue;
    }
    const list = bullet.test(line);
    const last = blocks[blocks.length - 1];
    if (last && last.list === list && (open || list)) last.lines.push(line.replace(bullet, ""));
    else blocks.push({ list, lines: [line.replace(bullet, "").replace(/^#+\s*/, "")] });
    open = true;
  }
  return (
    <div className="answer">
      {blocks.map((block, i) => (block.list
        ? <ul key={i} className="grid gap-1.5">{block.lines.map((line, j) => <li key={j}>{rich(line, known, onCite)}</li>)}</ul>
        : <p key={i}>{rich(block.lines.join(" "), known, onCite)}</p>))}
    </div>
  );
}

const STARTERS = ["Which gap would suit a master’s project?", "Which papers should I read first, and why?", "What do these papers agree on?"];

export default function AskPanel({ analysis, uid, pending, onCite }: {
  analysis: Analysis; uid?: string; pending: { text: string; key: number } | null; onCite: (id: string) => void;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const log = useRef<HTMLDivElement>(null);
  const handled = useRef(0);
  const known = new Set(analysis.papers.map((p) => p.id));

  useEffect(() => {
    let live = true;
    loadChat(analysis.id, uid).then((saved) => live && setMessages(saved)).catch(() => live && setError("Earlier questions could not be loaded."));
    return () => {
      live = false;
    };
  }, [analysis.id, uid]);

  useEffect(() => {
    // Bring the latest question to the top, so a long answer is read from its start.
    const box = log.current;
    const asked = box?.querySelectorAll<HTMLElement>(".you");
    if (box && asked?.length) box.scrollTo({ top: asked[asked.length - 1].offsetTop - box.offsetTop - 16, behavior: "smooth" });
  }, [messages, busy]);

  const send = async (question: string) => {
    const text = question.trim();
    if (!text || busy) return;
    const next: ChatMessage[] = [...messages, { role: "user", content: text }];
    setMessages(next);
    setInput("");
    setError("");
    setBusy(true);
    try {
      const reply: ChatMessage = { role: "assistant", content: await ask(analysis, messages, text) };
      setMessages([...next, reply]);
      saveChat(analysis.id, [...next, reply], uid).catch(() => setError("This answer could not be saved."));
    } catch (reason) {
      // Put the question back so it can be sent again.
      setMessages(messages);
      setInput(text);
      setError(reason instanceof Error ? reason.message : "The question could not be sent.");
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!pending || pending.key === handled.current) return;
    handled.current = pending.key;
    void send(pending.text);
    log.current?.closest(".ask")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    // `send` changes on every render; only a new pending question should trigger this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending]);

  return (
    <aside className="ask" aria-label="Ask about this scan">
      <div ref={log} className="ask-log" role="log" aria-live="polite">
        {messages.length === 0 && !busy && (
          <div>
            <p className="text-xl font-medium">Ask about this scan</p>
            <p className="small muted mt-1">Answers use only the {analysis.papers.length} papers found here.</p>
            <ul className="mt-6 grid gap-1">
              {STARTERS.map((s) => <li key={s}><button type="button" className="link py-1.5 text-left" onClick={() => send(s)}>{s}</button></li>)}
            </ul>
          </div>
        )}
        {messages.map((m, i) => (m.role === "user" ? <p key={i} className="you">{m.content}</p> : <Answer key={i} text={m.content} known={known} onCite={onCite} />))}
        {busy && <p className="muted">Reading the claims…</p>}
      </div>
      {error && <p role="alert" className="small border-t border-[var(--line)] px-4 py-3 text-[var(--rubine)]">{error}</p>}
      <form onSubmit={(e: FormEvent) => { e.preventDefault(); void send(input); }}>
        <label htmlFor="question" className="sr">Your question</label>
        <input id="question" className="field" value={input} maxLength={2000} onChange={(e) => setInput(e.target.value)} placeholder="Ask a question" autoComplete="off" />
        <Btn type="submit" disabled={busy || !input.trim()}>Ask</Btn>
      </form>
    </aside>
  );
}
