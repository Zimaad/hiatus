"use client";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/app/context/AuthContext";
import { listAnalyses } from "@/app/lib/store";
import type { Analysis } from "@/app/lib/types";

export function useAnalyses() {
  const { user, loading } = useAuth();
  const [items, setItems] = useState<Analysis[] | null>(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (loading) return;
    let live = true;
    listAnalyses(user?.uid)
      .then((found) => {
        if (!live) return;
        setItems(found);
        setError("");
      })
      .catch((reason) => {
        console.error("Loading the library failed:", reason);
        if (live) setError("Your scans could not be loaded. Check your connection and try again.");
      });
    return () => {
      live = false;
    };
  }, [user, loading, version]);

  return { items, error, reload: useCallback(() => setVersion((v) => v + 1), []) };
}
