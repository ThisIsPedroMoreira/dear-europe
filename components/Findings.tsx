"use client";
import { useState } from "react";
import { ArrowRight, ArrowUpRight, Download, ChevronDown } from "lucide-react";
import {
  repo,
  catalog,
  asNumber,
  auditURL,
  sources,
  benchmarks,
  current,
  models,
  published,
  revision,
} from "@/lib/core";
import { Outside, type Child } from "./Shared";
export function Findings({ t, lang, show }: Child) {
  const [idx, setIdx] = useState(0),
    [choice, setChoice] = useState<number>();
  const a = catalog.audits[idx];
  const fmt = (n: number) => asNumber(n, lang);
  return (
    <section className="wrap section" id="evidence">
      <div className="section-head">
        <h2>{t.report}</h2>
        <button className="line-link" onClick={() => show({ type: "reviews" })}>
          {t.reviewed} ({current.length}) <ArrowRight />
        </button>
      </div>
      <div className="feature">
        <div className="chart">
          <select
            value={idx}
            onChange={(e) => {
              setIdx(Number(e.target.value));
              setChoice(undefined);
            }}
            aria-label={t.transport}
          >
            {catalog.audits.map((v, i) => (
              <option value={i} key={v.id}>
                {v.name}
              </option>
            ))}
          </select>
          <div className="bars">
            {[
              [t.baseline, a.baseline],
              [t.revised, a.revised],
            ].map(([label, n]) => (
              <div key={label}>
                <div>
                  <span>{label}</span>
                  <b>€{fmt(Number(n))}M</b>
                </div>
                <i
                  style={{
                    width:
                      (100 * Number(n)) / Math.max(a.baseline, a.revised) + "%",
                  }}
                />
              </div>
            ))}
          </div>
          <p className="hint">{t.prices}</p>
          <Outside href={auditURL}>ECA · 02/2026 · p. 9</Outside>
        </div>
        <div className="quiz" key={idx}>
          <h3>{idx === 0 ? t.example : t.change + " · " + a.name}</h3>
          <p>{t.calculation}</p>
          <div className="actions">
            {[a.change - 100, a.change, a.change + 100].map((n) => (
              <button
                key={n}
                className="quiet"
                aria-pressed={choice === n}
                onClick={() => setChoice(n)}
              >
                {n > 0 ? "+" : ""}
                {n}%
              </button>
            ))}
          </div>
          {choice !== undefined && (
            <div role="status">
              <strong>{a.change === choice ? t.yes : t.try}</strong>
              {a.change === choice && (
                <>
                  <p>
                    ({fmt(a.revised)} ÷ {fmt(a.baseline)} − 1) × 100 ≈{" "}
                    {a.change}%
                  </p>
                  {idx === 0 && <p>{t.exampleText}</p>}
                </>
              )}
            </div>
          )}
          <button
            className="line-link"
            onClick={() => show({ type: "mission", id: a.id })}
          >
            {t.audit}
            <ArrowUpRight />
          </button>
        </div>
      </div>
      <details>
        <summary>
          {t.snap} · {t.difference}
        </summary>
        <p>{t.a1}</p>
        <p>(6,410 ÷ 7,244 − 1) × 100 ≈ −11.513%</p>
        <Outside href={repo + "/blob/main/docs/methodology.md"}>
          {t.method}
        </Outside>
      </details>
    </section>
  );
}
export function Reviews({ t, show }: Child) {
  return (
    <>
      <p>{t.methodText}</p>
      {current.length > 0 && (
        <button
          className="primary"
          onClick={() =>
            show({
              type: "mission",
              id: current[0].evidence[0].mission,
            })
          }
        >
          {t.recheck}
          <ArrowRight />
        </button>
      )}
      {!published.length ? (
        <p>{t.noReviews}</p>
      ) : (
        published.map((r) => (
          <details key={r.id}>
            <summary>
              {r.evidence[0].mission} · {r.verdict}
            </summary>
            <p>
              {r.date} · {r.reviewer} · {r.revision}
            </p>
            <p>{r.reason}</p>
            <Outside href={r.evidence[0].source}>{t.source}</Outside>
            <pre>{JSON.stringify(r.evidence, null, 2)}</pre>
            <button
              className="choice"
              onClick={() =>
                show({ type: "mission", id: r.evidence[0].mission })
              }
            >
              {t.recheck}
              <ArrowRight />
            </button>
          </details>
        ))
      )}
      <Outside href={repo + "/commits/main/public/data/reviews.json"}>
        {t.reviewed}
      </Outside>
    </>
  );
}
export function Leaderboard({ t }: Child) {
  const [bench, setBench] = useState(false);
  const rows = models
    .map((model) => {
      const seen = current.filter((v) =>
        v.evidence.some((x) => x.model === model),
      );
      return {
        model,
        count: seen.length,
        verified: seen.filter((x) => x.verdict === "reproduced").length,
      };
    })
    .filter((r) => r.count)
    .sort((a, b) => b.verified - a.verified);
  return (
    <section className="wrap section" id="leaderboard">
      <div className="section-head">
        <h2>{t.rank}</h2>
        <div className="tabs">
          <button aria-pressed={!bench} onClick={() => setBench(false)}>
            {t.community}
          </button>
          <button aria-pressed={bench} onClick={() => setBench(true)}>
            {t.benchmark}
          </button>
        </div>
      </div>
      <p>{bench ? t.benchText : t.rankText}</p>
      <div className="scoreboard">
        <div className="headings">
          <span>{t.model}</span>
          <span>{bench ? t.accuracy : t.tasks}</span>
          <span>{bench ? t.quality : t.verified}</span>
        </div>
        {bench
          ? benchmarks.map((row) => (
              <div key={row.run}>
                <a
                  href={repo + "/blob/main/benchmark/runs/" + row.run + ".json"}
                >
                  {row.model} · {row.version}
                </a>
                <span>{row.accuracy}%</span>
                <strong>{row.score}/100</strong>
              </div>
            ))
          : rows.map((row) => (
              <div key={row.model}>
                <span>{row.model}</span>
                <span>{row.count}</span>
                <strong>{row.verified}</strong>
              </div>
            ))}
        {!(bench ? benchmarks : rows).length && <p>{t.noScores}</p>}
      </div>
      {bench && (
        <dl className="rubric">
          {[
            [t.accuracy, 30],
            [t.source, 25],
            [t.calculation, 20],
            [t.uncertainty, 15],
            [t.alternative, 10],
          ].map(([label, points]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{points}%</dd>
            </div>
          ))}
        </dl>
      )}
      <Outside href={repo + "/blob/main/docs/benchmark.md"}>{t.method}</Outside>
    </section>
  );
}
export function Sources({ t }: Child) {
  return (
    <>
      <p>{t.scopeNote}</p>
      <p className="hint">
        {t.rights} {t.languageNote}
      </p>
      <code>{revision}</code>
      <div className="record">
        {Object.entries(sources).map(([k, v]) => (
          <Outside
            key={k}
            href={
              k === "ted"
                ? "https://docs.ted.europa.eu/ODS/latest/reuse/search-api-demo.html"
                : v.url
            }
          >
            {
              {
                projects: "CORDIS · " + t.projects,
                deliverables: "CORDIS · " + t.documents,
                publications: "CORDIS · " + t.papers,
                ftsdata: "FTS 2025",
                eca: "ECA 02/2026",
                ted: "TED · 27.11.2026",
                kohesio: "Kohesio · 2014–2020",
              }[k as keyof typeof sources]
            }{" "}
            · {v.retrieved}
          </Outside>
        ))}
      </div>
      <div className="record">
        <a className="external" download href="/data/projects.json.gz">
          {t.downloadData} (.gz)
          <Download size={16} />
        </a>
        <a className="external" download href="/data/catalog.json">
          JSON · SHA-256 <Download size={16} />
        </a>
        <Outside href={repo + "/blob/main/docs/sources.md"}>{t.links}</Outside>
      </div>
    </>
  );
}
export function About({ show, t }: Child) {
  return (
    <section className="wrap section split" id="about">
      <div>
        <h2>{t.about}</h2>
        <p>{t.aboutText}</p>
        <button className="primary" onClick={() => show({ type: "connect" })}>
          {t.contribute}
          <ArrowRight />
        </button>
      </div>
      <div>
        {(
          [
            ["method", t.methodText, "methodology"],
            ["governance", t.independent, "governance"],
            ["privacy", t.privacyText + " " + t.private, "privacy"],
            ["data", t.scopeNote, "sources"],
          ] as const
        ).map(([k, desc, file]) => (
          <details key={k} id={k}>
            <summary>{t[k]}</summary>
            <p>{desc}</p>
            <Outside href={repo + "/blob/main/docs/" + file + ".md"}>
              {t.links}
            </Outside>
          </details>
        ))}
        <Outside href={repo + "/issues/new?template=correction.yml"}>
          {t.correction}
        </Outside>
      </div>
    </section>
  );
}
