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
  nextCheckAt?: string;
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
    let timer: ReturnType<typeof setTimeout>;
    function schedule() {
      clearTimeout(timer);
      if (!visible || document.hidden || controller.signal.aborted) return;
      const soonest = Math.min(
        ...types
          .filter((kind) => !running.has(kind))
          .map((kind) => attempts.get(kind) || 0),
      );
      if (Number.isFinite(soonest))
        timer = setTimeout(tick, Math.max(100, soonest - Date.now()));
    }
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
        // Prefer the response clock to a visitor's potentially inaccurate device clock.
        const served = Date.parse(r.headers.get("date") || "") || Date.now();
        const age = Math.max(0, Number(r.headers.get("age")) || 0) * 1000;
        const remaining = Date.parse(update.nextCheckAt || "") - served - age;
        const delay =
          update.status === "ok" && Number.isFinite(remaining)
            ? Math.max(
                15000,
                Math.min(update.refreshSeconds * 1000, remaining) + 2000,
              )
            : 60000;
        attempts.set(kind, Date.now() + delay);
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
        schedule();
      }
    }
    function tick() {
      clearTimeout(timer);
      if (!visible || document.hidden || controller.signal.aborted) return;
      for (const kind of types) void load(kind);
      schedule();
    }
    const watch = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        visible = entry.isIntersecting && entry.intersectionRatio >= 0.02;
        tick();
      },
      { threshold: 0.02 },
    );
    watch.observe(section.current);
    document.addEventListener("visibilitychange", tick);
    return () => {
      watch.disconnect();
      clearTimeout(timer);
      controller.abort();
      document.removeEventListener("visibilitychange", tick);
    };
  }, [enabled]);
  return { section, data };
}
