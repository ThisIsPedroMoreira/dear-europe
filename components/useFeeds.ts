"use client";
import { useEffect, useRef, useState } from "react";
import type { Kind } from "@/lib/core";
import type { FeedKind } from "@/lib/reference";
type Entry = {
  id: string;
  name: string;
  day: string;
  reviewed: boolean;
  country: string;
};
export type WindowSummary = {
  kind: FeedKind;
  status: "ok" | "stale" | "unavailable";
  items: Entry[];
  checkedAt?: string;
  refreshSeconds: number;
};
const types: FeedKind[] = ["grant", "notice", "output", "commitment", "fund"];
type Data = Partial<Record<Kind, WindowSummary>>;

// No polling while the mission board is offscreen, a tab is hidden or the archive is selected.
export function useFeeds(enabled: boolean) {
  const section = useRef<HTMLElement>(null);
  const [data, setData] = useState<Data>({});
  useEffect(() => {
    if (!enabled || !section.current) return;
    const controller = new AbortController();
    const running = new Set<FeedKind>();
    const attempts = new Map<FeedKind, number>();
    let visible = false;
    async function load(kind: FeedKind) {
      if (running.has(kind) || (attempts.get(kind) || 0) > Date.now()) return;
      running.add(kind);
      try {
        const r = await fetch("/api/updates?kind=" + kind, {
          signal: controller.signal,
        });
        if (!r.ok) throw Error();
        const update: WindowSummary = await r.json();
        if (update.kind !== kind || !Array.isArray(update.items)) throw Error();
        if (controller.signal.aborted) return;
        const delay =
          update.status === "ok" && update.refreshSeconds > 300
            ? 600000
            : 60000;
        attempts.set(kind, Date.now() + delay - 1000);
        setData((prev) => ({ ...prev, [kind]: update }));
      } catch {
        if (!controller.signal.aborted) {
          attempts.set(kind, Date.now() + 59000);
          setData((prev) => ({
            ...prev,
            [kind]: {
              kind,
              status: "unavailable",
              items: [],
              refreshSeconds: 60,
            },
          }));
        }
      } finally {
        running.delete(kind);
      }
    }
    function tick() {
      if (!visible || document.visibilityState === "hidden") return;
      for (const kind of types) void load(kind);
    }
    const watch = new IntersectionObserver((entries) => {
      visible = entries[0].isIntersecting;
      tick();
    });
    watch.observe(section.current);
    const timer = setInterval(tick, 60000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      watch.disconnect();
      clearInterval(timer);
      controller.abort();
      document.removeEventListener("visibilitychange", tick);
    };
  }, [enabled]);
  return { section, data };
}
