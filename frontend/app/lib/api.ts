import type { Analysis, ChatMessage, Findings, ScanOptions } from "./types";

const API = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "");

export type StageKey = "search" | "reader" | "analyst" | "synthesizer" | "checker";
export type ScanEvent =
  | { type: "start" }
  | { type: "progress"; done: number; total: number; claims: number }
  | { type: "stage"; stage: StageKey; update: Partial<Findings> }
  | { type: "done" }
  | { type: "error"; message: string };

async function errorMessage(response: Response): Promise<string> {
  const body = await response.json().catch(() => null);
  if (typeof body?.detail === "string") return body.detail;
  if (response.status === 422) return "That topic is too short or too long. Use between 3 and 300 characters.";
  return `The server returned an error (${response.status}).`;
}

async function post(path: string, body: unknown, signal?: AbortSignal): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(`${API}${path}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error("Hiatus could not reach its server. Check your connection and try again.");
  }
  if (!response.ok) throw new Error(await errorMessage(response));
  return response;
}

function parseEvent(block: string): ScanEvent | null {
  const name = /^event: (.*)$/m.exec(block)?.[1];
  const data = /^data: (.*)$/m.exec(block)?.[1];
  if (!name || !data) return null;
  const { stage, ...rest } = JSON.parse(data);
  if (name === "stage") return { type: "stage", stage, update: rest };
  return { type: name, ...rest } as ScanEvent;
}

/** Runs a scan and yields each stage as the server finishes it. */
export async function* scan(topic: string, options: ScanOptions, signal: AbortSignal): AsyncGenerator<ScanEvent> {
  const response = await post("/analyze/stream", { topic, ...options }, signal);
  if (!response.body) throw new Error("This browser cannot read live results.");
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  let finished = false;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    const blocks = buffer.split("\n\n");
    buffer = blocks.pop() ?? "";
    for (const block of blocks) {
      const event = parseEvent(block);
      if (!event) continue;
      finished ||= event.type === "done" || event.type === "error";
      yield event;
    }
  }
  if (!finished) throw new Error("The connection dropped before the scan finished. Try again.");
}

export async function ask(analysis: Analysis, history: ChatMessage[], message: string, signal?: AbortSignal): Promise<string> {
  const response = await post("/chat", {
    message,
    topic: analysis.topic,
    history: history.slice(-6).map((m) => ({ role: m.role, content: m.content.slice(0, 6000) })),
    papers: analysis.papers.slice(0, 30).map(({ id, title, year }) => ({ id, title, year })),
    claims: analysis.claims.slice(0, 120).map(({ paper, claim }) => ({ paper, claim })),
    gaps: analysis.gaps.slice(0, 10).map(({ title, description, evidence }) => ({ title, description, evidence })),
    contradictions: analysis.contradictions.slice(0, 10),
  }, signal);
  return (await response.json()).response;
}
