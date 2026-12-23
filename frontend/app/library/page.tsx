"use client";
import Link from "next/link";
import { useState } from "react";
import { Btn, BtnLink } from "../components/Btn";
import Shell from "../components/Shell";
import { useAuth } from "../context/AuthContext";
import { useAnalyses } from "../hooks/useAnalyses";
import { formatDate, plural } from "../lib/format";
import { deleteAnalysis, listLocal, moveLocalToAccount } from "../lib/store";

export default function LibraryPage() {
  const { user, available, loading } = useAuth();
  const { items, error, reload } = useAnalyses();
  const [search, setSearch] = useState("");
  const [asking, setAsking] = useState("");
  const [message, setMessage] = useState("");

  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = (items ?? []).filter((a) => {
    const text = [a.topic, ...a.gaps.map((g) => g.title), ...a.papers.map((p) => p.title)].join(" ").toLowerCase();
    return words.every((w) => text.includes(w));
  });
  // Safe to read here: `items` is only set in the browser.
  const waiting = user && items ? listLocal().length : 0;

  const remove = async (id: string) => {
    try {
      await deleteAnalysis(id, user?.uid);
      setMessage("Scan deleted.");
      reload();
    } catch {
      setMessage("That scan could not be deleted. Try again.");
    }
    setAsking("");
  };
  const move = async () => {
    try {
      setMessage(`${plural(await moveLocalToAccount(user!.uid), "scan")} moved to your account.`);
    } catch {
      setMessage("Some scans could not be moved. They are still in this browser.");
    }
    reload();
  };

  return (
    <Shell footer={false}>
      <div className="app wrap library">
        <div className="mb-12 flex flex-wrap items-end justify-between gap-6">
          <h1 className="title">Library</h1>
          {items && items.length > 0 && (
            <div className="w-full sm:w-80">
              <label htmlFor="search" className="sr">Search scans</label>
              <input id="search" type="search" className="field" placeholder="Search topics, gaps and papers" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
          )}
        </div>
        {!user && !loading && available && items && items.length > 0 && <p className="notice mb-8">These scans are saved in this browser only. <Link href="/login?from=/library" className="link">Sign in</Link> to keep them in your account.</p>}
        {waiting > 0 && <div className="notice mb-8 flex flex-wrap items-center justify-between gap-4"><p>{plural(waiting, "scan")} in this browser {waiting === 1 ? "is" : "are"} not in your account yet.</p><Btn className="slim" onClick={move}>Move to account</Btn></div>}
        <p role="status" className={message ? "mb-6" : ""}>{message}</p>
        {error ? <div className="notice" role="alert"><p>{error}</p><div className="mt-4"><Btn className="slim" onClick={reload}>Try again</Btn></div></div>
          : !items ? <p className="muted">Loading your scans…</p>
          : items.length === 0 ? (
            <div className="max-w-[34em]"><p className="mb-8 text-xl">Finished scans are kept here, so you can come back to a topic or compare two.</p><div className="flex flex-wrap gap-3"><BtnLink href="/lab">Start a scan</BtnLink><BtnLink href="/gap-explorer?id=example" className="quiet">See an example</BtnLink></div></div>
          ) : shown.length === 0 ? <p>Nothing matches “{search}”.</p> : (
            <ul>
              {shown.map((a) => (
                <li key={a.id}>
                  <Link className="row" href={`/gap-explorer?id=${a.id}`}>
                    <span className="small muted">{formatDate(a.createdAt)}</span>
                    <h2>{a.topic}</h2>
                    <span className="small muted">{plural(a.gaps.length, "gap")}, {plural(a.papers.length, "paper")}</span>
                  </Link>
                  {asking === a.id
                    ? <span className="flex gap-2"><Btn className="slim" onClick={() => remove(a.id)}>Delete</Btn><Btn className="slim quiet" onClick={() => setAsking("")}>Keep</Btn></span>
                    : <button type="button" className="link small muted py-3" aria-label={`Delete the scan “${a.topic}”`} onClick={() => setAsking(a.id)}>Delete</button>}
                </li>
              ))}
            </ul>
          )}
      </div>
    </Shell>
  );
}
