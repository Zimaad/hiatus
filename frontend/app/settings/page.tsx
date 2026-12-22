"use client";
import { FirebaseError } from "firebase/app";
import { deleteUser, updateProfile } from "firebase/auth";
import { deleteDoc, doc } from "firebase/firestore";
import { useState } from "react";
import { Btn, BtnLink } from "../components/Btn";
import Shell from "../components/Shell";
import { useAuth } from "../context/AuthContext";
import { db } from "../lib/firebase";
import { download, plural } from "../lib/format";
import { savePrefs, usePrefs } from "../lib/prefs";
import { deleteEverything, listAnalyses } from "../lib/store";

const THIS_YEAR = new Date().getFullYear();

export default function SettingsPage() {
  const { user, available, logout } = useAuth();
  const prefs = usePrefs();
  const [name, setName] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [asking, setAsking] = useState<"" | "scans" | "account">("");
  const [busy, setBusy] = useState(false);

  const attempt = async (action: () => Promise<string>) => {
    setBusy(true);
    try {
      setMessage(await action());
    } catch (error) {
      console.error(error);
      setMessage(error instanceof FirebaseError && error.code === "auth/requires-recent-login"
        ? "For safety, sign out and in again, then delete the account."
        : "That did not work. Check your connection and try again.");
    }
    setAsking("");
    setBusy(false);
  };

  const exportAll = () => attempt(async () => {
    const scans = await listAnalyses(user?.uid);
    if (!scans.length) return "There are no scans to export yet.";
    download("hiatus-library.json", JSON.stringify(scans, null, 2), "application/json");
    return `Exported ${plural(scans.length, "scan")}.`;
  });
  const wipe = () => attempt(async () => {
    await deleteEverything(user?.uid);
    return "All scans were deleted.";
  });
  const removeAccount = () => attempt(async () => {
    // Firebase refuses to delete an account after an old sign-in. Check first, so data is not wiped for nothing.
    const signedIn = Date.parse(user!.metadata.lastSignInTime ?? "");
    if (!(Date.now() - signedIn < 4 * 60_000)) throw new FirebaseError("auth/requires-recent-login", "Sign in again");
    await deleteEverything(user!.uid);
    await deleteDoc(doc(db!, "users", user!.uid));
    await deleteUser(user!);
    return "Your account and scans were deleted.";
  });

  return (
    <Shell footer={false}>
      <div className="app wrap max-w-[1080px]">
        <h1 className="title mb-12">Settings</h1>
        <p role="status" className={message ? "notice mb-10" : ""}>{message}</p>

        <section className="set">
          <div><h2>Scans</h2><p className="small muted mt-1">Used from your next scan on. Saved in this browser.</p></div>
          <div className="grid gap-6">
            <div>
              <label htmlFor="papers">Papers to read</label>
              <select id="papers" className="field" value={prefs.max_papers} onChange={(e) => savePrefs({ ...prefs, max_papers: Number(e.target.value) })}>
                <option value={8}>8, quickest</option><option value={16}>16</option><option value={24}>24, widest</option>
              </select>
            </div>
            <div>
              <label htmlFor="year">Published</label>
              <select id="year" className="field" value={prefs.year_from ?? ""} onChange={(e) => savePrefs({ ...prefs, year_from: e.target.value ? Number(e.target.value) : null })}>
                <option value="">Any year</option>
                {[2, 5, 10, 20].map((n) => <option key={n} value={THIS_YEAR - n}>Since {THIS_YEAR - n}</option>)}
              </select>
            </div>
            <label className="check"><input type="checkbox" checked={prefs.include_preprints} onChange={(e) => savePrefs({ ...prefs, include_preprints: e.target.checked })} /><span>Include preprints<span className="small muted block">Papers from arXiv and similar that have not been peer reviewed.</span></span></label>
          </div>
        </section>

        <section className="set">
          <div><h2>Account</h2>{user && <p className="small muted mt-1">{user.email}</p>}</div>
          {user ? (
            <div className="grid gap-6">
              <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); void attempt(async () => { await updateProfile(user, { displayName: (name ?? "").trim() }); return "Name saved."; }); }}>
                <div className="flex-1"><label htmlFor="name">Name</label><input id="name" className="field" maxLength={80} value={name ?? user.displayName ?? ""} onChange={(e) => setName(e.target.value)} /></div>
                <Btn type="submit" disabled={busy || name === null}>Save name</Btn>
              </form>
              <div><Btn className="quiet" onClick={() => logout().catch(() => setMessage("Signing out failed. Try again."))}>Sign out</Btn></div>
            </div>
          ) : <div><p className="mb-5">{available ? "You are not signed in. Scans are saved in this browser." : "Accounts are not set up on this copy. Scans are saved in this browser."}</p>{available && <BtnLink href="/login?from=/settings">Sign in</BtnLink>}</div>}
        </section>

        <section className="set">
          <div><h2>Your data</h2><p className="small muted mt-1">Deleting cannot be undone.</p></div>
          <div className="flex flex-wrap items-center gap-3">
            <Btn className="quiet" disabled={busy} onClick={exportAll}>Export all scans</Btn>
            {asking !== "scans" ? <Btn className="quiet" disabled={busy} onClick={() => setAsking("scans")}>Delete all scans</Btn>
              : <><Btn className="danger" disabled={busy} onClick={wipe}>Yes, delete all scans</Btn><Btn className="quiet" onClick={() => setAsking("")}>Keep them</Btn></>}
            {user && (asking !== "account" ? <Btn className="quiet" disabled={busy} onClick={() => setAsking("account")}>Delete account</Btn>
              : <><Btn className="danger" disabled={busy} onClick={removeAccount}>Yes, delete account and scans</Btn><Btn className="quiet" onClick={() => setAsking("")}>Keep it</Btn></>)}
          </div>
        </section>
      </div>
    </Shell>
  );
}
