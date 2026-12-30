"use client";
import { useEffect, useState, useRef } from "react";
import {
  ArrowRight,
  RefreshCw,
  Download,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import {
  origin,
  repo,
  region,
  type Mission,
  type Kind,
  type Country,
} from "@/lib/core";
import { CopyText, Outside, type Child } from "./Shared";

export function Guide({ t, lang, show }: Child) {
  return (
    <>
      <video
        className="film"
        aria-label={t.how}
        controls
        playsInline
        autoPlay
        muted
        preload="metadata"
        poster="/film-poster.jpg"
        src="/how-it-works.mp4"
      >
        <track
          kind="captions"
          src={"/captions/" + lang + ".vtt"}
          srcLang={lang}
          label={lang.toUpperCase()}
          default={lang !== "en"}
        />
      </video>
      <ol className="steps">
        {[t.copySetup + " · " + t.guide1, t.guide2, t.guide3].map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ol>
      <button className="primary" onClick={() => show({ type: "connect" })}>
        {t.connect}
        <ArrowRight />
      </button>
      <p className="hint">{t.limitations}</p>
    </>
  );
}

export function Connect({ t }: Child) {
  const text = t.invitation.replace("@", origin + "/connect");
  const endpoint = origin + "/mcp";
  const addresses = "MCP " + endpoint + "\nGitHub " + repo;
  const setup = text + "\n" + addresses;
  return (
    <>
      <p className="setup-lead">{t.guide1}</p>
      <div className="invitation">
        <p>
          {text}
          <small className="setup-links">{"\n" + addresses}</small>
        </p>
        <CopyText t={t} text={setup} label={t.copySetup} />
      </div>
      <p>
        {t.guide2} {t.guide3}
      </p>
      <p className="hint">
        {t.assistantOnly} {t.limitations}
      </p>
      <details>
        <summary>{t.links} · MCP</summary>
        <p>{t.connectText}</p>
        <code>{endpoint}</code>
        <div className="record">
          <Outside href={repo + "/blob/main/docs/assistants.md"}>
            {t.connect}
          </Outside>
          <Outside href={origin + "/connect"}>{t.links}</Outside>
          <Outside href={repo + "/blob/main/docs/privacy.md"}>
            {t.privacy}
          </Outside>
        </div>
        <div className="record">
          <b>{t.download}</b>
          {(
            [
              ["openai", "ChatGPT / Codex"],
              ["claude", "Claude Code"],
              ["gemini", "Gemini CLI"],
              ["investigate", "investigate · SKILL.md"],
              ["countercheck", "countercheck · SKILL.md"],
            ] as const
          ).map(([file, label]) => (
            <a
              key={file}
              className="external"
              download
              href={"/downloads/" + file + ".zip"}
            >
              {label}
              <Download size={16} />
            </a>
          ))}
        </div>
      </details>
      <details>
        <summary>{t.recurring}</summary>
        <p>{t.schedule}</p>
        <Outside
          href={
            repo +
            "/blob/main/docs/assistants.md#optional-recurring-contribution"
          }
        >
          {t.links}
        </Outside>
      </details>
      <details>
        <summary>{t.privacy}</summary>
        <p>{t.private}</p>
        <Outside href={repo + "/blob/main/docs/privacy.md"}>
          {t.privacy}
        </Outside>
      </details>
    </>
  );
}

type Input = Child & {
  id?: string;
  kind?: Kind;
  cc?: Country;
  recheck?: boolean;
  records?: string[];
  resume?: string;
  onSetup: (record: string) => void;
};
export function MissionPanel({
  t,
  lang,
  id,
  kind = "grant",
  cc,
  recheck,
  records,
  resume,
  onSetup,
}: Input) {
  const [m, setMission] = useState<Mission>(),
    [error, setError] = useState(false),
    [reload, setReload] = useState(0),
    [position, setPosition] = useState(() =>
      records && resume ? Math.max(0, records.indexOf(resume)) : 0,
    );
  const last = useRef<string | undefined>(undefined);
  const selected =
    id ?? records?.[position] ?? (reload === 0 ? resume : undefined);
  useEffect(() => {
    const q = new URLSearchParams({ lang, kind });
    if (cc) q.set("country", cc);
    if (selected) q.set("id", selected);
    else if (last.current) q.set("exclude", last.current);
    if (recheck) q.set("recheck", "true");
    const controller = new AbortController();
    setMission(undefined);
    setError(false);
    fetch("/api/mission?" + q, { signal: controller.signal, cache: "no-store" })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((v) => {
        if (!controller.signal.aborted) {
          last.current = v.id;
          setMission(v);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [selected, kind, cc, lang, reload, recheck]);
  const controls = (
    <div className="mission-head">
      <small>{m && (m.country ? region(m.country, lang) : "EU")}</small>
      {records && records.length > 1 ? (
        <div className="record-pager">
          <button
            className="circle"
            aria-label={t.prev}
            disabled={position === 0}
            onClick={() => setPosition(position - 1)}
          >
            <ChevronLeft />
          </button>
          <span aria-live="polite">
            {position + 1} / {records.length}
          </span>
          <button
            className="circle"
            aria-label={t.next}
            disabled={position === records.length - 1}
            onClick={() => setPosition(position + 1)}
          >
            <ChevronRight />
          </button>
        </div>
      ) : (
        !id &&
        !records &&
        m && (
          <button className="textbtn" onClick={() => setReload(reload + 1)}>
            <RefreshCw size={15} />
            {t.another}
          </button>
        )
      )}
    </div>
  );
  if (!m || (selected && selected !== m.id))
    return (
      <>
        {controls}
        {error ? (
          <button className="choice" onClick={() => setReload(reload + 1)}>
            {t.error} {t.retry}
            <RefreshCw />
          </button>
        ) : (
          <p role="status">{t.loading}</p>
        )}
      </>
    );
  const task = {
    grant: t.qGrant,
    output: t.qOutput,
    commitment: t.qCommitment,
    audit: t.qAudit,
    notice: t.qNotice,
    fund: t.qFund,
  }[m.kind];
  return (
    <>
      {controls}
      <h3 aria-live="polite">{m.name}</h3>
      <p className="hint">{m.title}</p>
      <p>{task}</p>
      {m.kind === "commitment" && (
        <p>
          {t.budget} · {m.locator.split(" ").at(-1)}
        </p>
      )}
      <div className="record">
        <Outside href={m.source}>{t.view}</Outside>
        {m.more.map((url, i) => (
          <Outside key={url} href={url}>
            {m.kind === "notice"
              ? ["HTML", "PDF", "XML"][i]
              : t.source + " " + (i + 2)}
          </Outside>
        ))}
      </div>
      <button className="primary" onClick={() => onSetup(m.id)}>
        {t.connect}
        <ArrowRight />
      </button>
      <p className="hint">{t.assistantOnly}</p>
      <div className="assignment">
        <p>{t.connected}</p>
        <strong dir="ltr">{m.id}</strong>
      </div>
    </>
  );
}
