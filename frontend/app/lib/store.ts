import {
  addDoc, collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, where,
} from "firebase/firestore";
import { EXAMPLE_ID, exampleAnalysis } from "./example";
import { db } from "./firebase";
import { normaliseAnalysis } from "./normalise";
import type { Analysis, ChatMessage, Findings } from "./types";

/**
 * Scans live in Firestore for signed-in people and in localStorage for everyone
 * else. Local ids start with "local-", which is how the two are told apart.
 */
const LOCAL_KEY = "hiatus:analyses";
const LOCAL_LIMIT = 30;
export const isLocal = (id: string) => id.startsWith("local-");

function readLocal(): Analysis[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(LOCAL_KEY) ?? "[]");
    return Array.isArray(raw) ? raw.map((r) => normaliseAnalysis(r.id, r)) : [];
  } catch {
    return [];
  }
}

function writeLocal(items: Analysis[]) {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(items.slice(0, LOCAL_LIMIT)));
}

export const listLocal = () => readLocal().sort((a, b) => b.createdAt - a.createdAt);

export async function listAnalyses(uid?: string): Promise<Analysis[]> {
  if (!uid || !db) return listLocal();
  // Sorted here rather than in the query, which would need a composite index.
  const found = await getDocs(query(collection(db, "analyses"), where("userId", "==", uid)));
  return found.docs.map((d) => normaliseAnalysis(d.id, d.data())).sort((a, b) => b.createdAt - a.createdAt);
}

export async function getAnalysis(id: string): Promise<Analysis | null> {
  if (id === EXAMPLE_ID) return exampleAnalysis;
  if (isLocal(id)) return readLocal().find((a) => a.id === id) ?? null;
  if (!db) return null;
  const found = await getDoc(doc(db, "analyses", id));
  return found.exists() ? normaliseAnalysis(found.id, found.data()) : null;
}

function saveLocal(topic: string, findings: Findings, createdAt = Date.now()): string {
  const id = `local-${crypto.randomUUID()}`;
  writeLocal([{ id, topic, createdAt, ...findings }, ...readLocal()]);
  return id;
}

export async function saveAnalysis(topic: string, findings: Findings, uid?: string): Promise<{ id: string; warning?: string }> {
  if (!uid || !db) return { id: saveLocal(topic, findings) };
  try {
    const saved = await addDoc(collection(db, "analyses"), {
      userId: uid, topic, ...findings, status: "complete", createdAt: serverTimestamp(),
    });
    return { id: saved.id };
  } catch (error) {
    // A finished scan is never thrown away because the account could not be reached.
    console.error("Saving to the account failed:", error);
    return { id: saveLocal(topic, findings), warning: "Your account could not be reached, so this scan was saved in this browser only." };
  }
}

export async function deleteAnalysis(id: string, uid?: string) {
  if (isLocal(id)) {
    writeLocal(readLocal().filter((a) => a.id !== id));
    localStorage.removeItem(`hiatus:chat:${id}`);
    return;
  }
  if (!db || !uid) return;
  const chats = await getDocs(chatQuery(id, uid));
  await Promise.all(chats.docs.map((d) => deleteDoc(d.ref)));
  await deleteDoc(doc(db, "analyses", id));
}

export async function deleteEverything(uid?: string) {
  for (const analysis of await listAnalyses(uid)) await deleteAnalysis(analysis.id, uid);
}

/** Copies scans made before signing in to the account, then clears them here. */
export async function moveLocalToAccount(uid: string): Promise<number> {
  if (!db) return 0;
  let moved = 0;
  for (const { id, topic, createdAt, ...findings } of listLocal()) {
    await addDoc(collection(db, "analyses"), { userId: uid, topic, ...findings, status: "complete", createdAt: new Date(createdAt) });
    await deleteAnalysis(id);
    moved += 1;
  }
  return moved;
}

function chatQuery(id: string, uid: string) {
  return query(collection(db!, "chats"), where("analysisId", "==", id), where("userId", "==", uid));
}

export async function loadChat(id: string, uid?: string): Promise<ChatMessage[]> {
  if (isLocal(id) || id === EXAMPLE_ID || !uid || !db) {
    try {
      return JSON.parse(localStorage.getItem(`hiatus:chat:${id}`) ?? "[]");
    } catch {
      return [];
    }
  }
  const found = await getDocs(chatQuery(id, uid));
  return found.empty ? [] : ((found.docs[0].data().messages ?? []) as ChatMessage[]).map(({ role, content }) => ({ role, content }));
}

export async function saveChat(id: string, messages: ChatMessage[], uid?: string) {
  if (isLocal(id) || id === EXAMPLE_ID || !uid || !db) {
    localStorage.setItem(`hiatus:chat:${id}`, JSON.stringify(messages));
    return;
  }
  const found = await getDocs(chatQuery(id, uid));
  const data = { analysisId: id, userId: uid, messages, updatedAt: serverTimestamp() };
  if (found.empty) await addDoc(collection(db, "chats"), data);
  else await setDoc(found.docs[0].ref, data);
}
