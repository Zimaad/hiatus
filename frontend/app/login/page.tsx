"use client";
import { FirebaseError } from "firebase/app";
import { createUserWithEmailAndPassword, sendPasswordResetEmail, signInWithEmailAndPassword } from "firebase/auth";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { Btn, BtnLink } from "../components/Btn";
import Shell from "../components/Shell";
import { useAuth } from "../context/AuthContext";
import { auth, db } from "../lib/firebase";

const ERRORS: Record<string, string> = {
  "auth/invalid-credential": "That email and password do not match an account.",
  "auth/user-not-found": "That email and password do not match an account.",
  "auth/wrong-password": "That email and password do not match an account.",
  "auth/invalid-email": "Enter a valid email address.",
  "auth/email-already-in-use": "An account with this email exists already. Sign in instead.",
  "auth/weak-password": "Use a password of at least 6 characters.",
  "auth/too-many-requests": "Too many attempts. Wait a few minutes and try again.",
  "auth/network-request-failed": "The connection failed. Check your network and try again.",
  "auth/popup-blocked": "Your browser blocked the Google window. Allow pop-ups and try again.",
  "auth/unauthorized-domain": "Google sign-in is not enabled for this address.",
};
const explain = (error: unknown) => (error instanceof FirebaseError && ERRORS[error.code]) || "Sign-in failed. Try again.";
const cancelled = (error: unknown) => error instanceof FirebaseError && ["auth/popup-closed-by-user", "auth/cancelled-popup-request"].includes(error.code);

function LoginForm() {
  const from = useSearchParams().get("from") ?? "";
  // Only paths on this site, so a crafted link cannot send people elsewhere.
  const target = /^\/[a-z]/i.test(from) ? from : "/lab";
  const { user, available, signInWithGoogle } = useAuth();
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (user) router.replace(target);
  }, [user, router, target]);

  const attempt = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
    } catch (reason) {
      if (!cancelled(reason)) setError(explain(reason));
    }
    setBusy(false);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void attempt(async () => {
      if (!creating) return signInWithEmailAndPassword(auth!, email, password);
      const { user: created } = await createUserWithEmailAndPassword(auth!, email, password);
      // The account works without this record, so a failure here must not look like a failed sign-up.
      await setDoc(doc(db!, "users", created.uid), { email: created.email, createdAt: serverTimestamp(), role: "researcher" }).catch(console.error);
    });
  };
  const forgot = () => {
    if (!email) return setError("Enter your email first, then choose “Forgot password”.");
    void attempt(async () => {
      await sendPasswordResetEmail(auth!, email);
      setNotice(`If ${email} has an account, a reset link is on its way.`);
    });
  };

  if (!available) return <div><p className="mb-8">Accounts are not set up on this copy of Hiatus. You can still run scans, and they are saved in this browser.</p><BtnLink href="/lab">Start a scan</BtnLink></div>;
  return (
    <div className="max-w-[440px]">
      <Btn className="quiet w-full" disabled={busy} onClick={() => attempt(signInWithGoogle)}>Continue with Google</Btn>
      <p className="label my-6">or use your email</p>
      <form onSubmit={submit} className="grid gap-5">
        <div><label htmlFor="email" className="mb-1.5 block">Email</label><input id="email" className="field" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div>
          <div className="mb-1.5 flex justify-between"><label htmlFor="password">Password</label>{!creating && <button type="button" className="link small" onClick={forgot}>Forgot password</button>}</div>
          <input id="password" className="field" type="password" required minLength={6} autoComplete={creating ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {error && <p role="alert" className="text-[var(--rubine)]">{error}</p>}
        {notice && <p role="status">{notice}</p>}
        <Btn type="submit" disabled={busy}>{busy ? "One moment…" : creating ? "Create account" : "Sign in"}</Btn>
      </form>
      <p className="mt-6">{creating ? "Have an account?" : "New here?"} <button type="button" className="link" onClick={() => { setCreating(!creating); setError(""); }}>{creating ? "Sign in" : "Create an account"}</button></p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Shell footer={false}>
      <div className="app wrap split">
        <div><h1 className="title">Keep your scans.</h1><p className="muted mt-4 max-w-[22em]">An account saves your library across devices. You do not need one to run a scan.</p></div>
        <Suspense><LoginForm /></Suspense>
      </div>
    </Shell>
  );
}
