"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "./AuthContext";
import { scan } from "@/app/lib/api";
import { STAGE_COPY } from "@/app/lib/stages";
import { saveAnalysis } from "@/app/lib/store";
import { emptyFindings, type Findings, type ScanOptions } from "@/app/lib/types";

export { STAGE_COPY as STAGES };

export interface Run {
  status: "idle" | "running" | "done" | "error";
  topic: string;
  stage: number;
  connected: boolean;
  read: { done: number; total: number };
  findings: Findings;
  error: string;
  notice: string;
  savedId: string;
}

const idle: Run = {
  status: "idle", topic: "", stage: 0, connected: false, read: { done: 0, total: 0 },
  findings: emptyFindings, error: "", notice: "", savedId: "",
};

interface RunValue {
  run: Run;
  start: (topic: string, options: ScanOptions) => void;
  cancel: () => void;
  reset: () => void;
}

const RunContext = createContext<RunValue | null>(null);

/** Lives above the pages, so a scan keeps going while you look at something else. */
export function RunProvider({ children }: { children: React.ReactNode }) {
  const [run, setRun] = useState<Run>(idle);
  const { user } = useAuth();
  const controller = useRef<AbortController | null>(null);
  const uid = useRef<string | undefined>(undefined);

  useEffect(() => {
    uid.current = user?.uid;
  }, [user]);

  const start = useCallback(async (topic: string, options: ScanOptions) => {
    if (controller.current) return;
    const current = new AbortController();
    controller.current = current;
    setRun({ ...idle, status: "running", topic });
    let findings = emptyFindings;
    try {
      for await (const event of scan(topic, options, current.signal)) {
        if (event.type === "start") setRun((r) => ({ ...r, connected: true }));
        else if (event.type === "progress") setRun((r) => ({ ...r, read: { done: event.done, total: event.total } }));
        else if (event.type === "error") throw new Error(event.message);
        else if (event.type === "stage") {
          findings = { ...findings, ...event.update };
          const next = STAGE_COPY.findIndex((s) => s.key === event.stage) + 1;
          const snapshot = findings;
          setRun((r) => ({ ...r, stage: next, findings: snapshot }));
        }
      }
      const saved = await saveAnalysis(topic, findings, uid.current);
      setRun((r) => ({ ...r, status: "done", savedId: saved.id, notice: saved.warning ?? "" }));
    } catch (error) {
      if (current.signal.aborted) setRun(idle);
      else setRun((r) => ({ ...r, status: "error", error: error instanceof Error ? error.message : "The scan failed." }));
    } finally {
      controller.current = null;
    }
  }, []);

  const cancel = useCallback(() => controller.current?.abort(), []);
  const reset = useCallback(() => {
    if (!controller.current) setRun(idle);
  }, []);

  const value = useMemo(() => ({ run, start, cancel, reset }), [run, start, cancel, reset]);
  return <RunContext.Provider value={value}>{children}</RunContext.Provider>;
}

export function useRun(): RunValue {
  const value = useContext(RunContext);
  if (!value) throw new Error("useRun must be used inside RunProvider");
  return value;
}
