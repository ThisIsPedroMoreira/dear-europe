"use client";
import { useEffect, useRef } from "react";
import { ArrowUpRight, Check, Copy, X } from "lucide-react";
import { useState } from "react";
import type { Lang, Text } from "@/lib/locales";
import type { Country, Kind, Project } from "@/lib/core";
export type Base = { lang: Lang; t: Text };
export type Panel =
  | {
      type:
        | "countries"
        | "language"
        | "guide"
        | "connect"
        | "menu"
        | "sources"
        | "rank"
        | "reviews";
    }
  | {
      type: "mission";
      kind?: Kind;
      cc?: Country;
      id?: string;
      recheck?: boolean;
    }
  | { type: "country"; cc: Country }
  | { type: "project"; p: Project };
export type Show = (panel: Panel) => void;
export type Child = Base & { show: Show };
export function GitHub() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="21"
      height="21"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 .7a11.6 11.6 0 0 0-3.66 22.61c.58.1.8-.25.8-.56l-.02-2.16c-3.23.7-3.91-1.37-3.91-1.37-.53-1.34-1.29-1.7-1.29-1.7-1.05-.72.08-.71.08-.71 1.17.08 1.78 1.2 1.78 1.2 1.04 1.78 2.72 1.27 3.38.98.11-.75.41-1.27.74-1.56-2.58-.3-5.3-1.3-5.3-5.75 0-1.27.45-2.31 1.2-3.12-.12-.3-.52-1.48.11-3.08 0 0 .99-.32 3.2 1.19a11.4 11.4 0 0 1 5.84 0c2.22-1.5 3.19-1.19 3.19-1.19.64 1.6.24 2.78.12 3.08.75.81 1.2 1.85 1.2 3.12 0 4.46-2.73 5.44-5.32 5.73.42.36.79 1.07.79 2.17l-.01 3.17c0 .31.21.67.8.56A11.6 11.6 0 0 0 12 .7Z" />
    </svg>
  );
}
export function Brand() {
  return (
    <a className="brand" href="#home">
      <img src="/icon.svg" width="46" height="46" alt="" />
      Dear Europe
    </a>
  );
}
export function Outside({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <a
      className="external"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
    >
      {children}
      <ArrowUpRight size={16} />
    </a>
  );
}
export function CopyText({
  text,
  label,
  t,
}: {
  text: string;
  label?: string;
  t: Text;
}) {
  const [ok, setOk] = useState(false),
    [fallback, setFallback] = useState(false);
  return (
    <>
      <button
        className="primary"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            setOk(true);
            setTimeout(() => setOk(false), 2400);
          } catch {
            setFallback(true);
          }
        }}
      >
        {ok ? <Check /> : <Copy />}
        {ok ? t.copied : label || t.copy}
      </button>
      {fallback && (
        <textarea
          value={text}
          readOnly
          onFocus={(e) => e.target.select()}
          autoFocus
          aria-label={t.copy}
        />
      )}
    </>
  );
}
export function Modal({
  close,
  back,
  t,
  title,
  children,
}: {
  close: () => void;
  back?: () => void;
  t: Text;
  title: string;
  children: React.ReactNode;
}) {
  const el = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = el.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={el}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === el.current) close();
      }}
    >
      <div className="sheet">
        <div className="modal-nav">
          {back ? (
            <button onClick={back} className="textbtn">
              ← {t.back}
            </button>
          ) : (
            <img src="/icon.svg" alt="" width="34" height="34" />
          )}
          <button onClick={close} className="circle" aria-label={t.close}>
            <X size={20} />
          </button>
        </div>
        <h2>{title}</h2>
        {children}
      </div>
    </dialog>
  );
}
