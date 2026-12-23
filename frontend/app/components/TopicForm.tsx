"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useRun } from "@/app/context/RunContext";
import { usePrefs } from "@/app/lib/prefs";
import { Btn } from "./Btn";

const EXAMPLES = ["microplastics and gut health", "sleep loss and memory", "long-context retrieval in language models"];

export default function TopicForm({ autoFocus = false }: { autoFocus?: boolean }) {
  const [topic, setTopic] = useState("");
  const [error, setError] = useState("");
  const { run, start } = useRun();
  const prefs = usePrefs();
  const router = useRouter();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const clean = topic.trim().replace(/\s+/g, " ");
    if (clean.length < 3) return setError("Enter a topic of at least 3 characters.");
    if (run.status === "running") return setError(`A scan of “${run.topic}” is still running.`);
    start(clean, prefs);
    router.push("/lab");
  };

  return (
    <div>
      <form onSubmit={submit} className="topic-form">
        <label htmlFor="topic" className="sr">Research topic</label>
        <input
          id="topic" className="field" value={topic} maxLength={300} autoFocus={autoFocus} autoComplete="off"
          placeholder="Your research topic" aria-describedby={error ? "topic-error" : undefined} aria-invalid={error !== ""}
          onChange={(e) => { setTopic(e.target.value); setError(""); }}
        />
        <Btn type="submit">Find gaps</Btn>
      </form>
      {error && <p id="topic-error" role="alert" className="mt-3 text-[var(--rubine)]">{error}</p>}
      <div className="try">
        <span className="muted py-1.5">Try</span>
        {EXAMPLES.map((example) => (
          <button key={example} type="button" className="link" onClick={() => { setTopic(example); setError(""); }}>{example}</button>
        ))}
      </div>
    </div>
  );
}
